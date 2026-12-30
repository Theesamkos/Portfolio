import { expect, test, type Page } from "@playwright/test";

/**
 * The 3D ring. Headless Chromium renders WebGL in software, so these tests prove the
 * ring mounts and that every way of driving it works — not that it is fast.
 */

const ring = (page: Page) => page.getByRole("group", { name: /3D ring of 8 projects/ });
const status = (page: Page) => page.getByRole("status");

/**
 * Opens the page and waits for the ring. Behavior tests pin the low effects tier:
 * they check keys, focus, drag and the panel, not rendering, and the full pipeline
 * drawn in software is slow enough on a CI runner to time a test out.
 */
async function openRing(page: Page, url = "/?tier=low") {
  await page.goto(url);
  // Software WebGL under parallel tests can take a few seconds to start.
  await expect(page.locator("canvas")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("html")).toHaveAttribute("data-view", "ring");
}

test("the ring mounts after first paint, without console errors, and hides the list", async ({
  page,
}) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));

  // The high tier on purpose: this is the one test that runs the full pipeline.
  await openRing(page, "/?tier=high");

  await expect(ring(page)).toHaveAccessibleName(/Software Factory is in front/);
  // The list is still in the DOM — hidden, not removed.
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(8);
  // Panel titles are real DOM text, not pixels in the canvas.
  await expect(page.locator(".ring-stage").getByText("Software Factory")).toBeAttached();
  expect(problems).toEqual([]);
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
]) {
  test(`the ring takes its reserved slot without shifting the page at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    // Sum every layout shift the browser reports, as Lighthouse does for CLS.
    await page.addInitScript(() => {
      const state = window as unknown as { layoutShift: number };
      state.layoutShift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
          if (!shift.hadRecentInput) state.layoutShift += shift.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/?tier=low");

    // The slot is in the server's HTML at full height, before any 3D code has run.
    const slot = page.locator("[data-ring-slot]");
    const reserved = (await slot.boundingBox())!;
    expect(reserved.height).toBeGreaterThan(300);

    await expect(page.locator("html")).toHaveAttribute("data-view", "ring", { timeout: 20_000 });
    await expect(page.locator("[data-project-list]")).toBeHidden();
    // Let the list's fade and the ring's intro finish, then compare.
    await page.waitForTimeout(1500);

    const filled = (await slot.boundingBox())!;
    expect(filled.y).toBe(reserved.y);
    expect(filled.height).toBe(reserved.height);
    const shift = await page.evaluate(
      () => (window as unknown as { layoutShift: number }).layoutShift,
    );
    expect(shift).toBeLessThan(0.1);
  });
}

test("the slot gives its space back when there is no ring to show", async ({ page }) => {
  // ?view=list: taken back while hydrating, so the list sits right under the hero.
  await page.goto("/?view=list");
  await expect(page.locator("[data-ring-slot]")).toHaveCSS("height", "0px");

  // "List view" after the ring has loaded: the same.
  await openRing(page);
  await expect(page.locator("[data-ring-slot]")).not.toHaveCSS("height", "0px");
  await page.getByRole("button", { name: "List view" }).click();
  await expect(page.locator("[data-ring-slot]")).toHaveCSS("height", "0px");
  await page.getByRole("button", { name: "Ring view" }).click();
  await expect(page.locator("[data-ring-slot]")).not.toHaveCSS("height", "0px");
});

test("a software renderer starts on the low tier; ?tier= still wins", async ({ page }) => {
  // Headless Chromium has no GPU here: it draws WebGL with SwiftShader, on the CPU.
  const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  });
  test.skip(!/swiftshader|llvmpipe|software/i.test(renderer), `GPU renderer: ${renderer}`);

  await openRing(page, "/");
  await expect(page.locator("[data-tier]")).toHaveAttribute("data-tier", "low");

  await openRing(page, "/?tier=medium");
  await expect(page.locator("[data-tier]")).toHaveAttribute("data-tier", "medium");
});

test("arrow keys turn the ring and announce the project; Enter opens it", async ({ page }) => {
  await openRing(page);
  await ring(page).focus();

  await page.keyboard.press("ArrowRight");
  await expect(status(page)).toHaveText("Math Tiles, project 2 of 8");
  await expect(ring(page)).toHaveAccessibleName(/Math Tiles is in front/);
  // Turning the ring does not open the panel.
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(status(page)).toHaveText("Acme Invoice Agent, project 8 of 8");

  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("Acme Invoice Agent");
});

test("the ring follows the detail panel's Previous and Next", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openRing(page);
  await ring(page).focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("Software Factory");
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("Math Tiles");
  await expect(ring(page)).toHaveAccessibleName(/Math Tiles is in front/);

  // And the other way: turning the ring while the panel is open moves the panel.
  await page.getByRole("button", { name: "Next project" }).click();
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("ChatBridge");
});

test("the buttons under the ring step through the projects", async ({ page }) => {
  await openRing(page);

  await expect(page.getByText("Drag or use ← → to explore")).toBeVisible();
  await page.getByRole("button", { name: "Next project" }).click();
  await expect(status(page)).toHaveText("Math Tiles, project 2 of 8");
  await page.getByRole("button", { name: "Previous project" }).click();
  await expect(status(page)).toHaveText("Software Factory, project 1 of 8");
});

test("dragging the ring turns it to another project", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openRing(page);

  const box = (await ring(page).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.1);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.1, { steps: 8 });
  await page.mouse.up();

  // Dragging left brings later projects to the front.
  await expect(status(page)).toHaveText(/project [2-4] of 8/);
});

test("List view switches to the list and back", async ({ page }) => {
  await openRing(page);
  const banner = page.getByRole("banner");

  await banner.getByRole("button", { name: "List view" }).click();
  await expect(page.getByRole("article")).toHaveCount(8);
  await expect(page.locator("canvas")).toBeHidden();

  await banner.getByRole("button", { name: "Ring view" }).click();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});

test("?view=list never loads the ring", async ({ page }) => {
  await page.goto("/?view=list");
  await expect(page.getByRole("article")).toHaveCount(8);
  await page.waitForTimeout(2500);
  await expect(page.locator("canvas")).toHaveCount(0);
  // Nothing was attempted, so there is nothing to explain.
  await expect(page.locator("[data-ring-note]")).toHaveCount(0);
});

test("at 375px the ring is a carousel: it mounts, steps, and does not scroll sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openRing(page);

  await page.getByRole("button", { name: "Next project" }).click();
  await expect(status(page)).toHaveText("Math Tiles, project 2 of 8");

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});

test("at 375px the three panels in view, and their text, fit inside the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openRing(page);

  // Each label is laid exactly over its pane, so the label's box is the pane's box.
  const shown = async () =>
    page.locator("[data-ring-labels] > div").evaluateAll((labels) =>
      labels
        .filter((label) => Number(getComputedStyle(label).opacity) > 0.9)
        .map((label) => {
          const box = label.getBoundingClientRect();
          return { left: Math.round(box.left), right: Math.round(box.right) };
        }),
    );
  await expect.poll(async () => (await shown()).length).toBe(3);
  for (const box of await shown()) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(375);
  }
});

test("with reduced motion the ring still works", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openRing(page);
  await ring(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(status(page)).toHaveText("Math Tiles, project 2 of 8");
});

/** Routes every script that is not in the first-load HTML — that is, the lazy 3D chunk. */
async function onLazyScripts(
  page: Page,
  handle: (route: import("@playwright/test").Route) => Promise<void>,
) {
  const html = await (await page.request.get("/")).text();
  const firstLoad = new Set([...html.matchAll(/src="([^"]+\.js[^"]*)"/g)].map((match) => match[1]));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    const url = new URL(route.request().url());
    if (firstLoad.has(url.pathname + url.search) || firstLoad.has(url.pathname)) {
      await route.continue();
    } else {
      await handle(route);
    }
  });
}

test("if the 3D chunk fails to load, the list is still the page", async ({ page }) => {
  await onLazyScripts(page, (route) => route.abort());
  await page.goto("/");

  // A note takes the scene's place; the loading line is gone.
  await expect(page.getByText("3D view isn't available here")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-ring-note="loading"]')).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Samuel Orth" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(8);
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("without WebGL the list is the page, with a note saying so", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args) {
      if (String(args[0]).startsWith("webgl")) return null;
      return Reflect.apply(getContext, this, args) as RenderingContext | null;
    } as typeof getContext;
  });
  await page.goto("/");

  await expect(page.getByRole("status").filter({ hasText: "3D view isn't available" })).toBeVisible(
    { timeout: 10_000 },
  );
  await expect(page.getByRole("article")).toHaveCount(8);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-view", "ring");
});

test("while the scene loads a line says so, without moving the list", async ({ page }) => {
  await onLazyScripts(page, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.continue();
  });
  await page.goto("/?tier=low");

  const loading = page.locator('[data-ring-note="loading"]');
  await expect(loading).toBeVisible();
  const heading = page.getByRole("heading", { level: 2, name: "Featured projects" });
  const before = (await heading.boundingBox())!.y;
  // The line sits out of the flow: the list is where it would be without it.
  expect(await loading.evaluate((node) => getComputedStyle(node).position)).toBe("absolute");
  expect((await heading.boundingBox())!.y).toBe(before);

  await expect(page.locator("html")).toHaveAttribute("data-view", "ring", { timeout: 20_000 });
  await expect(loading).toHaveCount(0);
});

test("a visitor already reading the list keeps it when the ring arrives late", async ({ page }) => {
  await onLazyScripts(page, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue();
  });
  await page.goto("/");

  const details = page.getByRole("button", { name: "Details: Sentinel Six" });
  await details.scrollIntoViewIfNeeded();
  await details.focus();
  const before = await page.evaluate(() => window.scrollY);

  // The ring becomes available: the nav offers it, and nothing else moves.
  await expect(page.getByRole("banner").getByRole("button", { name: "Ring view" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole("article")).toHaveCount(8);
  await expect(details).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  // The slot above the list is still reserved; it offers the ring instead of sitting empty.
  await expect(page.getByRole("button", { name: "Show the 3D ring" })).toBeAttached();

  await page.getByRole("banner").getByRole("button", { name: "Ring view" }).click();
  await expect(page.locator("canvas")).toBeVisible();
});

test("closing the panel in ring view returns focus to the ring", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openRing(page);
  await ring(page).focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Close project details" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(ring(page)).toBeFocused();
});

test("the hero stays clear of the open panel in ring view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openRing(page);
  await ring(page).focus();
  await page.keyboard.press("Enter");

  const panel = (await page.getByRole("dialog").boundingBox())!;
  const github = (await page
    .getByRole("navigation", { name: "Contact" })
    .getByRole("link", { name: "GitHub" })
    .boundingBox())!;
  expect(github.x + github.width).toBeLessThanOrEqual(panel.x);
});

test("the controls under the ring are in the first screen", async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 375, height: 812 },
  ]) {
    await page.setViewportSize(viewport);
    await openRing(page);
    await expect(page.getByRole("button", { name: "Next project" })).toBeInViewport({ ratio: 1 });
  }
});

test("a lost WebGL context falls back to the list", async ({ page }) => {
  await openRing(page);
  await page.evaluate(() => {
    const canvas = document.querySelector("canvas")!;
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await expect(page.getByRole("article")).toHaveCount(8);
});

test("Tab leaves the open panel for the ring, and Shift+Tab comes back", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openRing(page);
  await ring(page).focus();
  await page.keyboard.press("Enter");

  // Beside the ring the panel is not modal: the ring stays usable, so Tab must reach it.
  const dialog = page.getByRole("dialog");
  const last = dialog.getByRole("button", { name: "Next", exact: true });
  await last.focus();

  await page.keyboard.press("Tab");
  await expect(ring(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Previous project" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Next project" })).toBeFocused();

  await ring(page).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await expect(dialog).toBeVisible();
});

test("the no-WebGL note is a live region before it has anything to say", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args) {
      if (String(args[0]).startsWith("webgl")) return null;
      return Reflect.apply(getContext, this, args) as RenderingContext | null;
    } as typeof getContext;

    // What the note said at the moment it entered the page.
    const state = window as unknown as { noteAtMount: string | null };
    state.noteAtMount = null;
    new MutationObserver(() => {
      if (state.noteAtMount !== null) return;
      const note = document.querySelector('[role="status"][data-ring-note="unavailable"]');
      if (note) state.noteAtMount = note.textContent;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");

  await expect(page.getByRole("status").filter({ hasText: "3D view isn't available" })).toBeVisible(
    { timeout: 10_000 },
  );
  // Empty when it mounted, so the text counts as a change and is read out.
  expect(
    await page.evaluate(() => (window as unknown as { noteAtMount: string }).noteAtMount),
  ).toBe("");
});

test("under reduced motion the canvas draws on demand and still follows input", async ({
  page,
}) => {
  // Count every animation frame the page asks for: a loop that runs shows up here.
  await page.addInitScript(() => {
    const state = window as unknown as { frames: number };
    state.frames = 0;
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      state.frames += 1;
      return request(callback);
    };
  });
  const frames = () => page.evaluate(() => (window as unknown as { frames: number }).frames);
  const framesInOneSecond = async () => {
    const before = await frames();
    await page.waitForTimeout(1000);
    return (await frames()) - before;
  };
  /** Where a panel's text sits on screen; the render loop puts it there. */
  const labelLeft = (index: number) =>
    page
      .locator("[data-ring-labels] > div")
      .nth(index)
      .evaluate((label) => Math.round(label.getBoundingClientRect().left));

  await page.setViewportSize({ width: 1280, height: 800 });
  await openRing(page);
  const canvas = page.locator("[data-frameloop]");

  // Motion allowed: the loop runs every frame. (Software WebGL on a busy test machine
  // manages far fewer than 60 a second, so the bar is only "clearly running".)
  await expect(canvas).toHaveAttribute("data-frameloop", "always");
  expect(await framesInOneSecond()).toBeGreaterThan(6);

  // The setting can change under an open page.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(canvas).toHaveAttribute("data-frameloop", "demand");
  await page.waitForTimeout(500);
  expect(await framesInOneSecond()).toBeLessThan(3);
  const front = await labelLeft(0);

  // A key press draws: the next project's text lands where the front one's was.
  await ring(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(status(page)).toHaveText("Math Tiles, project 2 of 8");
  await expect.poll(() => labelLeft(1)).toBe(front);
  await page.waitForTimeout(500);
  expect(await framesInOneSecond()).toBeLessThan(3);

  // So does a drag — while the pointer is still down, and again when it lets go.
  const box = (await ring(page).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.1);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.1, { steps: 8 });
  await expect.poll(() => labelLeft(1)).toBeLessThan(front - 20);
  await page.mouse.up();
  await expect(status(page)).toHaveText(/project [3-5] of 8/);
  const settled = await status(page).textContent();
  const index = Number(/project (\d)/.exec(settled ?? "")?.[1]) - 1;
  await expect.poll(() => labelLeft(index)).toBe(front);
});

test("under reduced motion a resize leaves each label on its pane", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openRing(page);
  const frontLabel = () =>
    page
      .locator("[data-ring-labels] > div")
      .first()
      .evaluate((label) => label.style.transform);

  // A narrower stage moves the camera back. Nothing else asks for a frame here, so
  // the loop has to carry itself until the labels are placed with the new camera.
  await page.setViewportSize({ width: 340, height: 700 });
  await page.waitForTimeout(600);
  const afterResize = await frontLabel();

  // Turning away and back redraws everything; the label must already have been there.
  await ring(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(status(page)).toHaveText("Math Tiles, project 2 of 8");
  await page.keyboard.press("ArrowLeft");
  await expect(status(page)).toHaveText("Software Factory, project 1 of 8");
  await page.waitForTimeout(300);
  expect(await frontLabel()).toBe(afterResize);
});
