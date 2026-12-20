import { usageKind, type RecordUsageRequest, type UsageEventName } from '@rota-ready/shared';
import { apiBaseUrl } from '@/lib/api-base-url/api-base-url';
import { accessToken } from '@/lib/supabase/supabase';

export interface UsageSite {
  screen: string;
  venueId: string | null;
  staffLinkToken: string | null;
}

let lastPathRecorded: string | null = null;

async function send(usage: RecordUsageRequest) {
  const token = await accessToken();
  if (!token) {
    return;
  }
  await fetch(`${apiBaseUrl}/api/usage`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(usage),
    keepalive: true,
  }).catch(() => undefined);
}

async function sendStaffLinkPageView(token: string) {
  await fetch(`${apiBaseUrl}/api/staff-links/${encodeURIComponent(token)}/page-views`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
    keepalive: true,
  }).catch(() => undefined);
}

export function recordPageView(site: UsageSite, pathname: string) {
  if (pathname === lastPathRecorded) {
    return;
  }
  lastPathRecorded = pathname;
  if (site.staffLinkToken) {
    void sendStaffLinkPageView(site.staffLinkToken);
    return;
  }
  void send({ kind: usageKind.page_view, screen: site.screen, venueId: site.venueId });
}

export function recordUsageEvent(name: UsageEventName, venueId: string) {
  void send({ kind: usageKind.event, name, venueId });
}
