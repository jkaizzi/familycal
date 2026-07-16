import { NextResponse } from "next/server";
import { requireSession } from "@/auth";

/** Returns a 401 response if there is no admin session, otherwise null. */
export async function guard(): Promise<NextResponse | null> {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return null;
}
