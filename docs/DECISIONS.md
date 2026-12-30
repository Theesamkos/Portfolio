# Decisions (lightweight ADRs)

Newest first. One entry per architectural choice: context → decision → consequence.

## 2026-12-30 · Under reduced motion the canvas renders on demand
- **Context:** with `prefers-reduced-motion` the scene already had no intro, no pulse and instant eases, so nothing in it moved by itself — but the canvas was still redrawn every frame. That is battery and heat for the visitors who asked for less.
- **Decision:** `Renderer.tsx` sets R3F's `frameloop` to `"demand"` when reduced motion is on (`"always"` otherwise, `"never"` while paused). A frame is drawn only when something asks: every store change (one subscription in `Renderer.tsx`), and `redraw()` from `components/scene/redraw.ts` for changes that never reach the store — drag moves, hover and press on a pane, an icon texture arriving. The loop's parts read each other a frame late (the ring turns, the panels and labels follow on the next frame; the camera moves, the labels are projected with it on the next), so the ring and the camera rig call `state.invalidate()` whenever they move, and so do eases that take several frames in this mode (the drag follow, the core's activity). The chain carries itself; it does not rely on a frame count, because R3F cuts a pending count back to one when it resizes.
- **Consequence:** at rest the page asks for no animation frames (e2e counts them: fewer than 3 a second, against a running loop). drei's `PerformanceMonitor` is not mounted in this mode — with no steady frames it would read rest as a slow device — so the tier stays where it started. New scene code that changes what is drawn without going through the store or React props must call `redraw()`, or it will look frozen under reduced motion; e2e covers keys, drag, a resize and live switching of the setting. (The first version counted frames, and a resize left the labels off their panes — found in code review.)

## 2026-12-30 · The ring's environment map is built without drei's `<Environment>`
- **Context:** the lazy 3D chunk was 315.8 KB gzipped. `optimizePackageImports` for drei, postprocessing and three changed nothing (Turbopack already drops unused exports). What it could not drop: drei's `<Environment>` imports its HDR, EXR and gain-map loaders at module level, and the ring uses none of them — its environment is a few light panels rendered once.
- **Decision:** `components/scene/StudioEnvironment.tsx` does that one job (children drawn once into a cube render target, set as `scene.environment`), following drei's own portal code. `Lightformer` still comes from drei.
- **Consequence:** lazy chunk 323,346 → 298,756 bytes gzipped (−24 KB) at that commit, 299,393 at the end of Phase 4.5; a screenshot of `/?tier=high` at 1280×800 is pixel-identical before and after. `pnpm size` (`scripts/bundle-size.mjs`) prints both the first-load and the lazy figure from the production build, so the numbers have a method now. If the scene ever needs an HDR file, use drei's component again.

## 2026-12-30 · The nav marks the current section from position and from the last link followed
- **Context:** the underline should follow scrolling without a scroll listener. Position alone cannot do it: About and Contact are short and share the page's last screen, so at the end of the page both are "where the visitor is", and neither reaches a reading line in the middle of the viewport.
- **Decision:** `NavLinks.tsx` (client) uses two IntersectionObservers: a thin band 55% down the viewport (the section crossing it), and a whole-viewport one (which sections are wholly in view, and whether the hero still is). The current section is the last of those in nav order; a section the visitor just asked for (a nav click or any `#anchor`) wins while any of it is on screen. State is `aria-current="location"`, and the underline is styled from that attribute.
- **Consequence:** about 0.6 KB gzipped of first-load JS (188,393 → 189,054 bytes for the whole phase, by `pnpm size`). At the very end of the page "Contact" is current unless "About" was just followed. The reading line sits below the middle so that "Projects" is current at the top of the page on a laptop-height window; a jump the visitor interrupts by scrolling is dropped. The label-math skip from the same phase (`changedSince` in `lib/ring.ts`) is correct but made no measurable difference: script time at rest was about 10 ms per second before and after.

## 2026-11-26 · The ring's slot is reserved in the server HTML
- **Context:** the scene mounted invisibly at zero height and, once ready, took the list's place. Replacing a tall list with a short ring moved the whole projects section, and the hero's padding changed with the view too. Lighthouse measured CLS 0.44 (mobile) and 0.51 (desktop) and performance 46 and 62 in ring view.
- **Decision:** `RingStage.tsx` renders the ring's slot on the server at the ring's final height, above the list. The scene fills the slot; the list fades out below it (`display` with `allow-discrete`). The hero's padding is the same in both views, and in ring view the projects section keeps most of the screen's height so later sections do not jump into view. The slot collapses only when there will be no ring: `@media (scripting: none)`, `?view=list` (read with `useSyncExternalStore` so it happens during hydration, before paint), no WebGL, a failed scene (CSS `:has()` on the note), or "List view".
- **Consequence:** CLS 0 and performance 97 / 100 in ring view. While the scene loads, the first screen shows the hero and an empty slot with "Loading 3D view", and the list starts below it — the list is no longer the first thing under the hero for visitors who will get the ring. `SLOT_HEIGHT` must be kept equal to the stage plus controls in `RingScene.tsx`; an e2e test compares them. This refines the 2026-11-24 entry below: the ring still takes over only when ready and the visitor is not using the list, and that visitor now gets a "Show the 3D ring" button in the slot.

## 2026-11-26 · The bottom sheet's drag is hand-written, with two snap points
- **Context:** on a phone the detail sheet covered 85% of the screen at once, and its handle was decoration. Sam asked for half height first and full on drag up.
- **Decision:** no sheet library. The handle is a real button: pointer events with pointer capture write the sheet's height straight to the element while dragging (no React state per move), and a pure function in `lib/sheet.ts` decides where it settles (half, full or closed) from its height and speed at release. Pressing the handle toggles half and full, so it works from a keyboard and a screen reader.
- **Consequence:** about 60 lines in `DetailPanel.tsx` and no new dependency. The first snap is 55% of the screen: on a small phone that shows the title, the pitch and the start of the bullets, not all three. The sheet always reopens at half height.

## 2026-11-26 · The ring turns on a spring, not plain damping
- **Context:** Phase 3 eased the ring with exponential damping, which is frame-rate independent but has no velocity: it starts at full speed the moment the target changes and stops dead when a drag lets go.
- **Decision:** `smoothDamp` in `lib/ring.ts`, a critically damped spring that carries velocity (the SmoothDamp from Game Programming Gems 4), written and unit-tested here instead of adding an animation library.
- **Consequence:** the ring eases in, keeps a drag's speed on release, cannot overshoot, and lands exactly on its target, so a ring at rest writes no styles. Other eased values (opacity, scale, camera) still use `ease`.

## 2026-11-26 · A software WebGL renderer is capped at the low tier
- **Context:** with no usable GPU the browser draws WebGL on the CPU. The frame-rate monitor would step down to low eventually, but only after showing several seconds of the slow path.
- **Decision:** the probe in `RingStage.tsx` reads the renderer name (`WEBGL_debug_renderer_info`, or `RENDERER` where that extension is retired) and `lib/webgl.ts` decides whether it names a CPU renderer. If so the ring starts on low and the ceiling is low. `?tier=` still wins.
- **Consequence:** a browser that hides the renderer name is treated as a GPU and falls back to the monitor. e2e runs on SwiftShader, so unpinned runs draw the low tier.

## 2026-11-26 · While a project is selected the camera backs off as well as sliding
- **Context:** selecting a project slid the camera so the ring moved left of the detail panel, but the disc then ran out of the left and bottom of the stage.
- **Decision:** `activeZoom` in `layout.ts`: the camera also sits 18% further back while a project is selected, and slides further, so the whole disc fits beside the panel. The resting framing was lowered and pulled back so the disc is inside the stage there too.
- **Consequence:** the ring is smaller while the panel is open, and a little smaller at rest than in Phase 3.

## 2026-11-26 · About is hidden below 1024px
- **Context:** Sam's phone check: the first screens on a phone should be the projects.
- **Decision:** the About section is `hidden lg:flex` and the mobile menu drops its link. CSS only, so it is the same with JavaScript off.
- **Consequence:** phone visitors get no prose about Sam until the AI guide (Phase 5); his name, identity line and contact links are still in the hero.

## 2026-11-26 · The core sphere is opaque; the panes stay translucent
- **Context:** the sphere was translucent glass like the panels. In practice the panel behind it showed through as a pale rectangle, and the two directional lights left small sharp highlights on it. The output pass scales colors far above screen white down to keep their hue, so those highlights came out as dark dots. Rectangle plus two dots read as a face.
- **Decision:** the sphere is an opaque, slightly rough `MeshStandardMaterial` in `--glow`, with a soft gradient sprite behind it for the glow. It writes depth, unlike the rest of the glass.
- **Consequence:** the far half of the halo is hidden behind the sphere, which is what makes the halo read as an orbit. The sphere no longer shows what is behind it. A sharp highlight on any material brighter than about 1.5 will come out dark for the same reason; keep new glossy materials rough enough to stay under it.

## 2026-11-26 · Soft light is a gradient texture, not bloom
- **Context:** the reference's front panel has a soft glow around its edge and a pool of light on the disc. Bloom only spreads what is already brighter than its threshold, drawing the edge far over the threshold gave a hard saturated stroke, and the low tier has no bloom at all.
- **Decision:** the pane tint, the glow around the front panel, its pool on the disc and the core's glow are small gradients drawn once on a 2D canvas (`components/scene/textures.ts`). The front edge is drawn only just above bloom's threshold.
- **Consequence:** the same look on every tier, at no per-frame cost. The low tier has no post-processing pass and blends translucent layers heavier, so the pane tint is thinned there (`LOW_TIER_TINT`).

## 2026-11-26 · A `--glass-tint` token for the ring's panes
- **Context:** the panes were tinted with `--bg-glow-2`, a periwinkle that read violet on glass; the reference is a cyan-leaning blue.
- **Decision:** one new color token, `--glass-tint` (`#cdeaff`), used only by the 3D panes and their tint gradient.
- **Consequence:** not a text or UI color; it has no Tailwind utility and no contrast rule.

## 2026-11-24 · The ring takes over the page only when it is ready and the visitor is not using the list
- **Context:** the first build switched to ring view the moment the lazy chunk mounted. The ui audit showed two failures: on a slow connection the list vanished under a visitor already reading card 5 (scroll position and focus lost, CLS 0.81), and a chunk that failed to load reached Next's root error screen and replaced the whole page.
- **Decision:** the scene mounts invisibly and out of the flow, and switches to ring view only when its WebGL context exists — and only if the visitor has not scrolled past half a screen, has no panel open and has no focus in the list. Otherwise the nav offers "Ring view". The dynamic import resolves to nothing on failure, an error boundary in `RingStage` catches anything the scene throws, and a lost WebGL context switches back to the list until it is restored.
- **Consequence:** the list is what the page falls back to in every failure case, each covered by an e2e test. `next dev` appending rules to AGENTS.md is switched off (`agentRules: false`) — unrelated, but found in the same phase.

## 2026-11-24 · The ring has a "front" project that is separate from the selected one
- **Context:** the store had one field, `activeProjectId`, and the detail panel opens whenever it is set. If arrow keys and drag wrote to it, the panel would open on every step — and below 1024px the panel is a modal sheet that covers the carousel.
- **Decision:** add `frontProjectId`. Arrow keys, drag, swipe, wheel and the buttons under the ring move it (`setFrontProject`); Enter, Space or a click on the front panel calls `focusProject`. `focusProject` also sets the front, so the ring follows every selection (panel Previous/Next, the guide in Phase 5). While a project is selected, turning the ring moves the selection too, so the open panel always matches the front panel.
- **Consequence:** one more field, covered by `store/ui.test.ts` and `components/scene/actions.test.ts`. Guide tools keep calling `focusProject` only.

## 2026-11-24 · In ring view the list is hidden with CSS, not removed
- **Context:** showing the ring and the card grid together brings back the Phase 2.5 audit problem: on desktop the ring view's panel is non-modal, so it would cover cards that can still take focus.
- **Decision:** the scene sets `data-view="ring"` on `<html>` when it mounts and `app/globals.css` hides `[data-project-list]`. The list stays in the DOM and is the page whenever the ring is not: JavaScript off, no WebGL, `?view=list`, or "List view" in the nav.
- **Consequence:** no client code is needed to hide the list, and the fallback is the default state, not a code path. List-view e2e tests open `/?view=list`.

## 2026-11-24 · Post-processing on a transparent canvas needs an alpha fix; bloom's mipmap blur stays off
- **Context:** the canvas is transparent so the page shows through. With `EffectComposer` on, every translucent surface rendered solid white. Cause: the composer blends in linear light and converts to sRGB at the end, after alpha was multiplied in, so pixels end up brighter than their alpha and the browser adds them to the page. Separately, `Bloom mipmapBlur` turned the whole canvas opaque white.
- **Decision:** `components/scene/Effects.tsx` ends with a small custom effect that un-multiplies, converts and re-multiplies, and raises alpha to cover bloom's added light (so glow tints the page blue instead of bleaching it). `mipmapBlur` is off. Bloom's threshold is 1.7, above lit white glass; only the halo and the front panel's edge are drawn brighter than that.
- **Consequence:** bloom is selective without a second render or layers. Any new bright material has to stay under 1.7 or it will glow. Checked by eye at all three tiers; there is no automated visual test.

## 2026-11-24 · Panel labels are plain DOM moved by the render loop, not drei `Html`
- **Context:** the plan was drei `Html` for titles and index labels. With drei 10.7.9 and React 19.3 the first `Html` in the tree mounted empty (it follows tree position: reversing the panels moved the empty one), and each `Html` creates its own React root.
- **Decision:** `RingScene` renders the eight labels as ordinary DOM over the canvas. Each `ProjectPanel` projects three corners of its pane to screen pixels every frame and writes a CSS `matrix()` onto its label. Labels are `aria-hidden`; the stage's label, the live region and the controls carry the same information in order.
- **Consequence:** real DOM text with no extra roots. The mapping is affine, so text is not foreshortened within a pane — not noticeable at this field of view. Labels of panels at the back fade out, because DOM cannot be hidden behind WebGL.

## 2026-11-24 · Glass is a transparent physical material, not transmission
- **Context:** docs/DESIGN.md called for `MeshPhysicalMaterial` with transmission on the high tier. Transmission samples a render of the opaque objects behind the surface; in this scene everything is translucent and the canvas itself is transparent, so there is nothing for it to sample, and it costs an extra pass.
- **Decision:** high tier uses `MeshPhysicalMaterial` with clearcoat and environment reflections; medium and low use `MeshStandardMaterial`. No transmissive material anywhere. This was decided from how transmission works, not from a side-by-side test.
- **Consequence:** one render pass fewer on the high tier. If a later design puts opaque art behind the glass, try transmission on the core only.

## 2026-11-24 · The environment map is built in code, not loaded
- **Context:** drei's `Environment` presets download an HDR file from a third-party CDN. The CSP blocks that, and it would add a request before the scene looks right.
- **Decision:** `Lighting.tsx` builds the environment from four `Lightformer` panels, rendered once.
- **Consequence:** no network request, no new CSP source, colors come from tokens.

## 2026-11-24 · Only a horizontal wheel turns the ring
- **Context:** capturing the vertical wheel over the ring would stop the page from scrolling whenever the pointer is on it — on a page where the ring fills most of the first screen.
- **Decision:** a horizontal wheel or trackpad swipe steps the ring; vertical scrolling is never intercepted. On touch, `touch-action: pan-y` gives vertical pans to the browser and horizontal ones to the ring.
- **Consequence:** a mouse with only a vertical wheel uses drag, the arrow keys or the buttons.

## 2026-11-24 · three.js, React Three Fiber, drei and postprocessing added
- **Context:** Phase 3. Versions checked with `npm view` on the day: three 0.187.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, @react-three/postprocessing 3.2.2, postprocessing 6.39.6.
- **Decision:** all four load only in the lazy scene chunk (`next/dynamic`, `ssr: false`).
- **Consequence:** first-load JavaScript grew by 2.2 KB gzipped (the loader with its error boundary, and the nav toggle). The lazy chunk is 315 KB gzipped — one chunk, not yet trimmed.

## 2026-11-24 · Card blur is off; blur stays on the nav, menu and detail panel
- **Context:** all eight cards had `backdrop-filter: blur(20px)`. The only thing behind a card is the page's soft gradient, and the ui-auditor's on/off comparison showed card interiors unchanged. Each blurred card is still a layer the browser re-samples on every scroll frame. Phone frame times were not measured: headless main-thread timing was identical either way and cannot see GPU cost.
- **Decision:** cards, About and the footer use `GlassPanel blur={false}`. Blur stays where content really passes underneath: the nav bar, the menu and the detail panel.
- **Consequence:** no visible change, eight fewer backdrop-filter layers. If a later design puts imagery behind the cards, turn the prop back on and measure on a phone first.

## 2026-11-24 · Detail panel and mobile menu use native `<dialog>` and `popover`
- **Context:** the detail panel must be a side panel on desktop and a bottom sheet on phones, and the mobile menu must work with JavaScript off. A hand-built modal needs a focus-trap library and its own Esc, backdrop and scroll handling.
- **Decision:** `DetailPanel` is a `<dialog>` driven by `activeProjectId`; side panel from 1024px, bottom sheet below. It opens with `showModal()` everywhere except the ring view on desktop, which uses `show()` so the ring stays draggable. The first build was non-modal on desktop in the list view too; the ui audit showed it covering the right card column while focus could still move underneath, so the list view is modal at every width. The mobile menu is a `popover="auto"` element opened by `popovertarget`. No dependency added.
- **Consequence:** the browser supplies the focus trap, Esc, backdrop and top layer. Handled in the component: returning focus to whatever selected the project, and ignoring a `close` event that arrives after the panel was reopened. The page scroll is locked behind the sheet in CSS (`html:has(dialog:modal)`, below 1024px only, so no desktop scrollbar shift). jsdom has no dialog methods, so open/close behavior is tested in Playwright.

## 2026-11-24 · Icons are inline SVG, not an icon package
- **Context:** the page needs about a dozen icons, two of them brand marks (LinkedIn, GitHub) that `lucide-react` no longer ships. The page is near its JavaScript budget.
- **Decision:** `components/ui/icons.tsx` holds the icons as Server Component SVG. They are decorative (`aria-hidden`); the label next to each carries the meaning.
- **Consequence:** no dependency, no client JavaScript, no request. Adding an icon means drawing or pasting a path; revisit if the set passes about 30.

## 2026-11-24 · Text uses darker `-ink` shades of the accent and status colors
- **Context:** the light glass spec colors mono labels and links `--accent` and status text `--live` / `--warn`. On glass those measure 4.04:1, 2.92:1 and 1.90:1 at worst — below WCAG AA for small text, and Lighthouse a11y would drop under the 95 target.
- **Decision:** add `--accent-ink` (#1557d6), `--live-ink` (#166534) and `--warn-ink` (#92400e) for text; keep the spec colors for fills, dots, borders and icons. Tailwind's default palette is switched off (`--color-*: initial`) so only tokens can be used. The focus ring is `--accent`, not `--glow`, for the same reason.
- **Consequence:** every text token is at least 4.5:1 on every surface, enforced by `lib/contrast.test.ts`, which reads the values from `app/globals.css`. The look stays close to the reference: the dot carries the semantic color, the text is a darker shade of it.

## 2026-11-18 · The LCP element is hero text; posters get no loading priority
- **Context:** the first card's poster sits inside the phone viewport and is larger than any text, so it became the LCP element (2.7s on simulated slow 4G against a 2.5s budget), whether loaded eagerly or lazily.
- **Decision:** placeholder posters are drawn as inline SVG by `components/hud/Poster.tsx` (no request, not an LCP candidate). Real posters will be lazy `next/image` with no `preload`. An e2e test asserts the LCP element is hero text.
- **Consequence:** LCP equals first paint (0.8s mobile locally). When real posters land the test may fail on phones; fix the layout then (the ring will sit above the list), not by prioritizing a poster.

## 2026-11-18 · Zustand store is a client-only module singleton
- **Context:** the ring, HUD, list view and AI guide must share `activeProjectId`, `filters` and `viewMode`. A store created at module level is shared across requests if server code touches it.
- **Decision:** Zustand 5 (`store/ui.ts`), one module-level store, imported only from client components. Server Components read `content/projects.ts` directly. Default `viewMode` is `list` until the ring ships.
- **Consequence:** no provider, and code outside React (guide tool calls) can dispatch with `useUiStore.getState()`. If state ever has to be rendered on the server per request, move to a per-request store in a context provider.

## 2026-11-18 · Project ids are a type derived from the content
- **Context:** the store, the routes and the guide's tools all take a project id; a free `string` lets typos through.
- **Decision:** `content/projects.ts` declares the seed `as const satisfies ProjectInput[]`; `ProjectId` and `projectIdSchema` are derived from it. `lib/schema.ts` holds the schema (strict objects, readonly arrays) plus cross-field rules: `live` needs a demo link, `video` needs a video link, `team` needs a credit, and only `public` projects may carry a repo link.
- **Consequence:** adding a project is one edit; an unknown id fails typecheck, and content that would ship a dead or private link fails `pnpm test` and the build.

## 2026-11-18 · New package versions wait 3 days before install
- **Context:** compromised npm releases are usually caught and unpublished within a day or two; installing on release day is the exposure window.
- **Decision:** `minimumReleaseAge: 4320` (minutes) in `pnpm-workspace.yaml`, with a matching 3-day `cooldown` in Dependabot. pnpm fails resolution rather than falling back when no version is old enough.
- **Consequence:** a brand-new version (including an urgent security patch) can't be installed for 3 days unless it is listed in `minimumReleaseAgeExclude` — do that deliberately, per package, and remove it afterwards.

## 2026-11-18 · CSP: small enforced policy now, full policy report-only until launch
- **Context:** `frame-ancestors` is not honored in a report-only policy, and nonce-based CSP forces every page to render dynamically, which conflicts with the speed budget.
- **Decision:** enforce only `frame-ancestors`, `base-uri`, `object-src`, `form-action` (they can't break rendering). Ship the full policy as `Content-Security-Policy-Report-Only`, without nonces (`script-src 'self' 'unsafe-inline'`). No report endpoint yet — violations show in the browser console and fail the e2e suite.
- **Consequence:** pages stay static. Phase 8 decides how far to tighten `script-src` (hashes/SRI vs. keeping `'unsafe-inline'`) before enforcing.

## 2026-11-18 · Env vars become required in the phase that uses them
- **Context:** nothing reads a secret until Phase 5, and `next build` sets `NODE_ENV=production` everywhere (CI, previews), so it can't mark a real production deploy.
- **Decision:** `lib/env.schema.ts` validates on every build; the "required" list applies only when `VERCEL_ENV=production` and starts empty. Each variable is added to it in the phase that first uses it.
- **Consequence:** CI and previews build without secrets; a production deploy fails fast with the missing names once a feature depends on them.

## 2026-11-18 · TypeScript 6.0.x, not 7
- **Context:** TypeScript 7.0 is the latest release, but typescript-eslint supports `<6.1` and the Next.js docs say installing TS 7 as `typescript` breaks ESLint config loading.
- **Decision:** pin TypeScript 6.0.3. Skip the side-by-side 6+7 alias setup.
- **Consequence:** one compiler, working lint. Revisit when typescript-eslint supports TS 7.

## 2026-11-18 · Cache Components on from the start
- **Context:** `create-next-app` enables `cacheComponents` by default for App Router in Next 16.
- **Decision:** keep the default (with `partialPrefetching`). Adopting it with zero pages costs nothing.
- **Consequence:** pages prerender by default; request-time data must sit behind `<Suspense>` or use `"use cache"`.

## 2026-11-17 · Open: source code sharing for Gauntlet projects
- **Context:** Gauntlet confirmed Sam can use his Gauntlet projects in the portfolio. Not yet confirmed whether that includes showing source.
- **Options:** (a) source OK → make repos public after a full-history secret scan, no code room needed; (b) showcase only → case studies + "Request code access" form.
- **Status:** pending Sam's confirmation. v1 ships option (b) either way.

## 2026-11-17 · Grounding instead of RAG for the AI guide
- **Context:** 8 projects + a bio fit easily in context.
- **Decision:** pass all content in a cached system prompt. No vector DB.
- **Consequence:** simpler, cheaper, more accurate. Revisit if content outgrows context.

## 2026-11-17 · WebGL renderer, isolated for a later WebGPU swap
- **Context:** R3F's native WebGPU support (v10) is alpha as of Nov 2026.
- **Decision:** stable R3F + WebGL; all renderer setup in `components/scene/Renderer.tsx`.
- **Consequence:** reliable on all browsers now; one-file swap later.

## 2026-11-17 · Vercel AI SDK with a swappable provider
- **Context:** Sam has credits on more than one provider.
- **Decision:** AI SDK; provider + model chosen only in `lib/guide/model.ts`. Anthropic by default.
- **Consequence:** switching providers is a one-line change.

## 2026-11-17 · List view is the real site
- **Context:** recruiters often open links on phones; search engines and screen readers need real HTML.
- **Decision:** SSR list view first; 3D loaded after first paint on top of it.
- **Consequence:** the site works everywhere; 3D is enhancement.

## 2026-11-17 · Launch on *.vercel.app
- **Decision:** custom domain after launch (5-minute change, no rebuild).
