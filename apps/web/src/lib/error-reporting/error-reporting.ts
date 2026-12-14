import {
  ERROR_MESSAGE_MAX_LENGTH,
  ERROR_STACK_MAX_LENGTH,
  type ErrorKind,
  type ReportBrowserErrorRequest,
} from '@rota-ready/shared';
import { apiBaseUrl } from '@/lib/api-base-url/api-base-url';
import { accessToken } from '@/lib/supabase/supabase';

export interface ErrorSite {
  screen: string;
  venueId: string | null;
}

const REPORTS_PER_PAGE_LOAD = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAIN_WORDS = /^[a-z][a-z-]*$/;
const STAFF_LINK_SCREEN = '/s/';

let siteOfError: () => ErrorSite = () => ({ screen: '/', venueId: null });
let isAlreadyHandled: (error: unknown) => boolean = () => false;
const reported = new Set<string>();

export function browserOf(userAgent: string) {
  const versionOf = (name: string) => new RegExp(`${name}/(\\d+)`).exec(userAgent)?.[1];
  const family = [
    ['Edge', 'Edg'],
    ['Opera', 'OPR'],
    ['Firefox', 'Firefox'],
    ['Chrome', 'Chrome'],
    ['Safari', 'Version'],
  ] as const;
  for (const [name, token] of family) {
    const version = versionOf(token);
    if (version) return `${name} ${version}`;
  }
  return 'Other';
}

export function apiPathPattern(path: string) {
  const segments = (path.split('?')[0] ?? '').split('/');
  return segments
    .map((segment, index) => {
      if (segments[index - 1] === 'staff-links') return ':token';
      if (segment === '' || PLAIN_WORDS.test(segment)) return segment;
      return /^\d{4}-\d{2}-\d{2}$/.test(segment) ? ':date' : ':id';
    })
    .join('/');
}

export function screenPattern(routePath: string) {
  const withNames = routePath.replace(/\$([A-Za-z]+)/g, ':$1');
  return withNames.length > 1 ? withNames.replace(/\/$/, '') : withNames;
}

export function venueIdOrNull(value: unknown) {
  return typeof value === 'string' && UUID.test(value) ? value : null;
}

function recordError(kind: ErrorKind, error: unknown) {
  if (isAlreadyHandled(error)) return;
  record(kind, textOfError(error));
}

function textOfError(error: unknown) {
  if (!(error instanceof Error)) return { message: 'A value that is not an Error was thrown', stack: '' };
  const message = error.name === 'Error' ? error.message : `${error.name}: ${error.message}`;
  return { message, stack: error.stack ?? '' };
}

async function send(report: ReportBrowserErrorRequest) {
  const token = await accessToken();
  if (!token) return;
  await fetch(`${apiBaseUrl}/api/browser-errors`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(report),
    keepalive: true,
  }).catch(() => undefined);
}

function record(kind: ErrorKind, text: { message: string; stack: string }) {
  const { screen, venueId } = siteOfError();
  if (screen.startsWith(STAFF_LINK_SCREEN)) return;
  const message = text.message.slice(0, ERROR_MESSAGE_MAX_LENGTH);
  const key = `${kind}|${message}|${screen}`;
  if (reported.has(key) || reported.size >= REPORTS_PER_PAGE_LOAD) return;
  reported.add(key);
  void send({
    kind,
    message,
    stack: text.stack.slice(0, ERROR_STACK_MAX_LENGTH),
    screen,
    appVersion: __APP_VERSION__,
    browser: browserOf(navigator.userAgent),
    venueId,
  });
}

export function reportCrash(error: unknown) {
  recordError('crash', error);
}

export function reportApiServerError(method: string, path: string, status: number) {
  record('server_error', { message: `${method} ${apiPathPattern(path)} failed with ${status}`, stack: '' });
}

export function reportApiNetworkFailure(method: string, path: string) {
  record('network', { message: `${method} ${apiPathPattern(path)} could not reach the API`, stack: '' });
}

export function reportApiResponseMismatch(method: string, path: string) {
  record('crash', { message: `${method} ${apiPathPattern(path)} answered with an unexpected shape`, stack: '' });
}

export function startErrorReporting({
  site,
  isAlreadyHandled: handled,
}: {
  site: () => ErrorSite;
  isAlreadyHandled: (error: unknown) => boolean;
}) {
  siteOfError = site;
  isAlreadyHandled = handled;
  window.addEventListener('error', (event) => recordError('uncaught', event.error));
  window.addEventListener('unhandledrejection', (event) => recordError('rejection', event.reason));
}
