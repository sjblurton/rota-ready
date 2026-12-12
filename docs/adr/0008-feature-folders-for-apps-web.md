# apps/web groups code into feature folders named after glossary terms

`apps/web/src/features/` holds one folder per area of the glossary: `venues/` (Venue, Venue Member, Owner, Member Role), `staff-members/` (Staff Member, Role, Archive), `rota/` (Week, Rota, Shift, Overnight Shift, Draft and Published, Publish, Copy Last Week, Changed Shift, Removed Shift, Send Updates), `staff-links/` (the Staff Link page, Shift Response, Decline Reason), `plans/` (Plan, Free, Pro and the landing page that shows them) and `users/` (logging in, signing up, the current User and the header that shows them). A feature folder holds its components, queries and mutations together, each kind in its own folder (ADR-0018).

Anything that names a glossary concept lives in its feature, however many features use it. `components/` holds app-wide UI with no domain concept, such as `PageLoading`. Everything the shadcn CLI writes lives in `shadcn/` (ADR-0018). `lib/` is infrastructure: the API client and Supabase. `i18n/` stays app-wide.

Each filename says what the file is (`venue-queries.ts`, `create-venue-form.tsx`), and tests sit next to the file they cover. Inside a feature, each item has its own folder in a folder for its kind (`components/create-venue-form/create-venue-form.tsx`, `queries/venue-queries/venue-queries.ts`), and everything in an item folder apart from its main file is private to it (ADR-0018).

Route files hold only router config: `validateSearch`, `loaderDeps`, `loader`, `beforeLoad`, `errorComponent`, `pendingComponent` and `component`. The one component a route file may define is a small wrapper that reads `Route.useParams()`, `Route.useSearch()`, `Route.useLoaderData()` or `Route.useRouteContext()` and passes plain props to a `<Concept>Page` (or a `<Concept>Layout` around `<Outlet />`) in its feature, such as `features/rota/components/rota-page/rota-page.tsx`. A route with nothing to pass names the page as its `component` and defines no wrapper. The page never imports `Route`, so it can be tested and reused without the router. Error and not-found components live in a feature or `components/` too.

Imports follow three rules:

- A feature can import any item's main file from another feature directly. There are no barrel files.
- `components/` and `lib/` never import from `features/`. ESLint enforces this.
- Nothing imports from `routes/`. ESLint enforces this.

## Considered Options

- **A page component in the route file, below its config**: what routes did first. It doesn't scale: the Rota route grew to 119 lines, half of it the page, and a page that reads `Route` can't be rendered without the router. Rejected (#298).
- **Components next to the routes that use them (`routes/**/-components/`)**: keeps a page's pieces beside it. But Staff Members, Shifts and Rotas appear on several routes, so most components would be pushed up to `_authenticated/-components/` and the folder would become a second `components/`. Rejected.
- **Domain subfolders under `components/` (`components/rota/`)**: groups the UI by concept. But queries and mutations would stay in `lib/`, so one concept would be split across two trees. Rejected.
- **One flat `components/` and `lib/`**: what the app started with. It mixes app-wide UI with components that one feature uses, and gets crowded as features land. Rejected.
