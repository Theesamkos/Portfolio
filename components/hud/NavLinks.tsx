"use client";

import { useEffect, useRef, useState } from "react";

type NavLink = { readonly label: string; readonly href: string };

/**
 * A thin band across the viewport, a little below the middle. The section crossing it
 * is "where the visitor is". A negative root margin shrinks the observer's box from
 * the whole viewport to that band, so the browser reports exactly the crossings we
 * want. Below the middle, so that at the top of the page — where the projects start
 * under the hero — "Projects" is already current on a laptop-height window.
 */
const READING_LINE = "-55% 0px -44% 0px";
/** How much of a section must show to count as wholly in view (1 is fragile: borders, rounding). */
const WHOLLY = 0.9;

/**
 * The primary nav's links, with the section on screen marked as current.
 *
 * The links are plain anchors and work without JavaScript; this only adds the
 * underline. IntersectionObservers do the watching: the browser tells us when a
 * section enters or leaves, off the main thread — no scroll listener, and no layout
 * reads while scrolling. (The `wheel` / `touchmove` / `keydown` listeners below only
 * note that the visitor took over a jump; they read nothing and are passive.)
 *
 * Which section is current:
 * 1. The one the visitor just asked for (a link, or any `#anchor`), for as long as
 *    any of it is on screen. The page's last sections are short and share one
 *    screen, so position alone cannot tell "About" from "Contact" down there.
 * 2. Otherwise the last of: the section on the reading line, and — once the page
 *    has been scrolled — any section wholly in view. That hands the underline on
 *    to the short sections near the end, which never reach the line.
 *
 * `aria-current="location"` carries the state, and the underline is styled from it,
 * so what a screen reader hears and what is drawn cannot drift apart.
 */
export function NavLinks({ links, className }: { links: readonly NavLink[]; className: string }) {
  const [current, setCurrent] = useState<string | null>(null);
  /** The anchor the visitor asked for last; it wins while its section is in view. */
  const asked = useRef<{ href: string; reached: boolean } | null>(null);

  useEffect(() => {
    // No observer (a very old browser, or the unit tests' DOM): links without underline.
    if (typeof IntersectionObserver === "undefined") return;
    const sections = links.flatMap(({ href }) => {
      const section = href.startsWith("#") ? document.getElementById(href.slice(1)) : null;
      return section ? [section] : [];
    });
    const top = document.querySelector("[data-hero]");
    const onLine = new Set<Element>();
    const inView = new Set<Element>();
    const wholly = new Set<Element>();

    const update = () => {
      const wanted = sections.find((section) => `#${section.id}` === asked.current?.href);
      if (wanted && asked.current) {
        // Still scrolling toward it, or looking at it: it stays current. Once it has
        // been reached and then left, position decides again.
        if (inView.has(wanted)) asked.current.reached = true;
        if (inView.has(wanted) || !asked.current.reached) return setCurrent(asked.current.href);
      }
      asked.current = null;
      const scrolled = !(top && wholly.has(top));
      const here = sections.findLast(
        (section) => onLine.has(section) || (scrolled && wholly.has(section)),
      );
      setCurrent(here ? `#${here.id}` : null);
    };

    const line = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) onLine.add(target);
          else onLine.delete(target);
        }
        update();
      },
      { rootMargin: READING_LINE },
    );
    const view = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting, intersectionRatio } of entries) {
          if (isIntersecting) inView.add(target);
          else inView.delete(target);
          if (intersectionRatio >= WHOLLY) wholly.add(target);
          else wholly.delete(target);
        }
        update();
      },
      { threshold: [0, WHOLLY] },
    );
    for (const section of sections) {
      line.observe(section);
      view.observe(section);
    }
    if (top) view.observe(top);

    // "View projects", the skip link, a URL that arrives with an anchor: any jump to
    // a section counts as asking. (`hashchange` does not fire for the URL the page
    // loaded with, so that one is read here.)
    const ask = () => {
      const href = window.location.hash;
      if (sections.some((section) => `#${section.id}` === href)) {
        asked.current = { href, reached: false };
      }
      update();
    };
    if (window.location.hash) ask();
    window.addEventListener("hashchange", ask);
    // Scrolling by hand before the jump arrives takes the question back; otherwise a
    // link whose section never came into view would stay underlined for good.
    const takeBack = () => {
      if (!asked.current || asked.current.reached) return;
      asked.current = null;
      update();
    };
    window.addEventListener("wheel", takeBack, { passive: true });
    window.addEventListener("touchmove", takeBack, { passive: true });
    window.addEventListener("keydown", takeBack);

    return () => {
      line.disconnect();
      view.disconnect();
      window.removeEventListener("hashchange", ask);
      window.removeEventListener("wheel", takeBack);
      window.removeEventListener("touchmove", takeBack);
      window.removeEventListener("keydown", takeBack);
    };
  }, [links]);

  return (
    <ul role="list" className="flex items-center gap-8">
      {links.map(({ label, href }) => (
        <li key={label}>
          <a
            href={href}
            aria-current={current === href ? "location" : undefined}
            // A second click on the same link changes no hash, so say it here too.
            onClick={() => {
              if (!href.startsWith("#")) return;
              asked.current = { href, reached: false };
              setCurrent(href);
            }}
            // The underline is the link's `::after`, so it fades by itself and the link
            // keeps the one transition `pressable` gives it.
            className={`${className} after:bg-accent after:duration-hover aria-[current=location]:text-accent-ink relative after:absolute after:inset-x-1 after:bottom-1 after:h-0.5 after:rounded-full after:opacity-0 after:transition-opacity aria-[current=location]:after:opacity-100`}
          >
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}
