"use client";

import useSWR from "swr";
import { useState } from "react";
import { Section, Button, Input, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

export default function AccessPage() {
  const { data: s, mutate } = useSWR("/api/admin/settings", fetcher);
  const [email, setEmail] = useState("");

  if (!s) return <p className="text-sm text-stone-400">Loading…</p>;
  const allowlist: string[] = s.allowlist ?? [];

  const save = async (list: string[]) => {
    await api("/api/admin/settings", "PATCH", { allowlist: list });
    mutate();
  };

  return (
    <Section title="Admin allowlist">
      <p className="text-sm text-stone-500 mb-3">
        Only these Google accounts can sign in to settings. Emails set via{" "}
        <code className="bg-stone-100 px-1 rounded">ADMIN_EMAIL_1/2</code> env vars are always
        allowed.
      </p>
      <div className="flex gap-2 mb-4">
        <Input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="someone@gmail.com"
          type="email"
        />
        <Button
          onClick={() => {
            const v = email.trim().toLowerCase();
            if (v && !allowlist.includes(v)) save([...allowlist, v]);
            setEmail("");
          }}
        >
          Add
        </Button>
      </div>
      <ul className="flex flex-col gap-2">
        {allowlist.map((e) => (
          <li key={e} className="flex items-center gap-2 border-b border-stone-100 pb-2">
            <span className="flex-1 text-sm font-semibold">{e}</span>
            <Button
              kind="danger"
              onClick={() => {
                if (allowlist.length === 1) {
                  alert("Keep at least one admin email so you don't lock yourself out.");
                  return;
                }
                save(allowlist.filter((x) => x !== e));
              }}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
