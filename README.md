# Bake My Panel

Standalone bakery owner panel extracted from bake-my-app. Includes sign-in and the overview, menu, branches, orders, customers, promotions, analytics, and settings screens.

Run npm ci, copy .env.example to .env.local, then run npm run dev (port 5174). Use npm run build for production and npm run preview to serve the build. Deploy the project root with the included Vercel SPA rewrites.

The root URL and legacy /app URL both open sign-in directly. Existing /?dashboard links also work. A valid session opens the dashboard automatically. The onboarding setup page and its dashboard links have been removed.

Signed-in owners use `/`; all other roles land in the separate branch staff portal at `/staff`, including after invitation acceptance and session restoration. Role routing also handles browser history and direct links to the other portal. The staff portal follows the five Figma designs: preparing, ready, dispatched and completed orders, plus menu availability at `/staff/menu`. Managers can choose their branch in Filter; branch staff are scoped by the backend. Riders use their branch's available, assigned and completed deliveries in the same portal.

The staff portal uses the existing API client for order lists, details, counts and transitions, the branch stock list (`GET /stock`, `PATCH /stock/products/:id`), and every rider delivery operation including Arrived and live location sharing. The Menu tab is available to everyone with `orders:manage` (owner, manager, branch staff); owners and managers choose a branch, branch staff always get their own. Selling an item out only affects that branch. Cash completions require confirmation of collection. Run `npm run test:staff` for the desktop/mobile and role/workflow browser checks; screenshots are saved in `artifacts/staff-*.png`. These checks use local fixtures and do not change live records.

Menu, Branches and Orders now use the tenant API, with dashboard sign-in, in-memory bearer tokens, cookie-based session restoration and automatic refresh. Set VITE_API_URL to the backend origin and open / to sign in. The other dashboard modules retain their prototype behavior. Old menu/branch browser data is not uploaded automatically.

Run npm test for API regression checks and npm run test:browser for local headless Chrome/Edge checks against mock responses. No live records are changed by these tests. See [the integration report](docs/tenant-integration-implementation.md) for endpoint coverage, environment requirements, unsupported UI features, and validation details.

The sign-in page follows the Figma login layout with the panel's purple primary color. Run npm run test:login to check the desktop/mobile layout, password visibility, validation, and sign-in flow; screenshots are saved to the ignored artifacts directory.
