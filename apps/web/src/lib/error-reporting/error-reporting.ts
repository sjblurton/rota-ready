import {
  ERROR_MESSAGE_MAX_LENGTH,
  ERROR_STACK_MAX_LENGTH,
  type ErrorKind,
  type ReportBrowserErrorRequest,
} from '@rota-ready/shared';
import { apiBaseUrl } from '@/lib/api-base-url/api-base-url';
import { accessToken } from '@/lib/supabase/supabase';

interface ErrorSite {
  screen: string;
  venueId: string | null;
  staffLinkToken: string | null;
}

const REPORTS_PER_PAGE_LOAD = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAIN_WORDS = /^[a-z][a-z-]*$/;

let siteOfError: () => ErrorSite = () => ({ screen: '/', venueId: null, staffLinkToken: null });
let isAlreadyHandled: (error: unknown) => boolean = () => false;
const reported = new Set<string>();

export function browserOf(userAgent: string) {
  const versionOf = (name: string) => new RegExp(String.raw`${name}/(\d+)`).exec(userAgent)?.[1];
  const family = [
    ['Edge', 'Edg'],
    ['Opera', 'OPR'],
    ['Firefox', 'Firefox'],
    ['Chrome', 'Chrome'],
    ['Safari', 'Version'],
  ] as const;
  for (const [name, token] of family) {
    const version = versionOf(token);
    if (version) {
      return `${name} ${version}`;
    }
  }
  return 'Other';
}

export function apiPathPattern(path: string) {
  const segments = (path.split('?', 1)[0] ?? '').split('/');
  return segments
    .map((segment, index) => {
      if (segments[index - 1] === 'staff-links') {
        return ':token';
      }
      if (segment === '' || PLAIN_WORDS.test(segment)) {
        return segment;
      }
      return /^\d{4}-\d{2}-\d{2}$/.test(segment) ? ':date' : ':id';
    })
    .join('/');
}

export function screenPattern(routePath: string) {
  const withNames = routePath.replaceAll(/\$([A-Za-z]+)/g, ':$1');
  return withNames.length > 1 ? withNames.replace(/\/$/, '') : withNames;
}

export function venueIdOrNull(value: unknown) {
  return typeof value === 'string' && UUID.test(value) ? value : null;
}

function recordError(kind: ErrorKind, error: unknown) {
  if (isAlreadyHandled(error)) {
    return;
  }
  record(kind, textOfError(error));
}

function textOfError(error: unknown) {
  if (!(error instanceof Error)) {
    return { message: 'A value that is not an Error was thrown', stack: '' };
  }
  const message = error.name === 'Error' ? error.message : `${error.name}: ${error.message}`;
  return { message, stack: error.stack ?? '' };
}

async function sendFromStaffLink(token: string, report: ReportBrowserErrorRequest) {
  const { kind, message, stack, appVersion, browser } = report;
  await fetch(`${apiBaseUrl}/api/staff-links/${encodeURIComponent(token)}/errors`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind, message, stack, appVersion, browser }),
    keepalive: true,
  }).catch(() => undefined);
}

async function send(report: ReportBrowserErrorRequest, staffLinkToken: string | null) {
  if (staffLinkToken) {
    return sendFromStaffLink(staffLinkToken, report);
  }
  const token = await accessToken();
  if (!token) {
    return;
  }
  await fetch(`${apiBaseUrl}/api/browser-errors`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(report),
    keepalive: true,
  }).catch(() => undefined);
}

type TextWithToken = { text: string; token: string | null };

export function withoutToken({ text, token }: TextWithToken) {
  if (!token) {
    return text;
  }
  return text.replaceAll(encodeURIComponent(token), ':token').replaceAll(token, ':token');
}

type RecordArguments = { message: string; stack: string };

function record(kind: ErrorKind, rawText: RecordArguments) {
  const { screen, venueId, staffLinkToken } = siteOfError();
  const text = {
    message: withoutToken({ text: rawText.message, token: staffLinkToken }),
    stack: withoutToken({ text: rawText.stack, token: staffLinkToken }),
  };
  const message = text.message.slice(0, ERROR_MESSAGE_MAX_LENGTH);
  const key = `${kind}|${message}|${screen}`;
  if (reported.has(key) || reported.size >= REPORTS_PER_PAGE_LOAD) {
    return;
  }
  reported.add(key);
  void send(
    {
      kind,
      message,
      stack: text.stack.slice(0, ERROR_STACK_MAX_LENGTH),
      screen,
      appVersion: __APP_VERSION__,
      browser: browserOf(navigator.userAgent),
      venueId,
    },
    staffLinkToken,
  );
}

export function reportCrash(error: unknown) {
  recordError('crash', error);
}

export type ApiCall = { method: string; path: string };

export function reportApiServerError({ method, path }: ApiCall, status: number) {
  record('server_error', { message: `${method} ${apiPathPattern(path)} failed with ${status}`, stack: '' });
}

export function reportApiNetworkFailure({ method, path }: ApiCall) {
  record('network', { message: `${method} ${apiPathPattern(path)} could not reach the API`, stack: '' });
}

export function reportApiResponseMismatch({ method, path }: ApiCall) {
  record('crash', { message: `${method} ${apiPathPattern(path)} answered with an unexpected shape`, stack: '' });
}

type StartErrorReportingArguments = {
  site: () => ErrorSite;
  isAlreadyHandled: (error: unknown) => boolean;
};

export function startErrorReporting({ site, isAlreadyHandled: handled }: StartErrorReportingArguments) {
  siteOfError = site;
  isAlreadyHandled = handled;
  addEventListener('error', (event) => recordError('uncaught', event.error));
  addEventListener('unhandledrejection', (event) => recordError('rejection', event.reason));
}
