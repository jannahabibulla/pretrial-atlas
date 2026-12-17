import { demoBlock } from "@/lib/demo";
import { getExtracted, writeJson } from "@/lib/data";

// POST /api/extracted  { id, status: "approved" | "rejected" }
// Approved figures join the verified charts and the assistant's data.
export async function POST(req: Request) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  const token = process.env.MONITOR_TOKEN;
  if (token && req.headers.get("authorization") !== `Bearer ${token}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id, status } = (await req.json()) as { id: string; status: "approved" | "rejected" };
  if (status !== "approved" && status !== "rejected") {
    return Response.json({ error: "status must be approved or rejected" }, { status: 400 });
  }
  const all = await getExtracted();
  const item = all.find((e) => e.id === id);
  if (!item) return Response.json({ error: "not found" }, { status: 404 });
  item.status = status;
  await writeJson("extracted.json", all);
  return Response.json(item);
}
