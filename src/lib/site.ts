/**
 * Where the site is running. The GitHub Pages build is plain files with no server, so it sets
 * NEXT_PUBLIC_STATIC_SITE=1 and serves everything under NEXT_PUBLIC_BASE_PATH (/pretrial-atlas).
 */
export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** URL for one of the site's own files or API routes, with the base path added. */
export const sitePath = (p: string) => `${BASE_PATH}${p}`;
