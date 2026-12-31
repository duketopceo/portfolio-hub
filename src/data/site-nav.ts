/** Full site map — footer and sitemap. */
export const siteNavItems = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Work" },
  { href: "/resume", label: "Resume" },
  { href: "/about", label: "About" },
  { href: "/hire", label: "Hire" },
] as const;

/** Header rail — Work, About, Résumé, Contact; GitHub is an icon at the right. */
export const headerNavItems = [
  { href: "/projects", label: "Work" },
  { href: "/about", label: "About" },
  { href: "/resume", label: "Résumé" },
  { href: "/hire#contact", label: "Contact" },
] as const;

/** Match nested routes while ignoring the destination's fragment. */
export function isNavItemActive(
  pathname: string | null | undefined,
  href: string,
): boolean {
  if (!pathname) return false;
  const [rawPath] = href.split("#");
  const target = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;
  const current =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  if (target === "/") return current === "/";
  return current === target || current.startsWith(`${target}/`);
}

export const GITHUB_URL = "https://github.com/duketopceo";
export const SHOW_URL = "https://show.luke-the-duke.com";
