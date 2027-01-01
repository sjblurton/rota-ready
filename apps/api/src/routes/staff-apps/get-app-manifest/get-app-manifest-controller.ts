import { APP_ICON_GREEN } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getAppManifestContract } from './get-app-manifest-contract.js';
import type { GetAppManifestService } from './get-app-manifest-service.js';

type ManifestForArguments = { staffMemberId: string; name: string };

function manifestFor({ staffMemberId, name }: ManifestForArguments) {
  const start = `/my-shifts/${staffMemberId}`;
  const icon = { src: `/api/staff-apps/${staffMemberId}/icon`, sizes: 'any', type: 'image/svg+xml' };
  return {
    id: start,
    start_url: start,
    scope: start,
    name,
    short_name: name,
    lang: 'en-GB',
    display: 'standalone' as const,
    background_color: '#ffffff',
    theme_color: APP_ICON_GREEN,
    icons: [
      { ...icon, purpose: 'any' as const },
      { ...icon, purpose: 'maskable' as const },
    ],
  };
}

export function getAppManifestController(getAppManifest: GetAppManifestService) {
  return handlerFor(getAppManifestContract, async ({ params }) => {
    const found = await getAppManifest(params.staffMemberId);
    if (!found.ok) {
      return found;
    }
    return reply(manifestFor({ staffMemberId: params.staffMemberId, name: found.app.name }));
  });
}
