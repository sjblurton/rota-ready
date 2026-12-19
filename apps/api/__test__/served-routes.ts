import type { Express } from 'express';

interface Layer {
  route?: { path: string; methods: Record<string, boolean> };
  handle?: { stack?: Layer[] };
}

function routesOf(layers: Layer[]): string[] {
  return layers.flatMap(({ route, handle }) => {
    if (route) {
      return Object.keys(route.methods).map((method) => `${method} ${route.path}`);
    }
    return routesOf(handle?.stack ?? []);
  });
}

export function servedRoutes(app: Express) {
  const { stack } = (app as unknown as { router: { stack: Layer[] } }).router;
  return routesOf(stack);
}
