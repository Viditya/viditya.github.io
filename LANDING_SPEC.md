# EGM landing page specification

## Goal
Reposition Viditya Tyagi as Principal AI Systems Architect & Multi-Agent Engineer with a static, responsive, dark landing page and a real contact path.

## Grounding and audit
The original page uses a legacy business analyst/data scientist bio, a generic title, Bootstrap/jQuery dependencies, collapsed mobile navigation without a toggle, percentage skill bars and no primary CTA. Existing contact: viditya.tyagi@gmail.com. Existing photo: photo.jpg. No repository AGENTS.md or separate application JavaScript was present.

Use the user's supplied career, technology and project descriptions. Do not invent testimonials, clients, prices, booking URLs, project demos or release status. The 70–85% figure describes supplied cost-reduction expertise; it is not a guarantee for an inquiry. MCP repository URL was verified. Other build descriptions do not imply public repositories or production releases.

## Conversion assumption
The request ends at the conversion-funnel heading. Default: architecture inquiry CTA → brief → explicit link opening an email draft. No backend, tracking, data persistence or simulated submission. Provide direct email and a no-JavaScript fallback.

## Acceptance gates
- Vanilla HTML, CSS and minimal JavaScript; no build or external runtime dependency.
- Four named engineering builds and exact role positioning, career background and core expertise.
- Preserve photo.jpg byte-for-byte (Git blob 4eebbb31365b9321d77ea108c97eac75f7681b86).
- Responsive desktop/mobile, one h1, semantic navigation, skip link, visible focus, labels, reduced-motion support.
- Mobile navigation works without JavaScript; failed photo uses CSS initials fallback.
- Validate brief fields, encode email content, never report an email as sent.
- SEO title, description, canonical and social metadata.
- Keep existing #bio, #projects and #skills deep links working.
- Browser checks cover layout overflow, mobile menu, form validation, email draft, no-JavaScript, failed image and console errors.
- Open a review PR; merging/deployment is outside this implementation pass.

## Verification results — 2 December 2026
Passed in headless Chromium against a local HTTP server:
- No horizontal overflow and image loaded at 320, 390, 768, 1024 and 1440 px.
- Mobile menu opens and navigates to the project section.
- Required and email validation reject invalid briefs.
- Encoded draft preserves ampersands, greater-than signs, line breaks and the selected focus; focus moves to the explicit draft link.
- Editing the brief invalidates the prior draft.
- Reduced-motion preference disables smooth scrolling.
- Failed image hides the broken image and exposes the CSS initials fallback.
- Without JavaScript, native navigation and direct email remain usable; the enhanced form stays hidden so it cannot submit a query string.
- No JavaScript runtime errors observed.

Also passed: unique IDs, internal anchors, one h1, four project articles, control labels, no third-party script dependencies, node --check, git diff --check. Desktop and mobile screenshots inspected. Photo Git blob is unchanged.

Limitations: the mailto URL is verified, but an external email client was not launched and no email was sent. No claim of measured conversion lift. No backend lead capture is implemented. No screen-reader certification or cross-browser matrix is claimed.
