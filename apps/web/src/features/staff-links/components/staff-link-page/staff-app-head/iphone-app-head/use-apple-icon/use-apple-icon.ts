import { appIconSvg } from '@rota-ready/shared';
import { queryOptions, useQuery } from '@tanstack/react-query';

const APPLE_ICON_SIZE = 180;

async function pngOf(svg: string) {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = APPLE_ICON_SIZE;
  canvas.height = APPLE_ICON_SIZE;
  canvas.getContext('2d')?.drawImage(image, 0, 0, APPLE_ICON_SIZE, APPLE_ICON_SIZE);
  return canvas.toDataURL('image/png');
}

function appleIconQuery(letters: string) {
  return queryOptions({
    queryKey: ['apple-app-icon', letters],
    queryFn: () => pngOf(appIconSvg(letters)),
    staleTime: 'static',
  });
}

export function useAppleIcon(letters: string) {
  return useQuery(appleIconQuery(letters)).data;
}
