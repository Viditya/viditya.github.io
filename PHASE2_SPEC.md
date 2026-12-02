# EGM phase 2: resilient inquiries and discoverability

## Problem
The first release's inquiry flow depends on an installed/configured email app. A visitor can prepare a brief yet have no usable handoff. Browser verification also exists only as an implementation-time check, so future edits can silently break the contact path.

## Scope
1. Show a labelled, read-only preview of the prepared brief.
2. Offer explicit copy-to-clipboard and an honest manual-selection fallback if clipboard access fails.
3. Retain the mailto link and direct contact. Clear stale previews/links when inputs change. Never submit or persist visitor details.
4. Add grounded ProfilePage/Person structured metadata, robots.txt and a one-page sitemap.
5. Commit a runnable browser smoke test with development-only requirements; preserve zero-build GitHub Pages hosting.

## Acceptance gates
- Email remains optional for consuming the prepared brief: a visitor can copy it without opening an external app.
- Copy success is reported only after clipboard.writeText resolves. On rejection, select the preview for manual copy; do not claim it was copied.
- Editing invalidates prepared data. Late clipboard completion cannot overwrite current status after the form changes.
- Without JavaScript the enhanced form remains hidden; direct email and navigation work.
- JSON-LD uses only supplied/verified identity facts. No invented social profiles, pricing or credentials.
- Robots and sitemap reference https://viditya.github.io/.
- Run the test across 320/390/768/1024/1440px and cover invalid input, encoding, copy success/failure, stale drafts, photo failure and reduced motion.
- Existing photo.jpg hash remains unchanged.

## Development verification
Install Python Playwright in a development environment and its Chromium browser:

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python tests/verify_site.py
```

To use an existing Chromium binary:

```sh
python tests/verify_site.py --browser /absolute/path/to/chromium
```

The test serves the repository locally on an ephemeral loopback port. Dependencies are for verification only; the deployed site needs no Python, packages or build step. An optional --base-url verifies the same interactions against an already-published version. No email is sent during tests.

## Verified implementation results — 2 December 2026
All acceptance smoke checks passed in headless Chromium using the committed test script:
- Source IDs/labels/anchors, metadata JSON, sitemap XML and robots reference.
- Five viewport widths, keyboard skip link and native mobile navigation.
- Invalid-input rejection, encoded Unicode/special characters and preview focus.
- Actual clipboard write/read round-trip (normalizing platform line endings).
- Forced clipboard rejection selects the full manual-copy preview and reports failure honestly.
- Editing clears prepared data; a pending copy completing afterward does not overwrite the new status.
- Reduced motion, missing image and no-JavaScript fallbacks; no runtime errors observed.
- node --check script.js, git diff --check and unchanged photo Git blob also passed.

The Phase 1 PR was merged as 9d52687b27e731fe1ffadf97277f0506ab5e8175. GitHub Pages deployment succeeded and the published HTML was confirmed to contain the redesign. The unrelated Cloudflare Workers build was already failing on the preceding main commit; its underlying dashboard logs are outside this phase.

No claim of measured conversion lift, email delivery, search indexing, or screen-reader/cross-browser certification is made. Phase 2 remains on a review branch until merged.
