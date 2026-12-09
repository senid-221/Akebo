# AKEBO AI Agriculture

**AI-powered agriculture intelligence and farm management for Rwanda.**

AKEBO is being built as a practical farm workspace for Rwanda, combining farm records, crop planning, safe AI agriculture guidance, and production tracking. The agaseke-inspired mark represents a basket of knowledge and useful tools.

## Implemented in the repository

- Email/password registration and login with persistent PostgreSQL users.
- Email verification links expire after 24 hours; existing accounts are marked verified in the migration to preserve access.
- Password reset links expire after 30 minutes; successful resets revoke all active sessions.
- Auth email delivery through Resend, with server-side secrets and resend-verification flow.
- Server-side session cookies; session tokens are stored hashed in the database.
- Password hashing with scrypt and login/registration rate limits.
- Authenticated farm and field records, scoped to the signed-in owner.
- Crop-cycle records for fields.
- Farm task planner: create tasks, set due dates, and update task status.
- Expense records in RWF, categorized and attached to a field.
- Harvest records: crop, quantity in kg, optional sales amount in RWF.
- Owner-scoped farm finance summary API: recorded sales, expenses, net balance, harvested kg, and current-month/all-time totals.
- Farm workspace UI for fields, crops, tasks, expenses, and harvest records.
- Seasonal crop planning: save planned crop cycles with farmer-entered crop, variety, planting date and expected harvest date; schedule field tasks with optional due dates.
- Seven-day Open-Meteo weather exposure outlook for all 30 Rwanda districts, matched to a farm's saved district; weather thresholds are screening indicators, not official warnings or crop-specific predictions.
- Crop growth-stage tracking and stage-aware field-check reminders.
- Farmer disease observations, authorized review workflow, in-app notifications, district advisories, and privacy-protected national agriculture aggregates for authorized analysts.
- AI harvest/yield analysis based on saved farm records.
- Farm performance comparison by crop, year and farm, with yield shown only when recorded field area is available.
- Downloadable farm reports: Excel-compatible CSV and a print-to-PDF report covering saved harvest and expense records.
- AI Agriculture Advisor through the OpenAI Responses API, with Kinyarwanda/English answers, optional saved-farm context, and live web retrieval restricted to selected Rwandan agriculture/public agencies and international agriculture organizations; returned source links are displayed with answers.
- AI Crop Doctor photo triage using uploaded JPEG, PNG, or WebP images.
- Health endpoint and GitHub Actions CI workflow.


## Farmer workspace routes

The overview dashboard is intentionally kept short. Detailed tools are separated into dedicated routes:

| Route | Purpose |
| --- | --- |
| `/` | Farm overview and quick links |
| `/farms` | Register and review farms |
| `/farm-workspace` | Manage fields, crop cycles, tasks, expenses and harvest records |
| `/ai-advisor` | Kinyarwanda/English AI Advisor and Crop Doctor |
| `/crop-health` | Farmer observations and crop-health review status |
| `/soil` | Soil tests, sensors and readings |
| `/weather` | District weather outlook |
| `/intelligence` | National agriculture intelligence and crop-risk information |
| `/alerts` | Agriculture alerts and review centre |
| `/yield-intelligence` | Harvest and yield analysis |
| `/tasks` | Task calendar and task records |
| `/inputs-costs` | Farm inputs and cost records |
| `/harvests` | Harvest records |

Authenticated pages share a compact workspace navigation bar. Typography, form labels, dashboard metrics and secondary text use larger, higher-contrast styles for easier reading on mobile and desktop.

## Current limitations / not yet verified

- This repository review confirms code exists; it does **not** prove that production deployment, database migrations, or live API credentials are configured.
- Run `npm run db:deploy` against the intended PostgreSQL database before using the new tables in production.
- Configure `DATABASE_URL`, `OPENAI_API_KEY`, and optionally `OPENAI_MODEL` in the deployment environment. Keep secrets server-side.
- Configure `RESEND_API_KEY`, `AUTH_EMAIL_FROM` (a sender on a verified Resend domain), and `NEXT_PUBLIC_APP_URL` for verification and password recovery emails. Email flows cannot send until these are set.
- Official soil test data and verified farm-level soil measurements are not integrated.
- Live market prices, produce trading, inventory, sales orders and payment workflows are not implemented.
- The AI Advisor now has domain-restricted web retrieval for selected Rwandan agencies (RAB, MINAGRI, Meteo Rwanda, NISR, REMA) and international organizations (FAO, CGIAR, World Bank), with source links shown when the provider returns citations. This is not a formal government data partnership, API integration, exhaustive evidence database, or guarantee that every search finds authoritative/current guidance. Users must check source dates and consult local extension officers for high-risk decisions. The curated crop-health reference remains educational context, not a live outbreak register.
- Weather is currently a district-centre seven-day Open-Meteo forecast. It is not a farm sensor reading or an official Meteo Rwanda warning. Commercial deployment requires a valid `OPEN_METEO_API_KEY` subscription.
- Crop cycles and due-dated tasks can be recorded and displayed in a monthly farm calendar. User-defined reusable season templates can be saved and applied to fields with a farmer-selected anchor date. Week view and verified crop-specific task schedule templates remain outstanding.
- Finance summary is based only on recorded sales and expenses; it is not a complete accounting or tax report. Inventory, sales orders, and payment workflow are not yet implemented.
- Email verification and password reset routes/UI are implemented in code but need live email-provider/database testing before production use. Full user/account management and a general-purpose role-management console are not implemented. The current `/admin` dashboard is limited to agriculture review/advisories/intelligence and soil-sensor operations, each protected by its own email allowlist. Operational monitoring and background alert delivery still need implementation.
- AI advice is not a substitute for a qualified agronomist; crop-photo output is triage, not a confirmed diagnosis.

## Additional configuration

- `OPEN_METEO_API_KEY`: optional commercial Open-Meteo customer API key. The public endpoint is for non-commercial use only.
- `AKEBO_ADMIN_EMAILS`: comma-separated allowlist for soil-sensor device administration.
- `AKEBO_AGRI_INTELLIGENCE_ADMINS`: comma-separated allowlist for agriculture observation review, district advisories and national intelligence. These permissions are separate; either allowlist grants access to its own section of `/admin`.

## Technology

- Next.js App Router + TypeScript
- PostgreSQL (Neon-compatible)
- Prisma ORM
- OpenAI Responses API via server-side routes

## Local development

1. Install Node.js 20.9+ and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and configure the database and AI provider.
4. Run `npm run db:deploy` to apply checked-in migrations.
5. Run `npm run dev`.

## Safety and data

Agricultural guidance should be localized and evidence-based. AKEBO should communicate uncertainty and avoid prescribing pesticide or fertilizer dosages without reliable crop-, soil-, and location-specific sources. Official Rwanda sources to evaluate include [RwaSIS](https://rwasis.rab.gov.rw/) and [Meteo Rwanda](https://www.meteorwanda.gov.rw/services/climate-services-for-agriculture); API access and permission must be confirmed before integration.

## Verification

GitHub Actions currently runs Prisma client generation, ESLint, and a Next.js production build on pushes and pull requests to `main`. Check the latest run in the [Actions tab](https://github.com/senid-221/Akebo/actions) before treating a commit as verified. CI does not deploy the app or apply production database migrations.


## Admin dashboard and access

The protected dashboard is available at `/admin`. It displays only the sections permitted by the signed-in account's email allowlists:

```env
AKEBO_ADMIN_EMAILS=soil-admin@example.org
AKEBO_AGRI_INTELLIGENCE_ADMINS=agriculture-official@example.org,analyst@example.org
```

`AKEBO_ADMIN_EMAILS` grants soil-sensor administration (including `/admin/soil-sensors`). `AKEBO_AGRI_INTELLIGENCE_ADMINS` grants the agriculture observation review queue, district agriculture advisories and national agriculture intelligence. The lists are independent; a sensor administrator is not automatically an agriculture reviewer. Values are comma-separated, matched case-insensitively, and must be configured only as server-side environment variables (never `NEXT_PUBLIC_`).

The farmer notification inbox is available at `/notifications`; users can view their own notifications and mark them as read. All database-backed pages require the production database migrations to be applied.

## National Agriculture Intelligence access

The national agriculture intelligence dashboard is restricted to explicitly authorized officials. Set `AKEBO_AGRI_INTELLIGENCE_ADMINS` in the production environment to a comma-separated allowlist of account email addresses, for example:

```env
AKEBO_AGRI_INTELLIGENCE_ADMINS=agriculture-admin@example.org,analyst@example.org
```

Only aggregated observations from the last 90 days are returned. District, crop and suspected-issue groups with fewer than three reports are suppressed. The endpoint does not return farmer names, contact details, farm coordinates or individual symptom descriptions. These submissions are unverified observations, not confirmed outbreak alerts.


## Official crop-health review and farmer updates

Authorized reviewers can access the pending queue at the dashboard when their signed-in account email is included in `AKEBO_AGRI_INTELLIGENCE_ADMINS`. They can mark an individual observation as verified or not verified and record a review note. The decision is attributed to the reviewer account and a notification is created for the farm owner. Verification applies only to that submitted observation; it is not an official district or national outbreak declaration. Farmers see review status in their own farm report list and can read review notifications in the dashboard.

Apply all committed database migrations to the production Neon database before enabling these workflows:

```bash
npm run db:deploy
```


## District agriculture alerts

Authorized accounts listed in `AKEBO_AGRI_INTELLIGENCE_ADMINS` can issue time-limited in-app crop-health advisories for a district. Notifications go to unique farm-owner accounts with farms in that district; an optional crop filter narrows recipients to farms with that crop recorded in a crop cycle. Alert validity is limited to 1, 3, or 7 days. Alerts are advisory and do not represent a confirmed outbreak. A linked disease report must already be marked VERIFIED and belong to the same district.

Apply the new migration to the production Neon database before using alerts:

```bash
npm run db:deploy
```


## National crop monitoring map and verified trends

The national agriculture intelligence API now includes a 365-day observation window, verified-only district counts, a 12-month verified trend, and active advisory totals. District marker positions use published district-centre coordinates from the [Open Admin Data Rwanda administrative divisions dataset](https://github.com/open-admin-data/rwanda-administrative-divisions), licensed CC BY 4.0. These are centre points, not district boundary polygons and not farm locations. Verified counts are hidden below the minimum group size of three. Submitted observations and reviewer-verified observations are kept separate.


## Seven-day crop weather exposure forecast

Authenticated users can view the seven-day weather outlook for all 30 Rwanda districts in the Crop Risk Forecasting dashboard. The server-side endpoint `GET /api/crop-risk-forecast` retrieves daily precipitation amount, precipitation probability, minimum/maximum temperature and maximum wind speed from the [Open-Meteo Forecast API](https://open-meteo.com/en/docs). Multi-coordinate requests use published district-centre coordinates from [Open Admin Data Rwanda administrative divisions](https://github.com/open-admin-data/rwanda-administrative-divisions) (CC BY 4.0). Weather responses are revalidated by Next.js every 15 minutes.

The dashboard flags transparent general weather exposure thresholds: at least 30 mm daily rain; four or more days with at least 5 mm rain; three consecutive days below 1 mm rain; maximum temperature at least 32°C; and maximum wind speed at least 50 km/h. These are screening heuristics, not crop-specific damage thresholds, official Rwanda Meteorology Agency warnings, or disease probabilities. District-centre model grid cells do not represent every farm's altitude, soil, crop, variety, planting stage, drainage or microclimate. The UI shows provider attribution, update time, daily forecast values and methodology caveats. If the provider is unavailable or returns incomplete data, the endpoint reports an error rather than fabricating a forecast.

**Provider licensing:** The public Open-Meteo endpoint is intended for non-commercial use. Before commercial production use, arrange an Open-Meteo commercial subscription and configure `OPEN_METEO_API_KEY` in the deployment environment; the endpoint automatically switches to the customer API host when this key is present. Do not commit the key to Git.


## Agriculture Knowledge Intelligence

The AI Advisor uses the OpenAI Responses API web search tool with an allowlist of selected official Rwanda agriculture/public-information domains (RAB, MINAGRI, Meteo Rwanda, NISR and REMA) and international organizations (FAO, CGIAR and World Bank). Source links are extracted only from provider-returned URL citation annotations, validated against the domain allowlist, and displayed under the answer. The model is instructed to distinguish official guidance from research and historical reports, avoid treating old surveillance as a current outbreak, and disclose when sources are unavailable or conflict.

This is a restricted live web retrieval feature, not an official institutional API integration, government partnership, reviewed knowledge base, or guarantee of source completeness. Search results can be incomplete or outdated. High-risk crop protection, fertilizer, pesticide, animal health and food safety decisions require current local agronomist/extension confirmation. Production use requires a valid server-side OPENAI_API_KEY and an OpenAI model/account with access to the Responses API web search tool. No search-provider secret is exposed to the browser.


### Soil Intelligence
- Stores field-level soil test records with test date, pH, N/P/K values and explicit units, organic matter, laboratory/sample references, and notes.
- Each record is labelled laboratory measured, farmer entered, or estimated; provenance is retained and not silently inferred.
- The feature stores submitted values only. It does not invent soil classifications, local reference ranges, fertilizer rates, or treatment advice. Apply the Prisma migration before enabling it in production.


## AKEBO 4G soil hardware node

Firmware starter and wiring checklist: [hardware/akebo-soil-node](hardware/akebo-soil-node/README.md). The firmware requires the exact probe Modbus map, carrier-board pinout, APN and modem-stored TLS CA certificate before it can be built and used on real hardware. It intentionally refuses to compile with unknown register addresses.

## Live soil sensor API

AKEBO supports direct field-device ingestion for live pH, N, P, K, moisture, temperature and EC readings. Register a device from the Soil Intelligence panel; the one-time bearer token is stored as a SHA-256 hash and must be configured on the device. The device posts JSON to `POST /api/soil-sensors/ingest`; authenticated farm owners can view current device readings at `GET /api/fields/{fieldId}/soil-sensors/readings`. The API preserves each nutrient's supplied unit and records calibration status and measurement method. A reading is labelled LIVE only when received within five minutes. No sample or synthetic values are generated by AKEBO.

Example device payload:

```json
{
  "measuredAt": "2026-12-08T17:30:00.000Z",
  "ph": 6.2,
  "nitrogen": 42,
  "nitrogenUnit": "mg/kg",
  "phosphorus": 18,
  "phosphorusUnit": "mg/kg",
  "potassium": 110,
  "potassiumUnit": "mg/kg",
  "calibrationStatus": "CALIBRATED",
  "measurementMethod": "Sensor model and method supplied by device"
}
```

The sensor's actual hardware, calibration and analytical method determine whether its N/P/K values are chemically accurate. Some low-cost RS485 NPK probes derive N/P/K from electrical conductivity rather than independently measuring each nutrient; do not use such readings as laboratory-grade values. See the sensor caveat and methodology notes in the vendor/device documentation. The API does not silently convert units or interpret nutrient sufficiency.


## AKEBO Soil Sensor Administration

The protected administration page is available at `/admin/soil-sensors`. Configure the server-side environment variable `AKEBO_ADMIN_EMAILS` as a comma-separated list of exact administrator email addresses. Only authenticated accounts whose email matches this allowlist can access the page and its API. Do not expose this variable through a `NEXT_PUBLIC_` variable.

Administrators can inspect up to 500 registered devices, owning farmer and field, last contact, reading count and latest measurements, and disable/reactivate device credentials. The dashboard does not expose device bearer tokens; tokens are stored only as hashes and can be revealed only once during farmer-side registration. Disabled devices are rejected by the ingestion endpoint. The one-time device token is never returned by the admin listing API because only its hash is stored.

Farm owners continue to provision devices from their field's Soil Intelligence panel. Device registration token is shown once and must be saved securely. Add the same admin allowlist value to the Vercel Production environment and redeploy before using this page.


### Soil sensor alerts and diagnostics
- The per-device diagnostics endpoint screens received readings for missing/stale contact, repeated identical values and broad physical-range violations where units are known.
- Active and resolved sensor alerts are persisted in `SoilSensorAlert`; the first detection creates a farmer notification in the existing `FarmNotification` inbox. Repeated dashboard refreshes do not create duplicate notifications for an already-open alert.
- The diagnostics panel shows alert history, occurrence counts and resolution timestamps. An alert is automatically marked resolved when a later diagnostics check no longer detects that fault pattern.
- Alert evaluation currently runs when an authenticated farm owner opens or refreshes that device's diagnostics panel. It is not a background monitoring worker, SMS/WhatsApp push service or guaranteed real-time alerting system.
- Screening patterns are advisory. Flat readings can be legitimate stable conditions; they do not prove a failed probe. Physical range checks are limited to parameters with defensible broad bounds and known units.
- Apply the `20261209040000_soil_sensor_alerts` Prisma migration before enabling alert persistence in production.


### Farm-aware AKEBO AI intelligence
When a farmer selects one of their own saved farms in AKEBO AI Advisor, the server enriches the prompt with available field crop cycles and growth stages, soil test history with provenance and units, recent sensor readings and timestamps, open sensor alerts, outstanding farm tasks, recent harvest/expense records, and farmer-reported crop observations with their review status. Where the farm has a recognized Rwanda district, the advisor also retrieves a seven-day Open-Meteo district-centre forecast (15-minute revalidation; optional commercial API key via `OPEN_METEO_API_KEY`). Weather is not farm-specific and is explicitly labelled as a model estimate.

All records are treated as farmer/device supplied unless independently verified. The advisor is instructed not to infer crop growth stage from elapsed days, not to treat sensor heartbeat as proof of accuracy, not to infer yield/profitability from incomplete records, and not to invent missing measurements or fertilizer/pesticide prescriptions. Weather outages do not block the AI answer; the advisor proceeds without weather context. The farm selector remains owner-scoped on the server.
