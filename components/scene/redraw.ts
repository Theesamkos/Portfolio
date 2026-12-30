import { invalidate } from "@react-three/fiber";

/**
 * How many frames one request draws. More than one because the render loop's parts
 * read each other a frame late: the ring turns, and the panels and their labels pick
 * the new angle up on the frame after; the camera moves, and labels are projected
 * with it once it has been rendered.
 */
const FRAMES = 3;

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
