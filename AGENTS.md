# AGENTS.md — portfolio

Source of truth for any AI coding agent (Claude Code, Cursor, others) working in this repo. Keep it current in the same commit as any change that affects it.

## What this is
Samuel Orth's portfolio: a futuristic holographic-HUD site where visitors browse 8 featured projects on a rotating 3D ring, open case studies, see live demos/videos/code links, and ask an AI guide questions that drive the 3D view through tool calls.

- **Audience:** recruiters, hiring managers, founders. They give it 30–60 seconds, often on a phone.
- **Win condition:** "what?!" in the first 10 seconds, everything they need in 60.
- **Deploy target:** Vercel. Repo: `portfolio`.

Read next, as needed: `docs/PRD.md` (what), `docs/ARCHITECTURE.md` (how), `docs/DESIGN.md` (look), `docs/AI_GUIDE.md` (guide rules), `docs/CONTENT.md` (projects data), `docs/PLAN.md` (phases + progress), `docs/DECISIONS.md` (why), `SECURITY.md`.

## Non-negotiables
1. **Original IP only.** HUD/holographic aesthetic is fine. No Marvel/Iron Man/JARVIS names, logos, sounds, arc reactors, or likenesses anywhere (code, copy, assets, comments).
2. **Speed is a feature.** LCP < 2.5s, interactive < 3s on a mid laptop, 60fps on the ring. 3D loads after first paint.
3. **Progressive enhancement.** The server-rendered list view is the real site and works with JS off. 3D sits on top.
4. **Mobile is first-class.** Effects tiers by measured performance (drei `PerformanceMonitor`), not screen size. Honor `prefers-reduced-motion`.
5. **Accessible.** Keyboard-operable ring (←/→/Enter), visible focus, ARIA labels, real DOM text (never text baked into textures). Lighthouse a11y ≥ 95.
6. **No secrets client-side.** API keys only in server code and Vercel env vars. Never `NEXT_PUBLIC_` a secret.
7. **Every LLM endpoint is capped.** Rate limit + max output tokens + provider spend limit.
8. **Honesty.** Copy and the AI guide only state what's in `content/` and `docs/AI_GUIDE.md`. No invented metrics, degrees, or skills.

## Stack (verify current stable versions with `npm view <pkg> version` before installing — never trust versions from memory)
- Next.js 16 (App Router, TypeScript strict, Turbopack, Cache Components on), pnpm 10 (pinned in `packageManager`), Node 22 (`.nvmrc`)
- TypeScript **6.0.x** — not 7 yet: typescript-eslint doesn't support it (see docs/DECISIONS.md)
- Tailwind CSS 4 (2D HUD layer), loaded through the `@tailwindcss/turbopack` loader in `next.config.ts` — there is no PostCSS config
- React Three Fiber + @react-three/drei + @react-three/postprocessing — **WebGL renderer** (R3F WebGPU is alpha as of Nov 2026; keep renderer isolated in `components/scene/Renderer.tsx` for a later swap)
- Zustand (shared UI state), Zod (all schemas)
- Vercel AI SDK (guide), Anthropic by default; provider chosen in one file (`lib/guide/model.ts`)
- Upstash Redis + @upstash/ratelimit, Resend (access-request email)
- Vitest (unit, `*.test.ts(x)` next to the code), Playwright (e2e smoke in `e2e/`, runs against the production build), ESLint 10 flat config, Prettier, lefthook pre-commit

## Architecture (short — full version in docs/ARCHITECTURE.md)
```
app/
  page.tsx                 # SSR shell + list view (works without JS/WebGL)
  projects/[id]/page.tsx   # case study pages
  api/guide/route.ts       # AI guide: streamText + tools, rate-limited, token-capped
  actions/request-access.ts# server action → Resend email
  fonts.ts                 # next/font (Inter, JetBrains Mono) → CSS variables
  globals.css              # light glass tokens + Tailwind 4 @theme + `glass` utilities — the only place colors/type/shape are defined
content/projects.ts        # single source of truth, Zod-validated; exports ProjectId + projectIdSchema
lib/schema.ts              # Project schema + cross-field rules (no dead or private links)
lib/site.ts                # name, identity line, About copy, nav + contact links (facts from docs/AI_GUIDE.md)
lib/contrast.ts            # WCAG contrast math; contrast.test.ts holds every text token to AA
lib/project-position.ts    # "01 / 08" label, shared by server and client components
lib/ring.ts                # pure ring math: angles, shortest turn, drag snap, key map, the `smoothDamp` spring (unit-tested)
lib/poster-art.ts          # placeholder poster geometry for the list card (inline SVG)
lib/webgl.ts               # names a software (CPU) WebGL renderer; RingStage uses it to start on the low tier
lib/sheet.ts               # the bottom sheet's snap points and where a drag settles (unit-tested)
lib/env.schema.ts          # pure Zod env parser; next.config.ts runs it so a bad env fails the build
lib/env.ts                 # `server-only` + parsed env — the only way app code reads env vars
lib/security-headers.ts    # response headers + CSP (enforced subset, full policy report-only)
lib/guide/                 # model.ts, system-prompt.ts, tools.ts, evals.ts
components/ui/             # primitives, all Server Components: Button, Chip, GlassPanel, MonoLabel, icons (inline SVG)
components/hud/            # 2D overlay: NavBar, NavLinks (marks the section on screen), ViewToggle, Hero, ProjectList, ProjectCard, DetailPanel, About, Poster, StatusChip, RingStage (lazy loader for the scene)
components/scene/          # R3F, all in one lazy chunk: RingScene (root: stage, input, labels), Renderer, Scene, Ring, ProjectPanel, Core, Platform, Lighting, StudioEnvironment, CameraRig, Effects, actions, input, redraw, layout, textures (gradient textures: pane tint, glows, the soft icon copy)
store/ui.ts                # Zustand: activeProjectId, frontProjectId, filters, viewMode, ringReady, tier, coreActivity
e2e/                       # Playwright smoke tests
scripts/bundle-size.mjs    # `pnpm size`: gzipped first-load and lazy (3D) JavaScript of the production build
.github/workflows/ci.yml   # job `ci`: secret scan, audit, typecheck, lint, format, test, build, e2e
```
As of Phase 4 everything exists except `app/projects/[id]`, `app/api/guide`, `app/actions` and `lib/guide/` — those arrive in later phases.

**LCP is hero text.** Posters never get `preload`/eager loading; placeholders are inline SVG with the project's icon as a small lazy `<img>` in the middle, and real posters are lazy images. `e2e/home.spec.ts` fails if the LCP element is an image or outside the hero.
**Project ids:** use the `ProjectId` type (derived from `content/projects.ts`), never a bare `string`.
**Tokens:** only token colors exist in Tailwind (`--color-*: initial`), so `bg-red-500` generates nothing. Colored *text* uses the `-ink` shades (`text-accent-ink`, `text-live-ink`, `text-warn-ink`); the base `accent` / `live` / `warn` are for fills, dots, borders and icons — they fail AA as small text. `pnpm test` fails if a text token drops below 4.5:1.
**Hover and press:** every clickable control uses the `pressable` utility (`app/globals.css`): 150ms color easing and a 0.97 scale while pressed. Don't add a second `transition-*` or `active:scale-*` to an element that has it. Chips are labels and get neither.
**Glass:** build surfaces with `GlassPanel`. Pass `blur={false}` when nothing scrolls behind the pane (cards, About, footer); blur is for the nav, menu and detail panel.
**Detail panel:** `components/hud/DetailPanel.tsx` is a native `<dialog>` that shows whichever project `activeProjectId` names — open it by calling `focusProject(id)`, never by touching the element. Side panel from 1024px, bottom sheet below. The sheet opens at half height and its handle (a real button) drags or toggles it to full; the heights and the snap rule live in `lib/sheet.ts`. It closes with a 240ms exit, so tests should wait for it to be hidden, not assume it is gone at once. It is modal everywhere except the ring view on desktop (`viewMode === "ring"`), where the ring behind it must stay usable. That is why `app/page.tsx` renders it just before the projects section, not at the end of the page: non-modal, Tab leaves the panel for whatever follows it in the document, and that must be the ring. Don't move it, and don't script focus instead.
**Ring:** `components/hud/RingStage.tsx` is the only ring code in the first load; it imports `components/scene/RingScene.tsx` with `next/dynamic` after first paint. It also renders the ring's slot in the server HTML at the ring's final height (`SLOT_HEIGHT`, which must match the stage and controls in `RingScene.tsx`), so the scene fills reserved space and the list fades out below it — no layout shift. The slot collapses only when there will be no ring (JS off, `?view=list`, no WebGL, a failed scene, "List view"). Don't change spacing above the slot by view: the hero's padding is the same in both. Never import anything from `components/scene/` (or `three`, R3F, drei) into a first-load file — `import type` only. In ring view the list is hidden by CSS (`html[data-view="ring"]`), not removed. `/?view=list` keeps the ring from loading; `?tier=high|medium|low` pins the effects tier. A software WebGL renderer starts and stays on `low` (e2e runs on one, so pin `?tier=high` to test the full pipeline); the canvas wrapper carries `data-tier`.
**Front vs selected:** `frontProjectId` is the panel at the front of the ring; `activeProjectId` is the selection that opens the detail panel. Turning the ring calls `setFrontProject`; selecting calls `focusProject`, which also brings that project to the front. Route ring input through `components/scene/actions.ts`.
**Render loop:** anything that changes per frame is written to refs or to the mutable `ringInput` object in `useFrame`, damped with the frame's `delta`, and reads the store with `getState()`. Panel text is DOM (labels in `RingScene`, positioned by `ProjectPanel`), never a texture; its size has a floor on screen (`--pane-scale`, `PANE_TITLE` / `PANE_SMALL` in `RingScene.tsx`).
**Reduced motion renders on demand:** with `prefers-reduced-motion` the canvas has `frameloop="demand"` (`data-frameloop` on the wrapper) and draws only when asked. Store changes ask by themselves (`Renderer.tsx`). Anything else that changes the picture — a ref or `ringInput` written from an event handler, a texture that finished loading — must call `redraw()` from `components/scene/redraw.ts`, and a `useFrame` body that eases over several frames must call `state.invalidate()` until it lands. Forget it and the ring looks frozen in that mode only.
**Bloom:** the threshold (`BLOOM_THRESHOLD` in `Effects.tsx`) sits above lit glass. A new material brighter than that will glow; keep `PremultipliedOutput` last in the composer or translucent surfaces turn white on the transparent canvas. Soft light (pane tint, the glow around the front panel, its pool on the disc, the core's glow) is a gradient texture from `components/scene/textures.ts`, not bloom, so every tier has it. A sharp highlight brighter than about 1.5 comes out as a dark dot; keep glossy materials rough enough to stay under it.
**Pane copy:** the ring's panes show `tagline` (40 characters at most); `pitch` is for the list cards and the detail panel.
**Client components get data as props.** Never import `content/projects.ts` at runtime from a `"use client"` file (it would ship Zod to the browser); `import type` is fine.
**Store:** `store/ui.ts` is a module singleton — import it only from client components. Server Components read `content/projects.ts` directly.

**Env vars:** add each new variable to `.env.example` (name only) and to `serverEnvSchema` in `lib/env.schema.ts` as optional; add it to `requiredInProduction` in the phase that first uses it. Never read `process.env` directly in app code.

**CSP:** when a feature needs a new source (fonts, analytics, the guide's streaming), add it to `reportOnlyCsp` in `lib/security-headers.ts` in the same commit. The e2e suite fails on console errors.
**One store drives everything.** Ring, HUD panel, list view, and AI guide all read/write `activeProjectId` + `filters`. An AI tool call dispatches the same store action a click does.

## Commands
```
pnpm dev          # local dev
pnpm build        # production build (must pass before any PR)
pnpm typecheck    # next typegen && tsc --noEmit
pnpm lint         # eslint .
pnpm format       # prettier --write . (format:check in CI)
pnpm test         # vitest run (test:watch for watch mode)
pnpm size         # gzipped first-load and lazy JS, from the last `pnpm build`
pnpm e2e          # playwright smoke; builds first locally (first time: pnpm exec playwright install chromium). PORT=3100 pnpm e2e if 3000 is taken
pnpm eval         # AI guide evals — placeholder until Phase 5
```
`pnpm install` also installs the lefthook pre-commit hook (prettier + eslint on staged files, typecheck when TS changes).

## Conventions
- TypeScript strict; no `any` without a comment explaining why.
- Server Components by default; `"use client"` only where needed (scene, chat, interactive HUD).
- Animation in `useFrame` on refs — never drive per-frame motion through React state.
- Colors, spacing, motion durations come from design tokens (`docs/DESIGN.md`), not ad-hoc values.
- Small commits, Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).
- New dependency = one line in the PR saying why, and an entry in `docs/DECISIONS.md` if it's architectural.

## Definition of done (every task)
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` pass — show the output.
- UI change: checked in the browser at desktop and 375px width; keyboard path works.
- Acceptance criteria for the current phase in `docs/PLAN.md` met and ticked.
- Docs updated if behavior or architecture changed.

## Ask before
Adding a paid service, changing the stack, deleting a feature, changing the visual direction, touching `SECURITY.md` rules, or exposing any private repo content.

## Glossary
- **Ring** — the 3D carousel of project panels.
- **HUD** — the 2D overlay (brackets, readouts, detail panel, chat).
- **Guide** — the AI assistant; its tools drive the ring.
- **List view** — the plain, SSR, no-3D view of all projects.
- **v1 / v2** — v1 = project shown with best existing demo; v2 = project fully polished (see docs/CONTENT.md).
