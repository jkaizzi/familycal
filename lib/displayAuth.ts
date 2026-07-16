import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSettings } from "./settings";

/** Constant-time comparison of the request's ?token= against the stored display token. */
export async function checkDisplayToken(req: NextRequest): Promise<boolean> {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const { displayToken } = await getSettings();
  if (!displayToken || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(displayToken);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

export function newDisplayToken(): string {
  return crypto.randomBytes(24).toString("hex");
}
