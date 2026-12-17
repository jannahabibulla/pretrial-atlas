/**
 * Public demo mode: on for the hosted site (Vercel sets VERCEL=1), or with DEMO_MODE=1.
 * The hosted site cannot save files, and it has no logins, so features that save data on
 * the server (uploading records, checking sources, approving figures) are turned off there.
 * Everything that only reads data keeps working.
 */
export const DEMO_MODE = process.env.DEMO_MODE === "1" || (process.env.VERCEL === "1" && process.env.DEMO_MODE !== "0");

export const DEMO_MESSAGE =
  "This is the online demo, so features that save data (uploading records, checking sources, approving figures) are turned off. Run Pretrial Atlas on your own computer to use them.";

/** Returns a 403 response in demo mode, or null when the request may go ahead. */
export function demoBlock(): Response | null {
  return DEMO_MODE ? Response.json({ error: DEMO_MESSAGE }, { status: 403 }) : null;
}
