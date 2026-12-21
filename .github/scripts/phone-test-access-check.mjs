const PATHS_TO_CHECK = ['/', '/api/health', '/auth/v1/health'];
const REQUEST_TIMEOUT_MS = 10_000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const ACCESS_LOGIN_HOST_SUFFIX = '.cloudflareaccess.com';
const ACCESS_LOGIN_PATH = '/cdn-cgi/access/login';

function isAccessLogin(response) {
  if (!REDIRECT_STATUSES.has(response.status)) {
    return false;
  }
  const location = response.headers.get('location');
  if (!location) {
    return false;
  }
  const target = URL.parse(location, response.url);
  if (!target) {
    return false;
  }
  return (
    target.protocol === 'https:' &&
    target.hostname.endsWith(ACCESS_LOGIN_HOST_SUFFIX) &&
    target.pathname.startsWith(ACCESS_LOGIN_PATH)
  );
}

async function problemWith({ origin, path }) {
  let response;
  try {
    response = await fetch(new URL(path, origin), {
      redirect: 'manual',
      credentials: 'omit',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const reason = error instanceof DOMException && error.name === 'TimeoutError' ? 'timed out' : 'got no answer';
    return `${path} ${reason}`;
  }
  await response.body?.cancel();
  if (isAccessLogin(response)) {
    return;
  }
  return `${path} was not sent to the Cloudflare Access login (it answered ${response.status})`;
}

export async function checkAccessLogin({ origin }) {
  const results = await Promise.all(PATHS_TO_CHECK.map((path) => problemWith({ origin, path })));
  const problems = results.filter(Boolean);
  return { isProtected: problems.length === 0, problems };
}
