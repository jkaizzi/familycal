import { auth, signOut } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

const SECTIONS = [
  { href: "/admin", label: "Home", emoji: "🏡" },
  { href: "/admin/family", label: "Family", emoji: "👨‍👩‍👧‍👦" },
  { href: "/admin/calendars", label: "Calendars", emoji: "📅" },
  { href: "/admin/display", label: "Display", emoji: "📺" },
  { href: "/admin/photos", label: "Photos", emoji: "📷" },
  { href: "/admin/dinner", label: "Dinner", emoji: "🍝" },
  { href: "/admin/shopping", label: "Shopping", emoji: "🛒" },
  { href: "/admin/routines", label: "Routines", emoji: "🌅" },
  { href: "/admin/quotes", label: "Quotes", emoji: "❝" },
  { href: "/admin/access", label: "Access", emoji: "🔑" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");

  return (
    <div className="min-h-screen bg-[#FAF6EE]">
      <header className="sticky top-0 z-20 bg-[#FAF6EE]/95 backdrop-blur border-b border-amber-100">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/admin" className="font-display text-3xl text-[#2B2A28]">
            Family Hub
          </Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button className="text-sm text-stone-500 hover:text-stone-800">Sign out</button>
          </form>
        </div>
        <nav className="max-w-4xl mx-auto px-2 pb-2 flex gap-1 overflow-x-auto">
          {SECTIONS.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-amber-100 whitespace-nowrap"
            >
              <span className="mr-1">{s.emoji}</span>
              {s.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
