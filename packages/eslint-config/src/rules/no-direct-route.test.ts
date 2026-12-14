import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noDirectRoute } from './no-direct-route.ts';

const MESSAGE =
  'Every API route comes from a contract, so the docs list it: declare a contract and mount it with endpoint() (ADR-0020).';

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('no-direct-route', noDirectRoute, {
  valid: [
    { name: 'a Map read', code: 'const role = roles.get(id);\n' },
    { name: 'a Prisma delete', code: 'await db.role.delete({ where: { id } });\n' },
    { name: 'a header read', code: "const header = req.get('authorization');\n" },
    { name: 'a route mounted from a computed method, as endpoint() does', code: 'router[method](path, handler);\n' },
    { name: 'a router mounted under a path', code: "app.use('/api/venues', venueRouter);\n" },
    {
      name: 'a route on an allowed path',
      code: "router.post('/:weekStart/export', handler);\n",
      options: [{ allowedRoutes: ['post /:weekStart/export'] }],
    },
  ],
  invalid: [
    {
      name: 'a route declared through router.route',
      code: "router.route('/api/roles').get(handler);\n",
      errors: [{ line: 1, message: MESSAGE }],
    },
    {
      name: 'a route called through a string-literal method',
      code: "router['get']('/api/roles', handler);\n",
      errors: [{ line: 1, message: MESSAGE }],
    },
    {
      name: 'an allowed path with another method',
      code: "router.get('/:weekStart/export', handler);\n",
      options: [{ allowedRoutes: ['post /:weekStart/export'] }],
      errors: [{ line: 1, message: MESSAGE }],
    },
    ...['get', 'post', 'put', 'patch', 'delete'].map((method) => ({
      name: `a router.${method} with a path literal`,
      code: `router.${method}('/api/roles', handler);\n`,
      errors: [{ line: 1, message: MESSAGE }],
    })),
    {
      name: 'a route on a path held in a constant',
      code: 'app.get(PATH, handler);\n',
      errors: [{ line: 1, message: MESSAGE }],
    },
    {
      name: 'a route on a path other than the allowed ones',
      code: "router.post('/:weekStart/other', handler);\n",
      options: [{ allowedRoutes: ['post /:weekStart/export'] }],
      errors: [{ line: 1, message: MESSAGE }],
    },
  ],
});
