# AKEBO AI Agriculture

**AI-powered agriculture intelligence and farm management for Rwanda.**

AKEBO brings agricultural knowledge, farm records, climate information, and AI tools together in one workspace. The agaseke-inspired icon represents a basket of knowledge and useful tools.

## MVP direction

- Farm and field records
- AI Agriculture Advisor API (OpenAI Responses API; server-side key only)
- Agriculture advisor (Kinyarwanda and English)
- Crop health photo assessment (with uncertainty and safe guidance)
- Farm task calendar and season planning
- Weather and soil-data integrations, starting with official/authorized sources
- Harvest, input-cost, and sales records

## Stack

- Next.js App Router + TypeScript
- PostgreSQL (Neon-compatible)
- Prisma ORM
- AI provider integration through server-side API routes

## Local development

1. Install Node.js 20.9+ and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and configure the database and AI provider.
4. Run `npm run db:deploy` to apply the checked-in migration.
5. Run `npm run dev`.

## Environment and security

See `.env.example`. Never expose database URLs or AI keys through `NEXT_PUBLIC_` variables.

The farm API is currently protected by a server-only bootstrap bearer key (`AKEBO_API_SECRET`) because per-user authentication has not yet been implemented. Do not expose that key in a browser bundle. Replace this gate with authenticated user sessions and ownership checks before enabling user-facing farm management or production deployment.

## Data and safety

Agricultural advice must be localized and evidence-based. AKEBO should show uncertainty, distinguish AI suggestions from verified agronomist advice, and avoid prescribing pesticide or fertilizer dosages without reliable crop-, soil-, and location-specific sources.

Official Rwanda sources to evaluate for integrations include [RwaSIS](https://rwasis.rab.gov.rw/) for soil and crop guidance and [Meteo Rwanda](https://www.meteorwanda.gov.rw/services/climate-services-for-agriculture) for agricultural climate services. API access, licensing, and integration permissions must be confirmed before production use.

## Current status

This repository currently contains the first application scaffold, dashboard UI, Prisma data model, initial SQL migration, health endpoint, and protected farm/field API routes. Database provisioning, AI frontend wiring, real weather/soil integrations, email verification, password recovery, rate limiting, and production deployment verification remain to be completed. The auth and farm API build must pass CI before deployment. The dashboard intentionally shows empty states rather than fabricated farm data.
