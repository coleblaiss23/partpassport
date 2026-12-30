import { NextResponse } from "next/server";

/** Current public integration API version. Breaking changes require a new version + notice. */
export const API_VERSION = "1";

export function withApiVersion(res: NextResponse): NextResponse {
  res.headers.set("X-API-Version", API_VERSION);
  return res;
}

export function jsonWithApiVersion(body: unknown, init?: ResponseInit): NextResponse {
  return withApiVersion(NextResponse.json(body, init));
}
