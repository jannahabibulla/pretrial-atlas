import { demoBlock } from "@/lib/demo";
import { parseTable, MAX_UPLOAD_BYTES } from "@/lib/datasets/parse";
import { addVersion, getMeta } from "@/lib/datasets/store";

// Upload a newer extract of the same dataset, to track changes over time.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  const meta = await getMeta((await params).id);
  if (!meta) return Response.json({ error: "not found" }, { status: 404 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return Response.json({ error: "Attach a file." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "Files are limited to 50 MB." }, { status: 400 });
  try {
    const table = await parseTable(file.name, Buffer.from(await file.arrayBuffer()));
    return Response.json(await addVersion(meta, file.name, table, String(form.get("note") ?? "").trim() || undefined));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
