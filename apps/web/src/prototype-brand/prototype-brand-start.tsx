import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { BrandMark, type MarkColors } from './prototype-brand-logos';
import { directions } from './prototype-brand-palettes';
import { PrototypeBrandSwitcher } from './prototype-brand-switcher';
import { direction, initBrand, overrideCss, useBrandSlug } from './prototype-brand-store';
import { useEffect } from 'react';

function literalColors(slug: string, dark: boolean): MarkColors {
  const d = direction(slug)!;
  const t = dark ? d.dark : d.light;
  return {
    tile: t['--brand-tile']!,
    body: t['--brand-body']!,
    snout: t['--brand-snout']!,
    ink: t['--brand-ink']!,
    accent: t['--brand-accent']!,
    paper: t['--brand-paper']!,
    primary: t['--primary']!,
  };
}

const originalHref = '/favicon.svg';

function FaviconSync() {
  const slug = useBrandSlug();
  useEffect(() => {
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]'));
    const svgLink = links.find((l) => l.type === 'image/svg+xml');
    if (!svgLink) return;
    if (!direction(slug)) {
      svgLink.href = originalHref;
      return;
    }
    const svg = renderToStaticMarkup(<BrandMark slug={slug} colors={literalColors(slug, false)} />).replace(
      '<svg ',
      '<svg xmlns="http://www.w3.org/2000/svg" ',
    );
    svgLink.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    links.filter((l) => l !== svgLink && l.sizes.value === '48x48').forEach((l) => l.remove());
  }, [slug]);
  return null;
}

export function startPrototypeBrand() {
  if (!import.meta.env.DEV) return;
  const style = document.createElement('style');
  style.dataset.prototypeBrand = '';
  style.textContent = overrideCss;
  document.head.appendChild(style);
  initBrand();
  const host = document.createElement('div');
  document.body.appendChild(host);
  createRoot(host).render(
    <>
      <FaviconSync />
      <PrototypeBrandSwitcher />
    </>,
  );
  void directions;
}
