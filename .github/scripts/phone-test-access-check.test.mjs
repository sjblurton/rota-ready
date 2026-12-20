import http from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkAccessLogin } from './phone-test-access-check.mjs';

const ACCESS_LOGIN = 'https://team.cloudflareaccess.com/cdn-cgi/access/login/phone.example.com?kid=abc';

function listen(handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

function redirectTo(location) {
  return (_request, response) => {
    response.writeHead(302, { location }).end();
  };
}

describe('checkAccessLogin', () => {
  let stand;
  let result;

  afterEach(async () => {
    stand.server.closeAllConnections();
    await new Promise((resolve) => stand.server.close(resolve));
  });

  describe('when every path is sent to the Access login', () => {
    beforeEach(async () => {
      stand = await listen(redirectTo(ACCESS_LOGIN));
      result = await checkAccessLogin({ origin: stand.origin });
    });

    it('is protected', () => {
      expect(result.isProtected).toBe(true);
    });
  });

  describe('when one path answers without the login', () => {
    beforeEach(async () => {
      stand = await listen((request, response) => {
        if (request.url === '/api/health') {
          response.writeHead(200).end('ok');
          return;
        }
        redirectTo(ACCESS_LOGIN)(request, response);
      });
      result = await checkAccessLogin({ origin: stand.origin });
    });

    it('is not protected', () => {
      expect(result.isProtected).toBe(false);
    });

    it('names the path and the status', () => {
      expect(result.problems).toEqual(['/api/health was not sent to the Cloudflare Access login (it answered 200)']);
    });
  });

  describe('when a path is redirected somewhere other than the Access login', () => {
    beforeEach(async () => {
      stand = await listen(redirectTo('https://evil.example.com/cdn-cgi/access/login/x'));
      result = await checkAccessLogin({ origin: stand.origin });
    });

    it('is not protected', () => {
      expect(result.isProtected).toBe(false);
    });
  });

  describe('when nothing answers', () => {
    beforeEach(async () => {
      stand = await listen(redirectTo(ACCESS_LOGIN));
      await new Promise((resolve) => stand.server.close(resolve));
      result = await checkAccessLogin({ origin: stand.origin });
    });

    it('is not protected', () => {
      expect(result.isProtected).toBe(false);
    });

    it('says it got no answer', () => {
      expect(result.problems[0]).toBe('/ got no answer');
    });
  });
});
