import { NextRequest } from "next/server";
import { checkDisplayToken, unauthorized } from "@/lib/displayAuth";
import { subscribeDisplay } from "@/lib/displayBus";

export const dynamic = "force-dynamic";

/** SSE stream: admin mutations push invalidations so the TV updates in seconds. */
export async function GET(req: NextRequest) {
  if (!(await checkDisplayToken(req))) return unauthorized();

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };
      send({ kind: "hello" });
      const unsubscribe = subscribeDisplay(send);
      // Keep intermediaries from closing the idle connection.
      const ping = setInterval(() => send({ kind: "ping" }), 30_000);
      cleanup = () => {
        unsubscribe();
        clearInterval(ping);
        try {
          controller.close();
        } catch {
          // already closed
        }
      };
      req.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
