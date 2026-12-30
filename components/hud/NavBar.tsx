import { Button } from "@/components/ui/Button";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { MenuIcon } from "@/components/ui/icons";
import { navLinks, site } from "@/lib/site";
import { NavLinks } from "./NavLinks";
import { NavMenu } from "./NavMenu";
import { ViewToggle } from "./ViewToggle";

const MENU_ID = "site-menu";

/** The menu only shows below 1024px, where the About section is hidden. */
const menuLinks = navLinks.filter(({ href }) => href !== "#about");

const linkClass =
  "text-ink hover:text-accent-ink pressable inline-flex min-h-11 items-center px-1 text-base font-medium";

/**
 * The sticky glass nav bar (docs/DESIGN.md). Desktop: name, anchor links, "List view"
 * and "Contact me". Under 1024px: name, "List view" and a menu button; the links and
 * "Contact me" move into the menu. Everything is a plain link, so it works without JS;
 * with it, the desktop links underline the section on screen (NavLinks).
 *
 * "List view" is a link to the project list until the ring has loaded, then a toggle
 * between the ring and the list (ViewToggle).
 */
export function NavBar() {
  const email = site.contact[0];

  return (
    // No max width: the pill spans the viewport inside the page gutter
    // (docs/design/reference-hero-light.png), while the content below stays at 6xl.
    <header className="sticky top-4 z-30 mt-4 w-full px-4 lg:px-8">
      <GlassPanel
        strong
        radius="pill"
        // From 1024px a three-column grid, so the links sit in the middle of the pill
        // and not in the middle of what the name and the buttons leave over.
        className="flex min-h-14 items-center gap-3 py-1.5 pr-1.5 pl-5 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:pl-6"
      >
        <a
          href="#top"
          className="text-ink inline-flex min-h-11 shrink-0 items-center text-lg font-bold whitespace-nowrap lg:justify-self-start"
        >
          {site.name}
        </a>

        <nav aria-label="Primary" className="hidden lg:block">
          <NavLinks links={navLinks} className={linkClass} />
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0 lg:justify-self-end">
          <ViewToggle />
          {/* The wrapper hides it: `hidden` on the Button would lose to its own `inline-flex`. */}
          <span className="hidden lg:contents">
            <Button href={email.href}>Contact me</Button>
          </span>
          <button
            type="button"
            popoverTarget={MENU_ID}
            aria-label="Menu"
            className="border-line bg-glass text-ink hover:border-accent/40 hover:bg-accent-soft pressable inline-flex size-11 cursor-pointer items-center justify-center rounded-full border lg:hidden"
          >
            <MenuIcon />
          </button>
        </div>
      </GlassPanel>

      <NavMenu id={MENU_ID}>
        <nav aria-label="Menu">
          <ul role="list" className="flex flex-col">
            {menuLinks.map(({ label, href }) => (
              <li key={label}>
                <a href={href} className={`${linkClass} w-full px-3`}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <Button href={email.href} className="mt-2 w-full">
            Contact me
          </Button>
        </nav>
      </NavMenu>
    </header>
  );
}
