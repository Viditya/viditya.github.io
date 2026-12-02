# EGM phase 3: project inquiry context and continuous verification

## Known gaps
Project cards explain engineering work but do not carry a visitor's chosen project into the inquiry brief. The browser suite is committed but does not yet run automatically on pull requests.

## Acceptance contract
- Add an explicit inquiry link to each of the four cards, retaining native #contact navigation without JavaScript.
- With JavaScript, populate a labelled, editable project reference and select the matching existing focus. Preserve the visitor's name, reply email, challenge and outcome.
- Selecting a project clears an already-prepared brief, its email link and pending copy status. Include the project reference in the subsequent mailto and clipboard text.
- Link KALKI to its verified public Memory OS implementation notes. Do not infer that the unrelated physical-agents repo is AetherSpatial, and do not expose links to private project repositories.
- Run source, JavaScript syntax, responsive and inquiry browser checks automatically on pull requests and main pushes.
- CI uses a read-only contents token, no deployment credentials, pinned action commits and a finite timeout. Test dependencies remain development-only.
- Preserve static GitHub Pages hosting and the original photo asset.

## Test approach
Add the project-context browser assertions first and observe their failure against Phase 2; implement the flow and rerun the complete regression suite. Verify successful and denied clipboard behavior still pass. Observe the new GitHub Actions job before considering CI operational.

## Deployment follow-up
PR #3 merged as 0e964aa8ac06ac4cea4359eb0d9a88de65e4ff15 and its GitHub Pages workflow succeeded. The pre-existing Cloudflare Workers failure is separate; no Cloudflare configuration or account settings are changed here.

## Verification results
The new project-context browser case failed on Phase 2 because the expected project inquiry link did not exist. After implementation, the full browser suite passed at all five viewport widths, including all four project references/focus choices, preservation of visitor input, Unicode encoding, actual copy/readback, rejected clipboard fallback and stale pending-copy invalidation. Source metadata/anchors/labels, reduced motion, failed image and no-JavaScript checks also passed. JavaScript syntax, diff whitespace and workflow YAML structure/permissions were checked. Original photo blob remains 4eebbb31365b9321d77ea108c97eac75f7681b86.

Published Phase 2 HTML was fetched and confirmed to include the preview, copy control and structured metadata. Direct browser navigation to the remote site failed in this execution environment, so no claim of a full live-browser run is made; interaction tests ran on the local HTTP server.

CI is considered verified only after the new GitHub Actions job reports success. Its result will be recorded in the PR.
