import { Scalar } from '@scalar/express-api-reference';
import { Router } from 'express';
import type { OpenApiDocument } from './openapi-document.js';

export function apiDocumentationRouter(document: OpenApiDocument): Router {
  const router = Router();
  router.get('/api/openapi.json', (_req, res) => {
    res.json(document);
  });
  router.get('/api/docs', Scalar({ url: '/api/openapi.json', pageTitle: 'Rota Ready API', agent: { disabled: true } }));
  return router;
}
