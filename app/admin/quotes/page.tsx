"use client";

import useSWR from "swr";
import { useState } from "react";
import { Section, Button, Input, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Quote = { id: string; text: string; enabled: boolean; custom: boolean };

export default function QuotesPage() {
  const { data: quotes, mutate } = useSWR<Quote[]>("/api/admin/quotes", fetcher);
  const [text, setText] = useState("");

  const add = async () => {
    if (!text.trim()) return;
    await api("/api/admin/quotes", "POST", { text: text.trim() });
    setText("");
    mutate();
  };

  return (
    <Section title="Family quotes">
      <p className="text-xs text-stone-500 mb-3">
        The TV&apos;s quote card alternates between internet quotes and this list. Rotation
        speed is in Settings → Display. Disable anything you never want shown.
      </p>
      <div className="flex gap-2 mb-4">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Add a quote or family motto…"
        />
        <Button onClick={add}>Add</Button>
      </div>
      <ul className="flex flex-col gap-2">
        {(quotes ?? []).map((q) => (
          <li key={q.id} className="flex items-center gap-2 border-b border-stone-100 pb-2">
            <span className={`flex-1 text-sm ${q.enabled ? "" : "line-through text-stone-400"}`}>
              “{q.text}”
              {q.custom && (
                <span className="ml-2 text-[10px] uppercase font-bold text-amber-600">yours</span>
              )}
            </span>
            <Button
              kind="ghost"
              onClick={async () => {
                await api(`/api/admin/quotes/${q.id}`, "PATCH", { enabled: !q.enabled });
                mutate();
              }}
            >
              {q.enabled ? "Disable" : "Enable"}
            </Button>
            <Button
              kind="danger"
              onClick={async () => {
                await api(`/api/admin/quotes/${q.id}`, "DELETE");
                mutate();
              }}
            >
              ✕
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
