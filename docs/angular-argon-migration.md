# AKEBO Angular + Argon migration

## Goal
Replace the AKEBO React/Next.js page UI with an Angular frontend based on the official Argon Design System Angular template, using its native Angular components and styles rather than recreating them in React.

## Preserve
- Existing PostgreSQL/Neon database and Prisma schema/migrations.
- Existing Next.js API route handlers, authentication, session cookies, validation, and business logic during the frontend migration.
- All AKEBO features: farm/workspace, fields and crop cycles, weather/location, tasks, harvests, inputs/costs, soil tests and sensor integrations, soil inspectors, crop health/disease reports, AI advisor, alerts/notifications, intelligence, and admin.
- Existing product decisions and actual-data boundaries. Do not fabricate soil-sensor readings.

## Migration approach
1. Build a separate Angular app under `frontend-angular/` on this branch. Keep the current Next.js app deployable while migration is in progress.
2. Bring in the Argon Angular template structure, assets, Sass and component conventions; adapt brand/content and retain Argon's component appearance.
3. Create shared Angular services for API base URL, auth/session, farms, weather, soil, tasks, alerts and notifications. Use typed interfaces and HTTP interceptors; credentials must be included for cookie sessions and CSRF protections preserved where required.
4. Recreate routes and screens in small feature groups, mapping each screen to existing API endpoints. Avoid duplicating server business logic in the browser.
5. Test responsive layouts, auth flows, API integration and production build; only switch the production frontend after feature parity and checks.
6. Keep Next.js API routes as the backend initially. Deploy Angular as a separate Vercel project/root directory or static frontend, configure its API origin/proxy and CORS/cookie settings, then cut over after verification.

## UI rules
- Use Argon's native Angular components and design tokens wherever possible.
- AKEBO app typography is black by default; button text must maintain sufficient contrast against its background.
- Keep mobile layouts compact and usable on small screens.
- Use real data and existing APIs; no static demo dashboards or fake sensor values.

## First migration slice
Start with Angular workspace/bootstrap, Argon assets and shared app shell/navigation. Then migrate authentication and Overview before moving through feature routes.
