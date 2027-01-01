import { NextResponse } from "next/server";
import { getDocumentFile } from "@erp/core/documents";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.DOCUMENT_MANAGE))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const result = await getDocumentFile(tenantId, id);
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return new NextResponse(new Uint8Array(result.buffer), {
    headers: {
      "Content-Type": result.doc.mimeType,
      "Content-Disposition": `attachment; filename="${encodeURIComponent(result.doc.name)}"`,
      "Content-Length": String(result.doc.sizeBytes),
    },
  });
}
