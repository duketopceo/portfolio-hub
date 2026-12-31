"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MenuIcon, CloseIcon } from "./Icons";
import {
  headerNavItems as navItems,
  GITHUB_URL,
  isNavItemActive,
} from "@/data/site-nav";

export default function Header() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  if (pathname?.startsWith("/podcast")) return null;

  const isActive = (href: string) => isNavItemActive(pathname, href);

  return (
    <header className="site-header sticky top-0 z-50">
      <div className="site-header__main">
        <div className="cosmic-page">
          <div className="site-header__bar flex items-center justify-between">
            <Link
              href="/"
              className="site-header__brandwrap"
              aria-label="Luke Kimball home"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                fill="none"
                width="24"
                height="24"
                aria-hidden="true"
                className="site-header__mark"
              >
                <g stroke="currentColor" strokeWidth="3" strokeLinecap="square">
                  <path d="M6 14V6h8M34 6h8v8M42 34v8h-8M14 42H6v-8" />
                  <path d="M24 12v6M24 30v6M12 24h6M30 24h6" opacity="0.6" />
                </g>
                <circle
                  cx="24"
                  cy="24"
                  r="9"
                  stroke="currentColor"
                  strokeWidth="2"
                  opacity="0.5"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="3.5"
                  fill="var(--color-accent)"
                />
              </svg>
              <span className="site-header__brand">Luke Kimball</span>
            </Link>

            <nav
              className="site-header__nav hidden md:flex items-center"
              aria-label="Primary"
            >
              {navItems.map((item, i) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`site-header__link${
                      active ? " site-header__link--active" : ""
                    }`}
                  >
                    <span className="site-header__link-idx" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {item.label}
                  </Link>
                );
              })}

              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub profile"
                className="site-header__gh"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.385-1.335-1.755-1.335-1.755-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 21.795 24 17.295 24 12c0-6.63-5.37-12-12-12" />
                </svg>
              </a>
            </nav>

            <div className="flex items-center md:hidden">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="site-header__menubtn"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="site-mobile-nav"
              >
                {menuOpen ? <CloseIcon /> : <MenuIcon />}
              </button>
            </div>
          </div>

          {menuOpen && (
            <nav
              id="site-mobile-nav"
              className="site-header__mobilenav md:hidden animate-fade-in"
              aria-label="Mobile"
            >
              {navItems.map((item, i) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`site-header__mobilelink${
                      active ? " site-header__mobilelink--active" : ""
                    }`}
                  >
                    <span className="site-header__link-idx" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {item.label}
                  </Link>
                );
              })}
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="site-header__mobilelink"
                onClick={() => setMenuOpen(false)}
              >
                <span className="site-header__link-idx" aria-hidden="true">
                  ↗
                </span>
                GitHub
              </a>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
