import { test, expect } from "@playwright/test";
import http from "node:http";
import { E2E_TOKEN, E2E_PORT } from "./env";

const T = `token=${E2E_TOKEN}`;

test.describe("token gating", () => {
  test("display page without a token shows the friendly gate, not the dashboard", async ({ page }) => {
    await page.goto("/display");
    await expect(page.getByText("This display needs its token")).toBeVisible();
    await expect(page.getByText("Today's Schedule")).not.toBeVisible();
  });

  test("data APIs reject a wrong token with 401", async ({ request }) => {
    for (const path of ["/api/display/slow", "/api/display-schedule", "/api/display/stream"]) {
      const res = await request.get(`${path}?token=WRONG`);
      expect(res.status(), path).toBe(401);
    }
  });

  test("admin pages redirect to login and admin APIs 401 without a session", async ({
    page,
    request,
  }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
    for (const path of ["/api/admin/members", "/api/admin/settings", "/api/admin/shopping"]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(401);
    }
  });
});

test.describe("display rendering (seeded + mock calendar)", () => {
  test("day mode renders the scrapbook with schedule, dinner, and photo slots", async ({ page }) => {
    await page.goto(`/display?${T}&mode=day`);
    await expect(page.getByText("Sunny Family!")).toBeVisible();
    await expect(page.getByText("Today's Schedule")).toBeVisible();
    await expect(page.getByText("Dinner Tonight")).toBeVisible();
    // Mock calendar always has a swimming lesson ~25 min out (today or next up).
    await expect(page.getByText("Swimming lesson").first()).toBeVisible();
    // Seeded dinner week strip shows Taco Night somewhere in the strip or card.
    await expect(page.getByText("Taco Night!").first()).toBeVisible();
    // Mock school feed: a no-school day 3 days out → header badge,
    // and Winter Break 30 days out → auto countdown tile.
    await expect(page.getByText(/NO SCHOOL/)).toBeVisible();
    await expect(page.getByText("Winter Break")).toBeVisible();
    // Seeded always-active routine renders its step strip.
    await expect(page.getByText("Morning Routine")).toBeVisible();
    await expect(page.getByText("Brush teeth")).toBeVisible();
    // Quote card renders (falls back to seeded quotes when offline in CI).
    await expect(page.getByText("A Little Inspiration")).toBeVisible();
  });

  test("evening mode shows the Tomorrow preview", async ({ page }) => {
    await page.goto(`/display?${T}&mode=evening`);
    await expect(page.getByRole("heading", { name: "Tomorrow" })).toBeVisible();
    // Mock calendar schedules a piano recital tomorrow at 17:00.
    await expect(page.getByText("Piano recital")).toBeVisible();
  });

  test("ambient mode hides the dashboard and shows the big clock", async ({ page }) => {
    await page.goto(`/display?${T}&mode=ambient`);
    await expect(page.getByText("Today's Schedule")).not.toBeVisible();
    // Date line in ambient overlay, e.g. "Wednesday, July 15"
    const today = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: "America/New_York",
    });
    await expect(page.getByText(today)).toBeVisible();
  });

  test("dark theme re-skins the display via ?theme=dark", async ({ page }) => {
    await page.goto(`/display?${T}&mode=day&theme=dark`);
    await expect(page.locator(".theme-dark").first()).toBeVisible();
    // Tokens flipped: the paper background is now near-black.
    const bg = await page
      .locator(".theme-dark .paper-bg")
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe("rgb(30, 26, 21)"); // #1e1a15
  });

  test("morning mode emphasizes the schedule and Next Up", async ({ page }) => {
    await page.goto(`/display?${T}&mode=morning`);
    await expect(page.getByText("Today's Schedule")).toBeVisible();
    await expect(page.getByText("Next Up")).toBeVisible();
    await expect(page.getByText("Dinner Tonight")).not.toBeVisible();
  });
});

test.describe("data APIs", () => {
  test("slow payload has the full display shape", async ({ request }) => {
    const res = await request.get(`/api/display/slow?${T}`);
    expect(res.status()).toBe(200);
    const j = await res.json();
    expect(j.familyName).toBe("Sunny Family");
    expect(j.calendar.connected).toBe(true); // mock mode
    expect(j.calendar.events.length).toBeGreaterThan(0);
    expect(j.dinnerWeek).toHaveLength(7);
    expect(Array.isArray(j.dayModes)).toBe(true);
    expect(typeof j.shoppingCount).toBe("number");
    expect(typeof j.screenOff).toBe("boolean");
    expect(j.daily.joke?.text).toBeTruthy();
  });

  test("display-schedule returns windows and a boolean", async ({ request }) => {
    const res = await request.get(`/api/display-schedule?${T}`);
    expect(res.status()).toBe(200);
    const j = await res.json();
    expect(j.timezone).toBe("America/New_York");
    expect(j.windows).toHaveLength(2);
    expect(typeof j.shouldBeOnNow).toBe("boolean");
  });

  test("SSE stream sends a hello frame", async () => {
    const firstChunk = await new Promise<string>((resolve, reject) => {
      const req = http.get(
        `http://localhost:${E2E_PORT}/api/display/stream?${T}`,
        (res) => {
          res.on("data", (d) => {
            resolve(String(d));
            req.destroy();
          });
        }
      );
      req.on("error", () => reject(new Error("stream request failed")));
      setTimeout(() => {
        req.destroy();
        reject(new Error("no SSE frame within 5s"));
      }, 5000);
    });
    expect(firstChunk).toContain('"kind":"hello"');
  });
});
