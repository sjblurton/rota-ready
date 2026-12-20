import { type ComponentType, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/index.css';

type SampleModule = { default: ComponentType };

const samples = Object.entries(import.meta.glob<SampleModule>('./samples/*.tsx', { eager: true })).map(
  ([path, module]) => ({ name: path.replace('./samples/', '').replace('.tsx', ''), Sample: module.default }),
);

function ComponentPictures() {
  const only = new URLSearchParams(location.search).get('only');
  const shown = only ? samples.filter(({ name }) => name === only) : samples;
  return (
    <div style={{ width: 640 }} className="flex flex-col gap-4 bg-background p-4 text-foreground">
      {shown.map(({ name, Sample }) => (
        <section key={name} data-sample={name} className="flex flex-col gap-3 bg-background p-4">
          <Sample />
        </section>
      ))}
    </div>
  );
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Missing #root element');
}
createRoot(rootElement).render(
  <StrictMode>
    <ComponentPictures />
  </StrictMode>,
);
