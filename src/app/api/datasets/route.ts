import { demoBlock } from "@/lib/demo";
import { parseTable, MAX_UPLOAD_BYTES } from "@/lib/datasets/parse";
import { createDataset, listDatasets } from "@/lib/datasets/store";
import { ALL_STATES } from "@/lib/state-meta";

export async function GET() {
  return Response.json(await listDatasets());
}

// Upload a new dataset (multipart: file, name, description?, organization?, state?)
export async function POST(req: Request) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  const form = await req.formData();
  const file = form.get("file");
  const name = String(form.get("name") ?? "").trim();
  const state = String(form.get("state") ?? "").toUpperCase();
  if (!(file instanceof File) || !file.size) return Response.json({ error: "Attach a CSV or Excel file." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "Files are limited to 50 MB." }, { status: 400 });
  try {
    const table = await parseTable(file.name, Buffer.from(await file.arrayBuffer()));
    const meta = await createDataset(
      {
        name: name || file.name.replace(/\.[^.]+$/, ""),
        description: String(form.get("description") ?? "").trim() || undefined,
        organization: String(form.get("organization") ?? "").trim() || undefined,
        stateCode: ALL_STATES.some((s) => s.code === state) ? state : null,
      },
      file.name,
      table,
    );
    return Response.json(meta);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
