import { invalidate } from "@react-three/fiber";

/**
 * How many frames one request draws. A margin, not the mechanism: the parts of the
 * loop that run a frame behind each other (the ring turns, the panels and labels
 * follow; the camera moves, the labels are projected with it next frame) ask for
 * their own follow-up frame with `state.invalidate()`. R3F may also cut a pending
 * count back to one when it resizes, so nothing may rely on this number.
 */
const FRAMES = 2;

/**
 * Asks the canvas to draw again.
 *
 * Under `prefers-reduced-motion` the canvas renders on demand (Renderer.tsx): nothing
 * is drawn until something asks. Call this wherever input changes what the scene
 * should show *without* going through the store or React props — a drag, a hover, a
 * texture that finished loading. Store changes are covered once, in Renderer.
 *
 * With the loop running every frame (the default) this does nothing useful and costs
 * nothing, so callers never need to know which mode they are in.
 */
export function redraw() {
  invalidate(undefined, FRAMES);
}
