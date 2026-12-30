export const SOCIAL_PREVIEW_SIZE = { width: 1280, height: 640 };

type SocialPreviewArguments = { logo: Buffer; rota: Buffer };

export function socialPreviewOf({ logo, rota }: SocialPreviewArguments) {
  return `<!doctype html>
<body style="margin: 0; width: 1280px; height: 640px; overflow: hidden; background: #0f3d3e; color: #fff; font-family: system-ui, sans-serif">
  <header style="display: flex; align-items: center; gap: 24px; padding: 40px 64px">
    <img src="data:image/svg+xml;base64,${logo.toString('base64')}" width="96" height="96" alt="">
    <div>
      <div style="font-size: 56px; font-weight: 700">Rota Ready</div>
      <div style="font-size: 30px">Staff rotas for UK pubs and restaurants</div>
    </div>
  </header>
  <img src="data:image/png;base64,${rota.toString('base64')}" style="display: block; width: 1152px; margin: 0 auto; border-radius: 16px" alt="">
</body>`;
}
