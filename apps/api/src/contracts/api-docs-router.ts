import { Scalar } from '@scalar/express-api-reference';
import { Router } from 'express';
import type { OpenApiDocument } from './openapi-document.js';

const OPENAPI_PATH = '/api/openapi.json';

export function apiDocsRouter(document: OpenApiDocument): Router {
  const router = Router();
  router.get(OPENAPI_PATH, (_req, res) => {
    res.json(document);
  });
  router.get('/api/docs', Scalar({ url: OPENAPI_PATH, pageTitle: 'Rota Ready API', agent: { disabled: true } }));
  return router;
}
