"use client";

import { createPortal, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HalfFloatType, Scene, WebGLCubeRenderTarget, type CubeCamera } from "three";

/** Side of each cube face, in pixels. Reflections on the glass are soft; this is plenty. */
const RESOLUTION = 256;

/**
 * An environment map made from its children: they are drawn once, from the origin,
 * into a cube texture that the scene's materials then reflect.
 *
 * This is the one mode of drei's `<Environment>` the ring uses (light panels as
 * children, rendered a single time). drei's component also loads HDR and EXR files,
 * and importing it brings those loaders along — about 24 KB gzipped of code that never
 * runs here. Same steps as drei's, without them.
 */
export function StudioEnvironment({ children }: { children: ReactNode }) {
  // The getter, not the values: the effect below changes the renderer and the scene,
  // and React's rules forbid changing something a hook handed to render.
  const get = useThree((state) => state.get);
  const camera = useRef<CubeCamera>(null);
  // A scene of its own: the light panels must not be drawn in the real one.
  const [studio] = useState(() => new Scene());
  const target = useMemo(() => {
    const cube = new WebGLCubeRenderTarget(RESOLUTION);
    cube.texture.type = HalfFloatType;
    return cube;
  }, []);
  useEffect(() => () => target.dispose(), [target]);

  useLayoutEffect(() => {
    const { gl, scene } = get();
    const autoClear = gl.autoClear;
    gl.autoClear = true;
    camera.current?.update(gl, studio);
    gl.autoClear = autoClear;

    const previous = scene.environment;
    scene.environment = target.texture;
    return () => {
      scene.environment = previous;
    };
  }, [children, get, studio, target]);

  return createPortal(
    <>
      {children}
      <cubeCamera ref={camera} args={[0.1, 1000, target]} />
    </>,
    studio,
  );
}
