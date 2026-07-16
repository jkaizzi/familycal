import { signIn, auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session) redirect("/admin");
  const { error } = await searchParams;

  return (
    <main className="min-h-screen bg-[#FAF6EE] flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow-lg border border-amber-100 p-8 max-w-sm w-full text-center">
        <div className="text-5xl mb-3">🏡</div>
        <h1 className="font-display text-4xl text-[#2B2A28] mb-1">Family Hub</h1>
        <p className="text-sm text-stone-500 mb-6">Sign in to manage the dashboard</p>
        {error && (
          <p className="mb-4 text-sm text-rose-600 bg-rose-50 rounded-lg p-3">
            {error === "AccessDenied"
              ? "That Google account isn't on the family allowlist."
              : "Sign-in failed. Please try again."}
          </p>
        )}
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/admin" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-xl bg-[#2B2A28] text-white py-3 font-semibold hover:bg-stone-700 transition"
          >
            Sign in with Google
          </button>
        </form>
      </div>
    </main>
  );
}
