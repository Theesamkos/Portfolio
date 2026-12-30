import Image from "next/image";
import { POSTER, posterSegments, posterTick } from "@/lib/poster-art";
import type { Project } from "@/lib/schema";

/**
 * Placeholder poster: a segmented ring with this project's position lit, and the
 * project's icon in the middle of it — the same icon its pane carries on the 3D ring,
 * so a project looks like itself in both views.
 *
 * The ring is inline SVG drawn on the server: no image request. The icon is a small
 * lazy image (an `<img>`, not inlined: the eight icon files reuse the same gradient
 * ids, which would collide on one page). Neither can be the Largest Contentful Paint
 * element — the hero text is; e2e/home.spec.ts holds that. Accent on accent-soft
 * (docs/DESIGN.md "Project art"); colors come from the tokens.
 */
function PosterPlaceholder({ icon, order, total }: { icon: string; order: number; total: number }) {
  return (
    <div
      data-poster="placeholder"
      className="border-line bg-accent-soft relative aspect-[16/7] w-full border-b"
    >
      <svg
        viewBox={`0 0 ${POSTER.width} ${POSTER.height}`}
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        aria-hidden="true"
        // Out of the flow: in the flow, the SVG's own 16:10 shape would stretch the
        // 16:7 box around it (a flex item is at least as tall as its content).
        className="absolute inset-0 size-full"
      >
        <circle
          cx={POSTER.center.x}
          cy={POSTER.center.y}
          r={POSTER.innerRadius}
          stroke="var(--glow)"
          strokeOpacity={0.8}
          strokeWidth={2}
        />
        {posterSegments(order, total).map(({ d, lit }, index) => (
          <path
            key={index}
            d={d}
            stroke={lit ? "var(--accent)" : "var(--glow)"}
            strokeOpacity={lit ? 1 : 0.9}
            strokeLinecap="round"
            strokeWidth={lit ? 14 : 6}
          />
        ))}
        <path d={posterTick(order, total)} stroke="var(--accent)" strokeWidth={3} />
      </svg>
      {/* Decorative (`alt=""`): the card's heading names the project.
          `unoptimized`: an SVG is already as small as it gets, and Next's image
          optimizer does not process SVG. The inner circle is two thirds of the
          poster's height; 46% keeps the icon's corners inside it. */}
      <Image
        src={icon}
        alt=""
        width={480}
        height={480}
        unoptimized
        loading="lazy"
        className="absolute top-1/2 left-1/2 h-[46%] w-auto -translate-1/2"
      />
    </div>
  );
}

/**
 * The card's poster. Until Phase 7, `assets.poster` is a generated `poster.svg`
 * and the inline placeholder is drawn instead. A real poster (`poster.webp`) is a
 * lazy-loaded image with no priority: posters must not compete with the hero text
 * for first paint.
 */
export function Poster({ project, total }: { project: Project; total: number }) {
  if (project.assets.poster.endsWith("/poster.svg")) {
    return <PosterPlaceholder icon={project.assets.icon} order={project.order} total={total} />;
  }

  return (
    <Image
      src={project.assets.poster}
      alt=""
      width={1600}
      height={1000}
      loading="lazy"
      sizes="(min-width: 768px) 50vw, 100vw"
      className="border-line aspect-[16/7] w-full border-b object-cover"
    />
  );
}
