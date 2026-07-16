import { getSettings } from "@/lib/settings";
import { DisplayClient } from "@/components/display/DisplayClient";

export const dynamic = "force-dynamic";

export default async function DisplayPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; mode?: string; theme?: string; sleep?: string }>;
}) {
  const { token, mode, theme, sleep } = await searchParams;
  const settings = await getSettings();
  const valid = !!token && !!settings.displayToken && token === settings.displayToken;

  if (!valid) {
    return (
      <main className="paper-bg h-screen w-screen flex flex-col items-center justify-center gap-3">
        <span className="text-6xl">🏡</span>
        <h1 className="font-display text-5xl text-ink">Family Hub</h1>
        <p className="text-xl text-ink-soft font-semibold">
          This display needs its token. Grab the kiosk URL from Settings → Display.
        </p>
      </main>
    );
  }

  // ?mode=… pins a layout, ?theme=… pins a theme, ?sleep=1 previews the
  // sleep screen (all static previews; live push is skipped for them).
  return (
    <DisplayClient
      token={token!}
      forceMode={mode}
      forceTheme={theme}
      forceSleep={sleep === "1"}
    />
  );
}
