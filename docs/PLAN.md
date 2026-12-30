# PLAN — phases and progress

Work one phase at a time on its own branch (`phase/<n>-<name>`). Exact prompts and expected commits for each phase: the **Portfolio Runbook** (kept outside the repo). Tick boxes in the same commit that proves them.

## Phase 0 — Repo hygiene · Sam
- [x] Vercel project connected to `Portfolio`
- [x] Branch protection on `main` (PR required, status checks, no force push)
- [x] Dependabot alerts + security updates on
- [x] Remote URL uses `Theesamkos/Portfolio`

## Phase 1 — Foundation: scaffold, tooling, CI, security baseline
**Lesson:** quality and security gates are scaffolding, not features.
- [x] Next.js + TS strict + Turbopack + pnpm, versions verified; existing docs preserved
- [x] ESLint, Prettier, lefthook pre-commit
- [x] Vitest + Playwright smoke test
- [x] `lib/env.ts` Zod env validation with `server-only`
- [x] Security headers + report-only CSP
- [x] CI: typecheck, lint, test, build, e2e, gitleaks, audit — job `ci`
- [x] Dependabot config
- [x] CI green; Vercel preview loads
- [ ] securityheaders.com A or better — scan the production URL after merge, tick on `main` (see Handoff)

## Phase 2 — Content model + list view
**Lesson:** progressive enhancement — the list view is the real site.
- [x] Schema + ProjectId enum + 8 seeded projects; validation tests
- [x] Design tokens + fonts
- [x] UI store + tests
- [x] SSR list view (works with JS off), mobile e2e
- [x] Lighthouse mobile ≥ 90; real phone check — Lighthouse measured locally only (100 against the production build; not run on the preview); phone and Mac checks passed on the Vercel preview (Sam)

## Phase 2.5 — Visual direction: light glass
**Lesson:** design tokens are a contract; a whole look changes in one file.
**Spec:** docs/DESIGN.md + docs/design/reference-hero-light.png + reference-ring-light.png
- [x] Light glass tokens, Inter + JetBrains Mono, background glows
- [x] UI primitives: Button, Chip, GlassPanel, MonoLabel
- [x] Sticky glass nav bar (desktop + mobile)
- [x] Hero restyled: actions, resume link, contact links
- [x] Project cards as glass panels; DetailPanel with mobile bottom sheet
- [x] About section (facts from AI_GUIDE.md only)
- [x] Contrast ratio reported ≥ 4.5:1; JS-off still complete; Lighthouse mobile ≥ 90; phone check — `--ink-dim` on `--glass` 6.61:1; JS-off e2e passes; Lighthouse mobile 100 locally against the production build (not run on the preview); phone check passed on the Vercel preview (Sam)

## Phase 3 — 3D project ring
**Lesson:** the render loop — motion in useFrame on refs.
**Spec:** docs/DESIGN.md "3D scene" + the reference images
- [x] Transparent isolated renderer, lazy-loaded after first paint — `Renderer.tsx` is the only Canvas config; the scene is one lazy chunk (`next/dynamic`, `ssr: false`); e2e: mounts with no console errors, list stays if the chunk fails
- [x] Glass platform, core with halo, 8 glass panels, lighting + selective bloom — glass is a transparent physical material, not transmission (docs/DECISIONS.md); checked by eye at all three tiers, no automated visual test
- [x] Camera rig + pointer/wheel/swipe/keyboard controls + prev/next — e2e: arrows, Enter, drag, buttons; touch swipe checked by the ui-auditor in an emulated phone, not on a real one; wheel is horizontal only
- [x] Performance tiers; mobile carousel layout — tiers follow drei `PerformanceMonitor`; `?tier=` pins one; carousel below 1024px, e2e at 375px
- [x] Intro, reduced motion, live-region announcements, list/ring toggle — intro is the panels' staggered rise only: "name resolves last" and the glow fade-in are not built (the name is the LCP element); reduced motion and the announcements have e2e tests
- [x] Matches reference side by side; ~60fps laptop; JS before 3D < 150 KB gz; phone check — measured: 60 fps at every tier (Apple M5, headless Chrome, capped at 60); first-load JS +2.2 KB gz. Side-by-side comparison (screenshots in `docs/screenshots/phase-3/`) and the real phone check passed (Sam, 2026-11-26); the gaps he saw are Phase 4's scope

## Phase 4 — Polish pass on the look
**Lesson:** the last 10% is where "nice" becomes "what?!".
- [x] Diff against the reference fixed in order of visual impact — built: near-square frosted cyan-blue panes with icon, pitch and status dot; soft glowing front edge with a pool of light on the disc; halo as an orbit; opaque sphere half behind the front panel; panel reflections on the disc (high tier); disc in frame at rest and when selected. Judged by eye from `docs/screenshots/phase-4/`, no automated visual test. Sam's real phone check passed on 2026-11-26 (the sheet opens at the title) and he asked for the box to be ticked
- [x] Hover/press states; ring damping tuned; detail panel motion — `pressable` utility at 150ms (e2e: button scales to 0.97 while pressed, card lifts 6px); ring on a critically damped spring (7 unit tests: 60/120Hz, no overshoot, exact rest); panel closes over 240ms (sampled: opacity 1 → 0 in about 250ms, content kept). The sheet has half and full snap points with a draggable handle (e2e)
- [x] Placeholder project icons in the reference style — 8 isometric SVGs, each under 4 KB (unit test)
- [x] Loading and no-WebGL fallback states — e2e: loading line while the chunk is delayed, note with WebGL disabled and when the chunk fails, nothing with `?view=list`
- [x] Start on the low tier when WebGL reports a software renderer — e2e on SwiftShader draws `data-tier="low"`; `?tier=` still wins; 13 unit tests for the renderer names
- [x] ui-auditor findings fixed; Lighthouse a11y ≥ 95 — audit: 0 high, 3 medium (all fixed; the focus ring has an e2e assertion, the touch-drag case has none), 7 low (4 fixed, 3 under "Later"). Lighthouse accessibility 100 on ring and list, mobile and desktop, against the production build; ring view performance 97 mobile / 100 desktop with CLS 0 after the slot fix (e2e holds layout shift under 0.1 at 1280 and 375)

## Phase 4.5 — Ring and nav hardening
**Lesson:** Tab follows the DOM, not the screen; reduced motion should change the render loop, not only the CSS.
Works through items from "Later" while Phase 5 waits on API keys. Branch `feat/phase-4.5-hardening`.
- [x] Tab from the non-modal detail panel reaches the ring controls — the panel now sits before the projects section in the document; e2e: Tab from its last button lands on the stage, then Previous and Next, and Shift+Tab returns
- [x] The "3D view isn't available" note is announced by a live region — it mounts empty and fills 150ms later (unit test, and e2e reads its text at the moment it mounts). Not heard in a real screen reader by anyone yet (Sam)
- [x] Render on demand under reduced motion; redraw on input and focus change only — `frameloop="demand"`; e2e counts animation frames (fewer than 3 a second at rest) and checks keys, drag, a resize and switching the setting on an open page
- [x] Label math skipped on frames where ring, camera and stage have not moved — unit-tested helper; no measurable saving (about 10 ms of script per second at rest before and after)
- [x] 3D chunk measured before and after; trimmed only where it is a clear win — `pnpm size`: 323,346 → 299,393 bytes gzipped (−24 KB) by dropping drei's unused HDR loaders; the high tier is pixel-identical. `optimizePackageImports` saved nothing and was not kept
- [x] Nav: active section underlined while scrolling; pill at full viewport width — IntersectionObservers only; e2e for scrolling, a followed link, a page opened at `/#about` and an interrupted jump. On screens wider than about 1200px the name sits left of the hero text: Sam to judge from `docs/screenshots/phase-4.5/`
- [x] Ring: blur on the non-front panels (high tier); minimum readable pane title size — titles 12px and small print 10px on screen at 320, 375, 768, 1024 and 1280 (measured on all 8 projects); blur judged by eye, on software WebGL and in a 2x screenshot only
- [x] Icons on the list cards — in the middle of each placeholder poster; e2e: 8 lazy images, no layout shift, LCP still the hero text
- [x] A `tagline` (≤ 40 characters) per project on the panes — schema and unit test; the eight are drafts for Sam to correct
- [x] No regression: Lighthouse, CLS 0, 60 fps on the high tier; code-reviewer and ui-auditor findings fixed — ring view 91 mobile / 100 desktop (`main` on the same machine: 87–89 / 100), accessibility 100, CLS 0; 120 fps idle and turning at 1440px and 375px (Apple M5, headless Chrome, GPU on). Code review: 4 findings, all fixed. UI audit: 0 high, 4 medium (2 fixed, 2 under "Later"), 6 low (4 fixed, 2 under "Later"). List view is **not** CLS 0 — see Handoff: it is the same on `main`

## Phase 5 — AI guide
**Lesson:** grounding beats RAG here; tools drive UI; evals test prompts.
- [ ] Provider config, grounded cached prompt, Zod tools
- [ ] Rate-limited, token-capped streaming route
- [ ] Chat panel wired to ring
- [ ] `pnpm eval` ≥ 18/20; security-reviewer findings fixed

## Phase 6 — Case studies + access requests
**Lesson:** server actions keep secrets off the client.
- [ ] Static case study pages + metadata + OG images
- [ ] Request-access server action (validated, honeypot, rate-limited) + form
- [ ] No secrets in client bundle

## Phase 7 — Real assets and content (overlaps 3–6)
- [ ] All 8 projects: screenshots, verified link or video, corrected copy, honest status

## Phase 8 — Polish, enforce CSP, launch
- [ ] CSP enforced, no console errors
- [ ] Lighthouse ≥ 90 all four, mobile + desktop
- [ ] a11y pass, 404, error boundaries, analytics
- [ ] README rewritten; all three subagent reviews clean
- [ ] Launched: uptime monitors, OG preview checked, phone test by someone else

## Handoff
_(updated at the end of each session)_

**2026-12-30 — Phase 4.5 complete on `feat/phase-4.5-hardening`, waiting on Sam's review and merge.** Phases 1–4 are merged. Next: Phase 5, the AI guide, when the API keys exist.
- **Found, not fixed — list view shifts on load:** `/?view=list` scores CLS 0.19–0.22 on every warm load, at 375px and 1280px, and so does `main` (0.189 on 4 of 5 loads; only the first load after a server start is 0, which is how Phase 4 recorded 0). The ring's slot is in the server HTML at full height and collapses during hydration, after the page has painted. Lighthouse catches it on about half its runs (performance 90 instead of 100). The no-WebGL path shifts the same way. The usual visit, `/` with WebGL, is CLS 0. A fix is under "Later"; it adds an inline script, so it is Sam's call.
- **Sam to judge by eye** (`docs/screenshots/phase-4.5/`): the full-width nav pill on a wide screen; the blur on the side panes on a real retina screen; long titles wrapping to two or three lines on the phone's side panes; the eight taglines.
- **Not verified by anyone:** the live region in a real screen reader; Safari and Firefox; a real phone.
- **Checks:** typecheck and lint clean; 177 unit tests; 61 e2e tests.
- **JavaScript (`pnpm size`):** first load 188,393 → 189,054 bytes gzipped (+0.6 KB: the nav's section tracking); lazy 3D chunk 323,346 → 299,393.
- **Lighthouse 13.9.1, production build, headless Chrome (ring drawn in software, low tier), two runs each:** ring 91 / 91 mobile, 100 / 100 desktop, CLS 0; list 100 or 91 mobile, 100 or 90 desktop, depending on whether the run caught the shift above. Accessibility 100 on all eight runs. One earlier run scored the ring at 69 while other jobs were using the machine; it did not repeat.
- **New rule for scene code:** under reduced motion the canvas draws on demand — see AGENTS.md "Reduced motion renders on demand".

**2026-11-26 — Phase 4 complete on `phase/4-polish` (PR #10), waiting on Sam's merge.** Phases 1, 2, 2.5 and 3 are merged. Next: Phase 5, the AI guide.
- **Phase 4 is closed:** Sam's real phone check passed on 2026-11-26, and the sheet opens at the title. The "sheet opens scrolled down" report was never reproduced in Chromium or WebKit emulation, so which of the guards fixed it is not known (scroll reset after the dialog opens, `preventScroll` on focus moves, always reopening at half height).
- **Sam — securityheaders.com (A or better):** still open from Phase 1.
- **Layout shift in ring view, fixed:** the ring used to mount at zero height and take the list's place, which Lighthouse scored at CLS 0.44 (mobile) and 0.51 (desktop), performance 46 and 62. Its slot is now in the server HTML at full height and the list fades out under it. Lighthouse on the production build, ring view: CLS 0 on both; performance 97 mobile, 100 desktop; accessibility 100. List view: 100 / 100, CLS 0. Lighthouse ran in headless Chrome, which draws the ring in software on the low tier. The "before" figures were measured on this branch before the fix, not on `main`.
- **Checks:** typecheck and lint clean; 172 unit tests; 53 e2e tests. e2e runs WebGL in software, so it proves behavior, not speed.
- **JavaScript:** first-load scripts 187,122 → 188,358 bytes gzipped (+1.2 KB: the renderer probe, the ring's slot and its notes, the `pressable` classes), measured as the gzipped sum of the scripts in the home page's HTML — compare deltas only. About 4 KB of the 150 KB budget is left on the ui-auditor's scale. The lazy 3D chunk was not re-measured.
- **Frame rate:** 60 fps idle and turning at high, medium and low, at 1440px and 375px, on an Apple M5 in headless Chrome with the GPU on, against the production build. Capped at 60, so no headroom figure. Not measured on a mid laptop or any phone.
- **Not what the plan said:** the halo leans 6°, not 15° (the camera already looks down 9°, so it shows at about 15°); the sphere is opaque, not translucent glass; the panes have no pitch below 1024px; the first sheet snap is 55% of the screen, which on a small phone shows the title, pitch and the start of the bullets, not all three; chips have no hover state; the "before" screenshots come from the dev server (they show the dev-only tier readout). All in docs/DECISIONS.md or docs/DESIGN.md.
- **Not verified by anyone:** Safari, Firefox, a real screen reader, a real GPU other than the M5.
- **Content:** every project is `coming-soon`, posters and icons are placeholders, and real posters must not become the LCP element. Check docs/AI_GUIDE.md's eval line "agents? → software-factory/acme-invoice-agent" still reads right in Phase 5.
- **`?view=list`** keeps the ring from loading; **`?tier=high|medium|low`** pins the effects tier. A software renderer starts and stays on low, so e2e pins `?tier=high` for the one full-pipeline test. The tier readout shows in `pnpm dev` only.
- **Local setup:** `brew install gitleaks` on a new machine. `PORT=3100 pnpm e2e` if port 3000 is taken; stop any `next start` left on that port first, or Playwright reuses its old build. `pnpm exec playwright install webkit` if you want to run the phone emulation checks in WebKit.

## Later
- Code room (if source sharing allowed and repos stay private) · custom domain · "More work" grid · Spanish version
- List view: collapse the ring's slot before first paint for `?view=list` (an inline script in `<head>` that sets an attribute, CSS keyed on it, and its hash in the CSP) — removes the CLS of about 0.2 described in the Handoff. The no-WebGL path needs a different answer (WebGL cannot be probed before paint)
- Nav: line the name and "Contact me" up with the content column on wide screens, or cap the pill's width (Sam's call)
- Ring: "name resolves last" intro · core-to-panel light trace (Phase 5) · on the carousel, side-pane text runs 2–9px onto the front pane's edge (pad or clip the side labels) · at 1024px with the panel open the left pane's text is cut by the stage edge (fade the labels with the canvas's mask) · a side pane's index label sits on the icon of the pane behind it · long titles on the phone's side panes wrap over the icon
- Ring view: opening the desktop panel makes the hero 91px taller and moves the ring down
- First-load JS is 184.6 KB by `pnpm size` against the 150 KB line in docs/ARCHITECTURE.md; the two figures were never measured the same way — decide which one is the budget
