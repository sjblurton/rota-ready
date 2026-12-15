import { usageKind, type RecordUsageRequest, type UsageEventName } from '@rota-ready/shared';
import { apiBaseUrl } from '@/lib/api-base-url/api-base-url';
import { accessToken } from '@/lib/supabase/supabase';

export interface UsageSite {
  screen: string;
  venueId: string | null;
}

const STAFF_LINK_SCREEN = '/s/';

let lastPathRecorded: string | null = null;

async function send(usage: RecordUsageRequest) {
  const token = await accessToken();
  if (!token) return;
  await fetch(`${apiBaseUrl}/api/usage`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(usage),
    keepalive: true,
  }).catch(() => undefined);
}

export function recordPageView(site: UsageSite, pathname: string) {
  if (site.screen.startsWith(STAFF_LINK_SCREEN) || pathname === lastPathRecorded) return;
  lastPathRecorded = pathname;
  void send({ kind: usageKind.page_view, screen: site.screen, venueId: site.venueId });
}

export function recordUsageEvent(name: UsageEventName, venueId: string) {
  void send({ kind: usageKind.event, name, venueId });
}
