import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ALLOWED = new Set(["API.md", "openapi.yaml", "RESTORE.md"]);

export async function GET(
  _req: Request,
  props: { params: Promise<{ path: string[] }> }
) {
  const segments = (await props.params).path ?? [];
  if (segments.length !== 1 || !ALLOWED.has(segments[0])) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const file = path.join(process.cwd(), "docs", segments[0]);
  try {
    const body = await readFile(file);
    const type = segments[0].endsWith(".yaml")
      ? "application/yaml; charset=utf-8"
      : "text/markdown; charset=utf-8";
    return new NextResponse(body, {
      status: 200,
      headers: { "content-type": type, "cache-control": "public, max-age=60" },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
