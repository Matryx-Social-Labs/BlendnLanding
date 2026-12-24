
import React, { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import GetTheApp from "@/components/GetTheApp";
import { downloadLinks, NEW_TAB } from "@/lib/downloads";

/** The one download pill on wide screens: a store once there is one, else the beta. */
const [best] = downloadLinks();

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // Off the home page (the policy pages), section links lead back to it.
  const onHome = useLocation().pathname === "/";
  const sectionHref = (id: string) => (onHome ? `#${id}` : `/#${id}`);
  // Only the home page has sections to highlight.
  const [activeSection, setActiveSection] = useState<
    "home" | "features" | "how" | "contact" | null
  >(onHome ? "home" : null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
    // Prevent background scrolling when menu is open
    document.body.style.overflow = !isMenuOpen ? 'hidden' : '';
  };

  // Ensure body scroll is restored on unmount and close on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        document.body.style.overflow = '';
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, []);

  const bar = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  // The open menu covers the page, so what is behind it is out of reach of Tab and of a screen reader.
  useEffect(() => {
    if (!isMenuOpen) return;
    const opener = menuButton.current;
    const panel = menu.current;
    const behind = [bar.current, ...document.querySelectorAll(".skip-to-content, #main, #footer")];
    behind.forEach((el) => el?.setAttribute("inert", ""));
    closeButton.current?.focus();
    // A link to a section of this page takes the focus there; any other way out gives it back to the menu button.
    let section: HTMLElement | null = null;
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element).closest('a[href^="#"]')?.getAttribute("href");
      section = href ? document.getElementById(href.slice(1)) : null;
    };
    panel?.addEventListener("click", onClick);
    // From md up the menu is not drawn: a phone turned sideways would keep a page nothing can reach.
    const wide = window.matchMedia("(min-width: 768px)");
    const close = () => setIsMenuOpen(false);
    wide.addEventListener("change", close);
    return () => {
      wide.removeEventListener("change", close);
      panel?.removeEventListener("click", onClick);
      document.body.style.overflow = '';
      behind.forEach((el) => el?.removeAttribute("inert"));
      section?.setAttribute("tabindex", "-1");
      section?.classList.add("focus:outline-none");
      (section ?? opener)?.focus({ preventScroll: true });
    };
  }, [isMenuOpen]);

  // Determine active section for highlighting nav links
  useEffect(() => {
    if (!onHome) return;
    const getPageOffset = (el: HTMLElement | null) => {
      if (!el) return Infinity;
      const rect = el.getBoundingClientRect();
      return rect.top + window.scrollY;
    };

    // In page order: the last section you have scrolled into is the active one.
    // Past the features, nothing in the header is where you are, until the footer.
    const SECTIONS: [string, "how" | "features" | "contact" | null][] = [
      ["how-it-works", "how"],
      ["features", "features"],
      ["safety", null],
      ["footer", "contact"],
    ];

    const computeActive = () => {
      const y = window.scrollY + 120; // offset to account for header

      // If we're at or near the very bottom, mark contact
      const nearBottom =
        window.scrollY + window.innerHeight >=
        (document.documentElement?.scrollHeight || document.body.scrollHeight) - 10;
      if (nearBottom) {
        setActiveSection("contact");
        return;
      }

      let active: "home" | (typeof SECTIONS)[number][1] = "home";
      for (const [id, key] of SECTIONS) {
        if (y >= getPageOffset(document.getElementById(id)) - 100) active = key;
      }
      setActiveSection(active);
    };

    computeActive();
    window.addEventListener("scroll", computeActive, { passive: true });
    window.addEventListener("resize", computeActive);
    return () => {
      window.removeEventListener("scroll", computeActive);
      window.removeEventListener("resize", computeActive);
    };
  }, [onHome]);

  const scrollToTop = () => {
    // Smooth or a jump: html's scroll-behavior decides (src/index.css), so reduced motion is kept.
    window.scrollTo({ top: 0 });
    
    // Close mobile menu if open
    if (isMenuOpen) {
      setIsMenuOpen(false);
      document.body.style.overflow = '';
    }
  };

  return (
    <>
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300 overflow-visible min-h-[20px]",
        // The home hero sits behind a transparent bar; once the page scrolls, and always on plain pages,
        // text passes under it, so the bar gets a surface.
        onHome && !isScrolled ? "bg-transparent border-transparent" : "bg-background/90 backdrop-blur border-b border-gray-100"
      )}
    >
      <div ref={bar} className="max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 lg:px-8 min-h-[20px] relative">
        {/* Left: Logo */}
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 py-3 fadeIn stagger-1"
            aria-label="Blend’n home"
            onClick={(e) => {
              if (!onHome) return;
              e.preventDefault();
              scrollToTop();
            }}
          >
            {/* The mark alone on mobile, the full lockup from md up */}
            <img
              src="/brand/blendn-mark.svg"
              alt="Blend’n"
              className="h-9 w-auto md:hidden"
              width={31}
              height={36}
              loading="eager"
            />
            <img
              src="/brand/blendn-lockup.svg"
              alt="Blend’n"
              className="hidden md:block h-8 lg:h-9 w-auto"
              width={127}
              height={36}
              loading="eager"
            />
          </Link>
        </div>

        {/* Center: Desktop Navigation (absolute centered on desktop) */}
        <nav className="hidden md:flex items-center gap-2 absolute left-1/2 -translate-x-1/2" aria-label="Primary">
          <a
            href="/"
            className={cn(
              "inline-flex items-center px-3 py-1.5 rounded-full text-sm transition-all backdrop-blur shadow-sm fadeIn stagger-2",
              activeSection === "home"
                ? "bg-gray-900 text-white shadow-md"
                : "bg-white/70 text-gray-800 hover:bg-white"
            )}
            aria-current={activeSection === "home" ? "page" : undefined}
            onClick={(e) => {
              if (!onHome) return;
              e.preventDefault();
              scrollToTop();
            }}
          >
            Home
          </a>
          <a
            href={sectionHref("how-it-works")}
            className={cn(
              "inline-flex items-center px-3 py-1.5 rounded-full text-sm transition-all backdrop-blur shadow-sm fadeIn stagger-3 whitespace-nowrap",
              activeSection === "how"
                ? "bg-gray-900 text-white shadow-md"
                : "bg-white/70 text-gray-800 hover:bg-white"
            )}
            aria-current={activeSection === "how" ? "true" : undefined}
          >
            How it works
          </a>
          <a
            href={sectionHref("features")}
            className={cn(
              "inline-flex items-center px-3 py-1.5 rounded-full text-sm transition-all backdrop-blur shadow-sm fadeIn stagger-4",
              activeSection === "features"
                ? "bg-gray-900 text-white shadow-md"
                : "bg-white/70 text-gray-800 hover:bg-white"
            )}
            aria-current={activeSection === "features" ? "true" : undefined}
          >
            Features
          </a>
          <a
            href={sectionHref("footer")}
            className={cn(
              "inline-flex items-center px-3 py-1.5 rounded-full text-sm transition-all backdrop-blur shadow-sm",
              activeSection === "contact"
                ? "bg-gray-900 text-white shadow-md"
                : "bg-white/70 text-gray-800 hover:bg-white"
            )}
            aria-current={activeSection === "contact" ? "true" : undefined}
            onClick={() => onHome && setActiveSection("contact")}
          >
            Contact
          </a>
        </nav>

        {/* Right: CTA (desktop) + Mobile menu button */}
        <div className="flex items-center gap-2">
          {best && (
            <Button asChild size="sm" className="hidden md:inline-flex rounded-full h-9 px-4 fadeIn stagger-3">
              <a href={best.url ?? undefined} {...NEW_TAB}>
                {best.label}
              </a>
            </Button>
          )}
          {/* Mobile menu button - top right on mobile */}
          <button
            ref={menuButton}
            className="md:hidden text-gray-700 p-3 rounded-full hover:bg-gray-100 active:bg-gray-200 transition"
            onClick={toggleMenu}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>
    </header>

      {/* Mobile Navigation - simplified overlay. Outside the header: its blur would make it the menu's containing block. */}
      <div
        ref={menu}
        className={cn(
          "fixed inset-0 z-50 md:hidden bg-white px-6 transition-opacity duration-300 flex flex-col items-center justify-start pt-20 pb-8 overflow-y-auto text-gray-900",
          isMenuOpen ? "opacity-100 visible pointer-events-auto" : "opacity-0 invisible pointer-events-none"
        )}
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!isMenuOpen}
      >
        <button
          ref={closeButton}
          className="absolute right-4 top-4 p-2 rounded-full text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition"
          aria-label="Close menu"
          onClick={() => {
            setIsMenuOpen(false);
            document.body.style.overflow = '';
          }}
        >
          <X size={22} />
        </button>
        <nav className="w-full max-w-sm flex flex-col items-center gap-3">
          <a
            href="/"
            className={cn(
              "w-full text-center text-xl font-medium py-4 px-4 rounded-xl",
              activeSection === "home" ? "bg-gray-900 text-white" : "bg-gray-50 hover:bg-gray-100 text-gray-900"
            )}
            aria-current={activeSection === "home" ? "page" : undefined}
            onClick={(e) => {
              if (!onHome) return;
              e.preventDefault();
              scrollToTop();
              setIsMenuOpen(false);
              document.body.style.overflow = '';
            }}
          >
            Home
          </a>
          <a
            href={sectionHref("how-it-works")}
            className={cn(
              "w-full text-center text-xl font-medium py-4 px-4 rounded-xl whitespace-nowrap",
              activeSection === "how" ? "bg-gray-900 text-white" : "bg-gray-50 hover:bg-gray-100 text-gray-900"
            )}
            aria-current={activeSection === "how" ? "true" : undefined}
            onClick={() => {
              setIsMenuOpen(false);
              document.body.style.overflow = '';
            }}
          >
            How it works
          </a>
          <a
            href={sectionHref("features")}
            className={cn(
              "w-full text-center text-xl font-medium py-4 px-4 rounded-xl",
              activeSection === "features" ? "bg-gray-900 text-white" : "bg-gray-50 hover:bg-gray-100 text-gray-900"
            )}
            aria-current={activeSection === "features" ? "true" : undefined}
            onClick={() => {
              setIsMenuOpen(false);
              document.body.style.overflow = '';
            }}
          >
            Features
          </a>
          <a
            href={sectionHref("footer")}
            className={cn(
              "w-full text-center text-xl font-medium py-4 px-4 rounded-xl",
              activeSection === "contact" ? "bg-gray-900 text-white" : "bg-gray-50 hover:bg-gray-100 text-gray-900"
            )}
            aria-current={activeSection === "contact" ? "true" : undefined}
            onClick={() => {
              setIsMenuOpen(false);
              document.body.style.overflow = '';
              setActiveSection("contact");
            }}
          >
            Contact
          </a>
          <GetTheApp
            primaryClassName="mt-4 button-primary inline-flex justify-center items-center rounded-full"
            secondaryClassName="button-secondary inline-flex justify-center items-center rounded-full"
            noteClassName="text-sm text-gray-600"
            onClick={() => {
              setIsMenuOpen(false);
              document.body.style.overflow = '';
            }}
          />
        </nav>
      </div>
    </>
  );
};

export default Navbar;
