"use client";

import useSWR from "swr";
import { useState } from "react";
import { Section, Button, Input, Select, Toggle, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Config = {
  id: string;
  googleId: string;
  name: string;
  kind: string;
  isSchool: boolean;
  memberId: string | null;
  isImportant: boolean;
  enabled: boolean;
  accountEmail: string | null;
};
type Data = {
  configs: Config[];
  accounts: string[];
  visible: { id: string; name: string; accountEmail: string }[];
};
type Member = { id: string; name: string };

export default function CalendarsPage() {
  const { data, mutate } = useSWR<Data>("/api/admin/calendars", fetcher);
  const { data: members } = useSWR<Member[]>("/api/admin/members", fetcher);
  const [newId, setNewId] = useState("");
  const [ics, setIcs] = useState({ url: "", name: "", isSchool: true });

  return (
    <div>
      <Section title="Connected Google accounts">
        {!data ? (
          <p className="text-sm text-stone-400">Loading…</p>
        ) : data.accounts.length === 0 ? (
          <p className="text-sm text-stone-600">
            ⚠️ No calendar access yet. Sign out and sign back in — the Google login asks for
            read-only calendar permission and connects your calendars automatically.
          </p>
        ) : (
          <div className="text-sm text-stone-700 space-y-1">
            {data.accounts.map((a) => (
              <p key={a}>
                ✅ <code className="bg-stone-100 px-1 rounded">{a}</code>
              </p>
            ))}
            <p className="text-stone-500">
              Can see {data.visible.length} calendar{data.visible.length === 1 ? "" : "s"}.
              Each signed-in parent&apos;s primary calendar is added automatically; add
              shared ones below. To connect another parent, have them sign in once.
            </p>
          </div>
        )}
      </Section>

      <Section title="School / ICS calendar feeds">
        <p className="text-xs text-stone-500 mb-3">
          Paste any iCal/ICS feed URL (school district, sports team, town events…). Feeds
          marked as <b>school</b> also produce “NO SCHOOL” badges and automatic countdowns
          to breaks on the TV.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_auto_auto] gap-2">
          <Input
            value={ics.url}
            onChange={(e) => setIcs((s) => ({ ...s, url: e.target.value }))}
            placeholder="https://…/events.ics"
            className="font-mono text-xs"
          />
          <Input
            value={ics.name}
            onChange={(e) => setIcs((s) => ({ ...s, name: e.target.value }))}
            placeholder="Name (e.g. School District)"
          />
          <Toggle
            checked={ics.isSchool}
            label="School"
            onChange={(v) => setIcs((s) => ({ ...s, isSchool: v }))}
          />
          <Button
            onClick={async () => {
              if (!ics.url.trim()) return;
              await api("/api/admin/calendars", "POST", {
                kind: "ics",
                googleId: ics.url.trim(),
                name: ics.name.trim() || "School calendar",
                isSchool: ics.isSchool,
              });
              setIcs({ url: "", name: "", isSchool: true });
              mutate();
            }}
          >
            Add feed
          </Button>
        </div>
      </Section>

      <Section title="Calendars on the dashboard">
        <div className="flex gap-2 mb-4 flex-wrap">
          {data && data.visible.length > 0 ? (
            <Select value={newId} onChange={(e) => setNewId(e.target.value)} className="flex-1 min-w-48">
              <option value="">Pick a calendar…</option>
              {data.visible
                .filter((v) => !data.configs.some((c) => c.googleId === v.id))
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.accountEmail})
                  </option>
                ))}
            </Select>
          ) : (
            <Input
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="calendar-id@group.calendar.google.com"
              className="flex-1 min-w-48"
            />
          )}
          <Button
            onClick={async () => {
              if (!newId.trim()) return;
              const vis = data?.visible?.find((v) => v.id === newId);
              await api("/api/admin/calendars", "POST", {
                googleId: newId.trim(),
                name: vis?.name ?? newId,
                accountEmail: vis?.accountEmail ?? null,
              });
              setNewId("");
              mutate();
            }}
          >
            Add
          </Button>
        </div>

        <div className="flex flex-col gap-3">
          {(data?.configs ?? []).map((c) => (
            <div
              key={c.id}
              className="grid grid-cols-2 sm:grid-cols-[1fr_150px_130px_90px_auto] gap-2 items-center border-b border-stone-100 pb-3"
            >
              <div className="min-w-0">
                <div className="font-bold text-sm truncate">
                  {c.kind === "ics" && (c.isSchool ? "🏫 " : "📡 ")}
                  {c.name}
                </div>
                <div className="text-xs text-stone-400 truncate">{c.googleId}</div>
              </div>
              <Select
                value={c.memberId ?? ""}
                onChange={async (e) => {
                  await api(`/api/admin/calendars/${c.id}`, "PATCH", {
                    memberId: e.target.value || null,
                  });
                  mutate();
                }}
              >
                <option value="">Whole family</option>
                {(members ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
              <Toggle
                checked={c.isImportant}
                label="Important"
                onChange={async (v) => {
                  await api(`/api/admin/calendars/${c.id}`, "PATCH", { isImportant: v });
                  mutate();
                }}
              />
              <Toggle
                checked={c.enabled}
                label="On"
                onChange={async (v) => {
                  await api(`/api/admin/calendars/${c.id}`, "PATCH", { enabled: v });
                  mutate();
                }}
              />
              <Button
                kind="danger"
                onClick={async () => {
                  await api(`/api/admin/calendars/${c.id}`, "DELETE");
                  mutate();
                }}
              >
                ✕
              </Button>
            </div>
          ))}
          {data?.configs.length === 0 && (
            <p className="text-sm text-stone-400">
              No calendars yet. Events titled with a leading “!” — or any event on a calendar
              marked Important — get highlighted on the dashboard.
            </p>
          )}
        </div>
      </Section>
    </div>
  );
}
