export function getSectionLink(value: string | undefined): string | undefined {
  const href = typeof value === "string" ? value.trim() : "";
  if (!href || href === "#" || /\s/.test(href)) return;

  try {
    const url = new URL(href, "https://landify.invalid");
    if (url.protocol === "https:" || url.protocol === "http:") return href;
    if ((url.protocol === "mailto:" || url.protocol === "tel:") && url.pathname) return href;
  } catch {
    // Older sections can contain incomplete link addresses.
  }
  return undefined;
}
