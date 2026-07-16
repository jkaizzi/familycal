"use client";

import useSWR from "swr";
import { useState } from "react";
import { Section, Button, Input, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Item = {
  id: string;
  name: string;
  done: boolean;
  addedBy: string | null;
};

export default function ShoppingPage() {
  const { data: items, mutate } = useSWR<Item[]>("/api/admin/shopping", fetcher);
  const [name, setName] = useState("");

  const add = async () => {
    if (!name.trim()) return;
    await api("/api/admin/shopping", "POST", { name: name.trim() });
    setName("");
    mutate();
  };

  const toggle = async (item: Item) => {
    // Optimistic — checking things off in the store aisle must feel instant.
    mutate(
      (prev) => prev?.map((x) => (x.id === item.id ? { ...x, done: !item.done } : x)),
      { revalidate: false }
    );
    await api(`/api/admin/shopping/${item.id}`, "PATCH", { done: !item.done });
    mutate();
  };

  const open = (items ?? []).filter((i) => !i.done);
  const done = (items ?? []).filter((i) => i.done);

  return (
    <Section
      title={`Shopping list (${open.length})`}
      actions={
        done.length > 0 ? (
          <Button
            kind="ghost"
            onClick={async () => {
              await fetch("/api/admin/shopping?done=1", { method: "DELETE" });
              mutate();
            }}
          >
            Clear checked
          </Button>
        ) : undefined
      }
    >
      <div className="flex gap-2 mb-4">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Add an item…"
          className="text-base py-3"
        />
        <Button onClick={add}>Add</Button>
      </div>

      <ul className="flex flex-col">
        {[...open, ...done].map((item) => (
          <li key={item.id} className="flex items-center gap-3 border-b border-stone-100">
            <button
              onClick={() => toggle(item)}
              className="flex items-center gap-3 flex-1 min-w-0 py-3 text-left"
            >
              <span
                className={`w-7 h-7 rounded-lg border-2 grid place-items-center text-sm font-black shrink-0 ${
                  item.done
                    ? "border-emerald-400 bg-emerald-50 text-emerald-600"
                    : "border-stone-300 bg-white text-transparent"
                }`}
              >
                ✓
              </span>
              <span
                className={`text-base font-semibold truncate ${
                  item.done ? "line-through text-stone-400" : ""
                }`}
              >
                {item.name}
              </span>
              {item.addedBy && (
                <span className="ml-auto text-xs text-stone-400 shrink-0">{item.addedBy}</span>
              )}
            </button>
            <Button
              kind="danger"
              onClick={async () => {
                await api(`/api/admin/shopping/${item.id}`, "DELETE");
                mutate();
              }}
            >
              ✕
            </Button>
          </li>
        ))}
      </ul>
      {items?.length === 0 && (
        <p className="text-sm text-stone-400">
          Nothing on the list. Add items here, or use “Add ingredients” on a dinner
          day with a fetched recipe.
        </p>
      )}
      <p className="text-xs text-stone-400 mt-3">
        Checked items clear automatically at midnight. The TV shows how many items are open.
      </p>
    </Section>
  );
}
