# AKEBO Angular frontend (migration preview)

This workspace is being built as the Angular frontend for AKEBO. The existing Next.js application remains in place and continues to own the current API routes, Prisma client, database migrations and business logic.

## Local development

```sh
cd frontend-angular
npm install
npm start
```

## Current slice

- Angular standalone bootstrap and router
- Responsive dashboard shell and first Overview/Login screen skeleton
- API service with runtime `window.AKEBO_CONFIG.apiBaseUrl` override and same-origin `/api` default
- HTTP interceptor sends credentialed requests for existing cookie-based sessions
- Placeholder values use em dashes; no fabricated weather or soil sensor readings

## Argon source

The chosen reference is [Argon Design System Angular](https://github.com/creativetimofficial/argon-design-system-angular), licensed under MIT. The upstream release is Angular 13-era, so its original Sass and Angular component implementations must be selectively ported/updated rather than installing its legacy dependency tree directly into this Angular 17 workspace. This preview currently establishes the Angular route/component structure and Argon visual baseline; the upstream Sass/component asset integration and feature parity are still pending.

## Deployment

Deploy this folder as a separate Vercel project with Root Directory set to `frontend-angular`. Keep the existing Next.js deployment active until API origin, CORS/cookie behavior, authentication and required routes have been tested end-to-end. Configure `window.AKEBO_CONFIG.apiBaseUrl` in the Angular host page when the API is not same-origin.
