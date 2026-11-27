# ALHANA MOTORS — Luxury Experience / Phase 1

## Scope delivered
- Added a premium customer-tools strip after the existing cinematic hero and before the existing trust/featured/inventory content.
- Added Smart Finder that applies preferences to the existing inventory filters (budget, payment type, transmission).
- Added favorites with browser-local persistence (`localStorage`, key `alhana:favorites:v1`).
- Added compare selection (maximum 3 vehicles) and a responsive comparison table sourced from the public inventory adapter only.
- Added request-a-car, trade-in inquiry, and appointment request dialogs. They prepare a WhatsApp message for the visitor to review and send; no lead is claimed to be stored or delivered to a server.
- Added favorite/compare controls to featured and inventory cards without removing the existing vehicle-detail click behavior.
- Kept the existing car inventory empty; no mock vehicles, prices, or availability claims were added.
- Preserved the current header, social links, search filters, featured cars, inventory, finance, trade-in, about, contact, staff WhatsApp picker, and admin files.

## Technical notes
- New files: `src/luxury-experience.css`, `src/luxury-experience.js`, `tests/luxury-experience.test.js`.
- `src/site.js` exposes a read-only public inventory snapshot through `AlhanaApp.getInventory()` for comparison; it does not expose admin or private employee/customer data.
- Favorites and comparison are device/browser-local. They do not sync between devices or users.
- Request, trade-in, and appointment forms hand off to WhatsApp and are not connected to a CRM/backend.
- Existing inventory remains empty until actual cars are entered and published through the existing admin/backend workflow.

## Verification
- `node --check src/site.js`: passed.
- `node --check src/luxury-experience.js`: passed.
- CSS parsed with `tinycss2`: no parse errors.
- 52 focused tests across the existing suites (excluding `tests/core.test.js`, whose import requires the incomplete local Supabase package installation): 52 passed, 0 failed.
- Full `npm test`: 47 passed, 1 suite failed because `@supabase/supabase-js` was incomplete after `npm ci` timed out; this is an environment/dependency failure, not a test assertion failure.
- Vite build/browser interaction test not completed: dependency installation timed out and Vite executable is unavailable. Do not treat this phase as production-verified.

## Next phase
1. Complete dependency installation and run the full test suite/build.
2. Run visual and interaction QA at mobile (390px), tablet, and desktop widths, including Arabic/English and reduced-motion.
3. Refine the cinematic hero image using a real dealership-approved image rather than treating the current illustrative image as a real showroom photograph.
4. Only after dealership approval, connect lead capture and appointment requests to an authorized backend/CRM.
