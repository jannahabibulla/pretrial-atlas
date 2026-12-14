import { connection } from "next/server";
import { aiAvailable } from "@/lib/claude";

// Tells the browser whether AI features can run, so it can show a "turned off" note instead of an error.
export async function GET() {
  await connection();
  return Response.json({ enabled: aiAvailable() });
}
