# ALHANA MOTORS — Luxury Experience Phase 2

## Scope
Refine the public customer experience without replacing the existing site structure, inventory pipeline, filters, vehicle detail view, trade-in, financing, contacts, or admin pages.

## Delivered
- Refined the existing Hero into a cinematic presentation using the current embedded vehicle background (no unapproved external image or invented dealership photography).
- Added restrained background drift with a `prefers-reduced-motion` fallback.
- Improved Hero contrast, hierarchy, CTA spacing, and mobile CTA layout.
- Added a subtle vertical brand signature on larger screens.
- Expanded Smart Finder to include make, model year floor, minimum/maximum budget, payment method, transmission, fuel, and status.
- Smart Finder maps selections to the site's existing filter controls and opens the advanced filter panel; it does not implement a second inventory/filter engine.
- Empty-inventory state remains explicit and does not fabricate vehicles.
- Expanded the comparison table with additional available specification fields; missing values remain an em dash.
- Preserved WhatsApp handoff disclosure for leads and the local-only storage behavior of favorites/compare.

## Validation
- `node --check src/luxury-experience.js`: passed.
- `node --check src/site.js`: passed before dependency installation attempt.
- Focused Luxury Experience tests: 7/7 passed.
- Full suite: 54 passed, 1 failed to load because `@supabase/supabase-js` is not installed (`ERR_MODULE_NOT_FOUND`); this is an environment/dependency-loading failure, not an assertion failure.
- `npm ci --ignore-scripts --no-audit --no-fund`: timed out in this environment.
- Vite production build and browser visual/responsive QA: not completed; do not treat this phase as production-verified.

## Known boundaries
- There is no confirmed production backend connected in this workspace.
- Favorites and comparison remain local to the visitor's browser.
- Request/trade/appointment forms open a prefilled WhatsApp message; they do not persist leads to a server.
- No real vehicle inventory or prices were introduced.
- The Hero currently uses the existing embedded visual asset. Replace it with an owner-approved, properly licensed dealership photograph/video when supplied.
