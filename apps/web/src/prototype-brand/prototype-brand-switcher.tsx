import { useEffect } from 'react';
import { direction, cycleBrand, toggleDark, useBrandState } from './prototype-brand-store';
import { slugs } from './prototype-brand-store';

const button = {
  background: 'transparent',
  color: 'inherit',
  border: '1px solid rgba(255,255,255,0.3)',
  borderRadius: 999,
  padding: '2px 10px',
  cursor: 'pointer',
  font: 'inherit',
} as const;

export function PrototypeBrandSwitcher() {
  const { slug, dark } = useBrandState();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = document.activeElement;
      if (el instanceof HTMLElement && (el.matches('input, textarea, select') || el.isContentEditable)) return;
      if (e.key === 'ArrowLeft') cycleBrand(-1);
      if (e.key === 'ArrowRight') cycleBrand(1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const d = direction(slug);
  const index = slugs.indexOf(slug);
  return (
    <div
      data-prototype-brand-switcher
      style={{
        position: 'fixed',
        bottom: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 2147483647,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        background: '#111',
        color: '#fff',
        padding: '6px 10px',
        borderRadius: 999,
        boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
        font: '13px/1.2 system-ui, sans-serif',
        whiteSpace: 'nowrap',
      }}
    >
      <button type="button" style={button} onClick={() => cycleBrand(-1)} aria-label="Previous brand">
        ←
      </button>
      <span>
        {index}/{slugs.length - 1} {d ? d.name : 'Today (no brand)'}
      </span>
      <button type="button" style={button} onClick={() => cycleBrand(1)} aria-label="Next brand">
        →
      </button>
      <button type="button" style={button} onClick={toggleDark}>
        {dark ? 'Dark' : 'Light'}
      </button>
    </div>
  );
}
