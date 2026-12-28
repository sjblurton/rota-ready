export const APP_ICON_GREEN = '#005642';
const APP_ICON_MINT = '#56d0af';

function asSvgText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function appIconSvg(letters: string): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">',
    '<rect width="512" height="512" fill="#ffffff"/>',
    `<text x="256" y="294" text-anchor="middle" font-family="Roboto, Helvetica, Arial, sans-serif" font-size="190" font-weight="700" fill="${APP_ICON_GREEN}">${asSvgText(letters)}</text>`,
    `<rect x="150" y="344" width="92" height="36" rx="18" fill="${APP_ICON_GREEN}"/>`,
    `<rect x="258" y="344" width="104" height="36" rx="18" fill="${APP_ICON_MINT}"/>`,
    '</svg>',
  ].join('');
}
