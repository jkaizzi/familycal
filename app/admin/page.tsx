import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { prisma } from "@/lib/db";
import { PowerControls } from "@/components/admin/PowerControls";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const [settings, memberCount, photoCount, calendarCount] = await Promise.all([
    getSettings(),
    prisma.member.count(),
    prisma.photo.count(),
    prisma.calendarConfig.count({ where: { enabled: true } }),
  ]);

  const displayUrl = `/display?token=${settings.displayToken}`;

  const tiles = [
    { href: "/admin/shopping", emoji: "🛒", title: "Shopping", sub: "Shared grocery list" },
    { href: "/admin/dinner", emoji: "🍝", title: "Dinner", sub: "This week's menu" },
    { href: "/admin/calendars", emoji: "📅", title: "Calendars", sub: `${calendarCount} connected` },
    { href: "/admin/photos", emoji: "📷", title: "Photos", sub: `${photoCount} uploaded` },
    { href: "/admin/routines", emoji: "🌅", title: "Routines", sub: "Morning & bedtime steps" },
    { href: "/admin/family", emoji: "👨‍👩‍👧‍👦", title: "Family", sub: `${memberCount} members` },
    { href: "/admin/display", emoji: "📺", title: "Display", sub: "Token & schedule" },
    { href: "/admin/access", emoji: "🔑", title: "Access", sub: "Who can sign in" },
  ];

  return (
    <div>
      <div className="bg-white rounded-2xl border border-amber-100 shadow-sm p-4 mb-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-extrabold text-stone-800">
            {settings.familyName} dashboard
          </h1>
          <p className="text-sm text-stone-500">{settings.location.label}</p>
        </div>
        <Link
          href={displayUrl}
          target="_blank"
          className="rounded-xl bg-amber-200 hover:bg-amber-300 px-4 py-2 text-sm font-bold text-stone-800"
        >
          Open TV view ↗
        </Link>
      </div>
      <PowerControls />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="bg-white rounded-2xl border border-amber-100 shadow-sm p-4 hover:shadow-md transition"
          >
            <div className="text-3xl mb-2">{t.emoji}</div>
            <div className="font-extrabold text-stone-800">{t.title}</div>
            <div className="text-xs text-stone-500">{t.sub}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
