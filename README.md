# AKEBO AI Agriculture

**AI-powered agriculture intelligence and farm management for Rwanda.**

AKEBO brings agricultural knowledge, farm records, climate information, and AI tools together in one workspace. The agaseke-inspired icon represents a basket of knowledge and useful tools.

## MVP direction

- Farm and field records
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
4. Run `npm run dev`.

## Environment

See `.env.example`. Never expose database URLs or AI keys through `NEXT_PUBLIC_` variables.

## Data and safety

Agricultural advice must be localized and evidence-based. AKEBO should show uncertainty, distinguish AI suggestions from verified agronomist advice, and avoid prescribing pesticide or fertilizer dosages without reliable crop-, soil-, and location-specific sources.

Official Rwanda data sources to evaluate for integrations include RwaSIS and Meteo Rwanda. API access, licensing, and integration permissions must be confirmed before production use.
