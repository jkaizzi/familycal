"use client";

import useSWR from "swr";
import { useEffect, useState } from "react";
import { Section, Button, Input, Toggle, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Day = {
  dayOfWeek: number;
  main: string | null;
  side1: string | null;
  side2: string | null;
  side3: string | null;
  ingredientsOnHand: boolean;
  recipeUrl: string | null;
  imageFile: string | null;
  ingredients: string | null; // JSON array from the recipe
};

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const emptyDay = (i: number): Day => ({
  dayOfWeek: i,
  main: "",
  side1: "",
  side2: "",
  side3: "",
  ingredientsOnHand: false,
  recipeUrl: null,
  imageFile: null,
  ingredients: null,
});

function parseIngredients(json: string | null): string[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export default function DinnerPage() {
  const { data, mutate } = useSWR<Day[]>("/api/admin/dinner", fetcher);
  const [week, setWeek] = useState<Day[]>([]);
  const [saving, setSaving] = useState(false);
  const [recipeInput, setRecipeInput] = useState<Record<number, string>>({});
  const [fetching, setFetching] = useState<number | null>(null);
  const [recipeError, setRecipeError] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!data) return;
    setWeek(
      Array.from({ length: 7 }, (_, i) => data.find((d) => d.dayOfWeek === i) ?? emptyDay(i))
    );
  }, [data]);

  const set = (i: number, patch: Partial<Day>) =>
    setWeek((w) => w.map((d) => (d.dayOfWeek === i ? { ...d, ...patch } : d)));

  const save = async () => {
    setSaving(true);
    await api("/api/admin/dinner", "PUT", week);
    setSaving(false);
    mutate();
  };

  const fetchRecipe = async (dayOfWeek: number) => {
    const url = recipeInput[dayOfWeek]?.trim();
    if (!url) return;
    setFetching(dayOfWeek);
    setRecipeError((e) => ({ ...e, [dayOfWeek]: "" }));
    const res = await fetch("/api/admin/dinner/recipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayOfWeek, url }),
    });
    setFetching(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setRecipeError((e) => ({
        ...e,
        [dayOfWeek]: body.error ?? "Couldn't read that page",
      }));
      return;
    }
    setRecipeInput((r) => ({ ...r, [dayOfWeek]: "" }));
    mutate();
  };

  const removeRecipe = async (dayOfWeek: number) => {
    await fetch(`/api/admin/dinner/recipe?dayOfWeek=${dayOfWeek}`, { method: "DELETE" });
    mutate();
  };

  const [addedFor, setAddedFor] = useState<number | null>(null);
  const addIngredients = async (d: Day) => {
    const names = parseIngredients(d.ingredients);
    if (!names.length) return;
    const res = await api("/api/admin/shopping", "POST", { names });
    setAddedFor(d.dayOfWeek);
    setTimeout(() => setAddedFor(null), 2500);
    return res;
  };

  const todayDow = new Date().getDay();

  return (
    <div>
      <Section
        title="Weekly dinner menu"
        actions={
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save week"}
          </Button>
        }
      >
        <p className="text-xs text-stone-500 mb-3">
          Paste a link from any recipe site (AllRecipes, Recipes.com, NYT Cooking…) and Fetch —
          the dish name and photo are pulled in automatically and the photo shows on the TV.
        </p>
        <div className="flex flex-col gap-4">
          {week.map((d) => (
            <div
              key={d.dayOfWeek}
              className={`rounded-xl border p-3 ${
                d.dayOfWeek === todayDow ? "border-amber-300 bg-amber-50/50" : "border-stone-100"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-extrabold text-stone-700">
                  {DAY_NAMES[d.dayOfWeek]}
                  {d.dayOfWeek === todayDow && (
                    <span className="ml-2 text-xs bg-amber-200 rounded-full px-2 py-0.5">tonight</span>
                  )}
                </span>
                <Toggle
                  checked={d.ingredientsOnHand}
                  label="Ingredients on hand"
                  onChange={(v) => set(d.dayOfWeek, { ingredientsOnHand: v })}
                />
              </div>

              <div className="flex gap-3">
                {d.imageFile && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/dinner-image/${d.imageFile}`}
                    alt=""
                    className="w-24 h-24 object-cover rounded-lg shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="grid sm:grid-cols-[1.4fr_1fr_1fr_1fr] gap-2">
                    <Input
                      value={d.main ?? ""}
                      placeholder="Main dish"
                      onChange={(e) => set(d.dayOfWeek, { main: e.target.value })}
                    />
                    <Input
                      value={d.side1 ?? ""}
                      placeholder="Side 1"
                      onChange={(e) => set(d.dayOfWeek, { side1: e.target.value })}
                    />
                    <Input
                      value={d.side2 ?? ""}
                      placeholder="Side 2"
                      onChange={(e) => set(d.dayOfWeek, { side2: e.target.value })}
                    />
                    <Input
                      value={d.side3 ?? ""}
                      placeholder="Side 3"
                      onChange={(e) => set(d.dayOfWeek, { side3: e.target.value })}
                    />
                  </div>

                  <div className="flex gap-2 mt-2 items-center flex-wrap">
                    {d.recipeUrl ? (
                      <>
                        <a
                          href={d.recipeUrl}
                          target="_blank"
                          className="text-xs text-emerald-700 font-semibold truncate max-w-[300px] underline"
                        >
                          🔗 {d.recipeUrl.replace(/^https?:\/\/(www\.)?/, "")}
                        </a>
                        <Button kind="ghost" onClick={() => removeRecipe(d.dayOfWeek)}>
                          Remove recipe
                        </Button>
                        {parseIngredients(d.ingredients).length > 0 && (
                          <Button kind="ghost" onClick={() => addIngredients(d)}>
                            {addedFor === d.dayOfWeek
                              ? "Added ✓"
                              : `🛒 Add ${parseIngredients(d.ingredients).length} ingredients`}
                          </Button>
                        )}
                      </>
                    ) : (
                      <>
                        <Input
                          value={recipeInput[d.dayOfWeek] ?? ""}
                          placeholder="Paste recipe URL…"
                          className="flex-1 min-w-52 text-xs"
                          onChange={(e) =>
                            setRecipeInput((r) => ({ ...r, [d.dayOfWeek]: e.target.value }))
                          }
                          onKeyDown={(e) => e.key === "Enter" && fetchRecipe(d.dayOfWeek)}
                        />
                        <Button
                          kind="ghost"
                          disabled={fetching === d.dayOfWeek}
                          onClick={() => fetchRecipe(d.dayOfWeek)}
                        >
                          {fetching === d.dayOfWeek ? "Fetching…" : "Fetch"}
                        </Button>
                      </>
                    )}
                    {recipeError[d.dayOfWeek] && (
                      <span className="text-xs text-rose-600">{recipeError[d.dayOfWeek]}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
