# Scroll Reveal Update

## Scope
- Expanded the existing scroll-reveal behavior across the customer-facing page.
- Reveal animations now reverse when an element leaves the viewport and replay when it re-enters, whether the visitor scrolls down or up.
- Added coverage for the hero search panel and footer columns, while preserving the existing section/card targets and dynamically rendered vehicle cards.
- Added a per-element guard to prevent duplicate IntersectionObserver registration.
- Kept a visible-content fallback when IntersectionObserver is unavailable.
- Added reduced-motion handling that leaves content visible and disables reveal transitions.

## Verification
- `node --check src/site.js`: passed.
- `node --test tests/customer-improvements.test.js`: 10/10 passed.
- Full `npm test`: 55 passed, 1 test file failed to load because `@supabase/supabase-js` is not installed in this working copy (`ERR_MODULE_NOT_FOUND`). No assertion failure was reported in the other tests.
- Production build and browser visual QA were not run because dependencies are not installed in this working copy.
- No inventory data, pricing, or backend behavior was changed.
