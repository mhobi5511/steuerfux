const protectedRoots = ["dashboard", "rechnungen", "ausgaben", "fahrten-reisen", "wealth-first", "einnahmen", "bank-gebuehren", "abschreibungen", "export-jahresabschluss", "einstellungen", "zuschuesse"];

export function isProtectedPath(path: string) {
  return protectedRoots.some((root) => path === `/${root}` || path.startsWith(`/${root}/`));
}

/** Only internal application destinations may be used after login. */
export function safeReturnTo(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return "/dashboard";
  try {
    const url = new URL(value, "https://steuerfux.local");
    if (url.origin !== "https://steuerfux.local" || !isProtectedPath(url.pathname) || /%2f|%5c/i.test(url.pathname)) return "/dashboard";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return "/dashboard"; }
}
