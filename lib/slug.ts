/** URL-safe slug from the Latin letters and digits of a name ("Rose Oil" -> "rose-oil"). */
export function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Slug for a new item. Names written only in Arabic (or another non-Latin script) have no
 * Latin letters to build a slug from, so they get a short random one instead ("product-3f9a1c2b").
 */
export function slugOrFallback(name: string, prefix: string) {
  const slug = slugify(name);
  // A slug of digits only ("سيروم 2" -> "2") could clash with other items, so it gets one too.
  return /[a-z]/.test(slug) ? slug : `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
