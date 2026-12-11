/**
 * Which menu link is the current page: an exact match, else the longest
 * section (never Home) the path sits inside, so era pages count as Work.
 */
export function currentNavHref(pathname, hrefs) {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  if (hrefs.includes(path)) return path;
  const sections = hrefs.filter((href) => href !== '/' && path.startsWith(href));
  if (sections.length === 0) return null;
  return sections.reduce((a, b) => (b.length > a.length ? b : a));
}
