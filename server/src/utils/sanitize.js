// A small allowlist-based sanitizer for the limited HTML our custom editor
// produces. We do not pull in a full DOM/JSDOM dependency for this scope -
// instead we strip anything that isn't one of our known-safe tags, and drop
// all attributes except a harmless few. This is not meant to be a
// general-purpose HTML sanitizer; it's scoped tightly to what this editor
// can emit.

const ALLOWED_TAGS = new Set([
  "p", "br", "strong", "b", "em", "i", "u",
  "h1", "h2", "h3",
  "ul", "ol", "li",
  "div", "span",
]);

export function sanitizeDocumentHtml(html) {
  if (typeof html !== "string") return "";

  // Remove script/style blocks entirely (including content).
  let out = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "");

  // Strip any tag not in the allowlist, keeping inner text.
  out = out.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (match, tagName, attrs) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    const isClosing = match.startsWith("</");
    if (isClosing) return `</${tag}>`;
    return `<${tag}>`;
  });

  // Strip any lingering event-handler-style attributes or javascript: URLs
  // that might have survived in odd edge cases (defense in depth).
  out = out.replace(/on\w+\s*=\s*"[^"]*"/gi, "");
  out = out.replace(/javascript:/gi, "");

  return out;
}
