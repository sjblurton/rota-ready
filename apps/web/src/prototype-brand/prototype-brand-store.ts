import { useSyncExternalStore } from 'react';
import { directions, type BrandDirection, type Tokens } from './prototype-brand-palettes';

export const TODAY = 'today';
export const slugs = [TODAY, ...directions.map((d) => d.slug)];
const BRAND_KEY = 'prototype-brand';
const MODE_KEY = 'prototype-brand-mode';

type State = { slug: string; dark: boolean };
const listeners = new Set<() => void>();

function resolveSlug(raw: string | null): string | null {
  if (!raw) return null;
  if (slugs.includes(raw)) return raw;
  const n = Number(raw);
  if (n === 0) return TODAY;
  if (Number.isInteger(n) && n >= 1 && n <= directions.length) return directions[n - 1]!.slug;
  return null;
}

function initial(): State {
  const fromUrl = resolveSlug(new URLSearchParams(window.location.search).get('brand'));
  const fromStore = resolveSlug(window.localStorage.getItem(BRAND_KEY));
  const mode = window.localStorage.getItem(MODE_KEY);
  const dark = mode ? mode === 'dark' : document.documentElement.classList.contains('dark');
  return { slug: fromUrl ?? fromStore ?? TODAY, dark };
}

let state: State = initial();

export function direction(slug: string): BrandDirection | undefined {
  return directions.find((d) => d.slug === slug);
}

function tokensToCss(selector: string, tokens: Tokens) {
  return `${selector}{${Object.entries(tokens)
    .map(([k, v]) => `${k}:${v}`)
    .join(';')}}`;
}

export const overrideCss = directions
  .map(
    (d) =>
      tokensToCss(`html[data-brand="${d.slug}"]`, d.light) + tokensToCss(`html[data-brand="${d.slug}"].dark`, d.dark),
  )
  .join('\n');

function apply() {
  const root = document.documentElement;
  if (state.slug === TODAY) delete root.dataset.brand;
  else root.dataset.brand = state.slug;
  root.classList.toggle('dark', state.dark);
  window.localStorage.setItem(BRAND_KEY, state.slug);
  window.localStorage.setItem(MODE_KEY, state.dark ? 'dark' : 'light');
  const url = new URL(window.location.href);
  url.searchParams.set('brand', state.slug);
  window.history.replaceState(window.history.state, '', url);
  listeners.forEach((l) => l());
}

export function setBrand(slug: string) {
  state = { ...state, slug };
  apply();
}

export function cycleBrand(step: 1 | -1) {
  const i = slugs.indexOf(state.slug);
  setBrand(slugs[(i + step + slugs.length) % slugs.length]!);
}

export function toggleDark() {
  state = { ...state, dark: !state.dark };
  apply();
}

export function initBrand() {
  apply();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useBrandState(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export function useBrandSlug(): string {
  return useBrandState().slug;
}
