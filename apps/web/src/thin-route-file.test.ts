import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const routeFile = 'apps/web/src/routes/_authenticated/venues/$venueId/example.tsx';

const wrapperRoute = `import { createFileRoute } from '@tanstack/react-router';
import { ExamplePage } from '@/features/example/example-page';

export const Route = createFileRoute('/_authenticated/venues/$venueId/example')({
  component: ExampleRoute,
});

function ExampleRoute() {
  const { venueId } = Route.useParams();
  return <ExamplePage venueId={venueId} />;
}
`;

const routeWithErrorComponent = `import { createFileRoute, type ErrorComponentProps } from '@tanstack/react-router';
import { ExamplePage } from '@/features/example/example-page';
import { PageLoadError } from '@/components/page-load-error';

export const Route = createFileRoute('/_authenticated/venues/$venueId/example')({
  errorComponent: ExampleError,
  component: ExampleRoute,
});

function ExampleRoute() {
  const { venueId } = Route.useParams();
  return <ExamplePage venueId={venueId} />;
}

function ExampleError({ error }: ErrorComponentProps) {
  return <PageLoadError error={error} />;
}
`;

const routeWithErrorComponentFirst = `import { createFileRoute, type ErrorComponentProps } from '@tanstack/react-router';
import { ExamplePage } from '@/features/example/example-page';

function ExampleError({ error }: ErrorComponentProps) {
  return <>{String(error)}</>;
}

export const Route = createFileRoute('/_authenticated/venues/$venueId/example')({
  errorComponent: ExampleError,
  component: ExampleRoute,
});

function ExampleRoute() {
  const { venueId } = Route.useParams();
  return <ExamplePage venueId={venueId} />;
}
`;

const routeWithPageLayout = `import { createFileRoute } from '@tanstack/react-router';
import { ExampleCard } from '@/features/example/example-card';

export const Route = createFileRoute('/_authenticated/venues/$venueId/example')({
  component: ExamplePage,
});

function ExamplePage() {
  const { venueId } = Route.useParams();
  return (
    <div className="flex flex-col gap-6">
      <ExampleCard venueId={venueId} />
    </div>
  );
}
`;

const htmlElementMessage =
  'A route file lays nothing out itself (ADR-0008). Render a page or layout component from a feature, and put <div> inside it.';

describe('the code-style/thin-route-file lint rule', () => {
  let messages: Linter.LintMessage[];

  async function lint(code: string, filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(code, { filePath });
    return results.flatMap(({ messages: fileMessages }) => fileMessages);
  }

  describe('when a route file renders its page through one wrapper', () => {
    beforeEach(async () => {
      messages = await lint(wrapperRoute, routeFile);
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });

  describe('when a route file defines a second component', () => {
    beforeEach(async () => {
      messages = await lint(routeWithErrorComponent, routeFile);
    });

    it('reports the second component as an error', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/thin-route-file',
          severity: 2,
          line: 15,
          message:
            'A route file renders one wrapper component that passes route data to a page in its feature (ADR-0008). Move this component into a feature or components/.',
        }),
      ]);
    });
  });

  describe('when a route file defines a component above its wrapper', () => {
    beforeEach(async () => {
      messages = await lint(routeWithErrorComponentFirst, routeFile);
    });

    it('reports the component that is not the wrapper', () => {
      expect(messages).toEqual([
        expect.objectContaining({ ruleId: 'code-style/thin-route-file', severity: 2, line: 4 }),
      ]);
    });
  });

  describe('when a route file lays out its page with HTML elements', () => {
    beforeEach(async () => {
      messages = await lint(routeWithPageLayout, routeFile);
    });

    it('reports the element as an error', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/thin-route-file',
          severity: 2,
          line: 11,
          message: htmlElementMessage,
        }),
      ]);
    });
  });

  describe.each([
    ['a second component', routeWithErrorComponent],
    ['HTML elements', routeWithPageLayout],
  ])('when a feature file has %s', (_shape, code) => {
    beforeEach(async () => {
      messages = await lint(code, 'apps/web/src/features/example/example-page.tsx');
    });

    it('reports nothing from the rule', () => {
      expect(messages.filter(({ ruleId }) => ruleId === 'code-style/thin-route-file')).toEqual([]);
    });
  });
});
