export function getSectionLink(value: string | undefined): string | undefined {
  if (typeof value !== "string") return;
  const containsControl = Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || (code >= 127 && code <= 159);
  });
  if (containsControl) return;
  const href = value.trim();
  if (!href || href === "#" || /[\s\\]/.test(href) || href.startsWith("//")) return;

  try {
    const url = new URL(href, "https://landify.invalid");
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
      if (!/^[^/?#]*:/.test(href) || /^https?:\/\//i.test(href)) return href;
    }
    if ((url.protocol === "mailto:" || url.protocol === "tel:") && url.pathname) return href;
  } catch {
    // Older sections can contain incomplete link addresses.
  }
  return undefined;
}
