import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const members = await prisma.member.findMany({ orderBy: { sortOrder: "asc" } });
  return NextResponse.json(members);
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const body = await req.json();
  const count = await prisma.member.count();
  const member = await prisma.member.create({
    data: {
      name: body.name ?? "New member",
      roleLabel: body.roleLabel ?? body.name ?? "New member",
      type: body.type === "PET" ? "PET" : "PERSON",
      color: body.color ?? "#7EA8D9",
      birthday: body.birthday || null,
      avatar: body.avatar || null,
      sortOrder: count,
    },
  });
  notifyDisplay();
  return NextResponse.json(member);
}
