import { demoBlock } from "@/lib/demo";
import { deleteDataset, getMeta, loadWorkspace, saveMeta } from "@/lib/datasets/store";
import type { DatasetMeta, Roles } from "@/lib/datasets/types";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const ws = await loadWorkspace((await params).id);
  return ws ? Response.json(ws) : Response.json({ error: "not found" }, { status: 404 });
}

// Update roles or descriptive fields.
export async function PATCH(req: Request, { params }: Ctx) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  const meta = await getMeta((await params).id);
  if (!meta) return Response.json({ error: "not found" }, { status: 404 });
  const body = (await req.json()) as Partial<Pick<DatasetMeta, "name" | "description" | "organization" | "stateCode">> & {
    roles?: Roles;
  };
  if (body.roles) {
    meta.roles = { ...body.roles, groups: (body.roles.groups ?? []).slice(0, 6) };
    meta.rolesNote = "Set by user.";
  }
  for (const k of ["name", "description", "organization", "stateCode"] as const) {
    if (body[k] !== undefined) (meta as unknown as Record<string, unknown>)[k] = body[k];
  }
  await saveMeta(meta);
  return Response.json(meta);
}

export async function DELETE(_: Request, { params }: Ctx) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  await deleteDataset((await params).id);
  return Response.json({ ok: true });
}
