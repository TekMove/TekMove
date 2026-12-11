/**
 * URL slug of a university page on the website (/destinations/<slug>).
 * Same rule as `slugify` in frontend/src/lib/destinations.ts: two names with the same slug
 * would share one page, so the API refuses them.
 */
export function slugify(name: string) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
