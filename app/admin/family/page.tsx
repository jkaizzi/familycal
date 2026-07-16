"use client";

import useSWR from "swr";
import { useState } from "react";
import { Section, Button, Input, Select, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Member = {
  id: string;
  name: string;
  roleLabel: string;
  type: string;
  color: string;
  birthday: string | null;
  avatar: string | null;
};

type Countdown = {
  id: string;
  title: string;
  date: string;
  sticker: string;
  memberId: string | null;
  enabled: boolean;
};

const COUNTDOWN_STICKERS = [
  ["star", "⭐ Star"],
  ["travel", "✈ Trip"],
  ["birthday", "🎂 Birthday"],
  ["heart", "♥ Heart"],
  ["school", "🎒 School"],
  ["camp", "⛺ Camp"],
  ["swimming", "🏊 Swim"],
  ["family", "👪 Family"],
];

export default function FamilyPage() {
  const { data: settings, mutate: mutateSettings } = useSWR("/api/admin/settings", fetcher);
  const { data: members, mutate: mutateMembers } = useSWR<Member[]>("/api/admin/members", fetcher);
  const { data: countdowns, mutate: mutateCountdowns } = useSWR<Countdown[]>(
    "/api/admin/countdowns",
    fetcher
  );
  const [cd, setCd] = useState({ title: "", date: "", sticker: "star", memberId: "" });

  const saveMember = async (id: string, patch: Partial<Member>) => {
    await api(`/api/admin/members/${id}`, "PATCH", patch);
    mutateMembers();
  };

  return (
    <div>
      <Section title="Family name">
        {settings && (
          <div className="flex gap-2">
            <Input
              defaultValue={settings.familyName}
              onBlur={async (e) => {
                if (e.target.value.trim() && e.target.value !== settings.familyName) {
                  await api("/api/admin/settings", "PATCH", {
                    familyName: e.target.value.trim(),
                  });
                  mutateSettings();
                }
              }}
            />
          </div>
        )}
      </Section>

      <Section
        title="Members"
        actions={
          <Button
            onClick={async () => {
              await api("/api/admin/members", "POST", { name: "New member" });
              mutateMembers();
            }}
          >
            + Add
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          {(members ?? []).map((m) => (
            <div
              key={m.id}
              className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_110px_90px_110px_70px_auto] gap-2 items-center border-b border-stone-100 pb-3"
            >
              <Input
                defaultValue={m.name}
                placeholder="Name"
                onBlur={(e) => e.target.value !== m.name && saveMember(m.id, { name: e.target.value })}
              />
              <Input
                defaultValue={m.roleLabel}
                placeholder="Role label (Dad, Mom…)"
                onBlur={(e) =>
                  e.target.value !== m.roleLabel && saveMember(m.id, { roleLabel: e.target.value })
                }
              />
              <Select
                defaultValue={m.type}
                onChange={(e) => saveMember(m.id, { type: e.target.value })}
              >
                <option value="PERSON">Person</option>
                <option value="PET">Pet</option>
              </Select>
              <input
                type="color"
                defaultValue={m.color}
                className="h-9 w-full rounded-lg border border-stone-200 cursor-pointer"
                onBlur={(e) => e.target.value !== m.color && saveMember(m.id, { color: e.target.value })}
              />
              <Input
                defaultValue={m.birthday ?? ""}
                placeholder="MM-DD"
                onBlur={(e) =>
                  e.target.value !== (m.birthday ?? "") &&
                  saveMember(m.id, { birthday: e.target.value || null })
                }
              />
              <Input
                defaultValue={m.avatar ?? ""}
                placeholder="🙂"
                onBlur={(e) =>
                  e.target.value !== (m.avatar ?? "") &&
                  saveMember(m.id, { avatar: e.target.value || null })
                }
              />
              <Button
                kind="danger"
                onClick={async () => {
                  if (!confirm(`Remove ${m.name}?`)) return;
                  await api(`/api/admin/members/${m.id}`, "DELETE");
                  mutateMembers();
                }}
              >
                ✕
              </Button>
            </div>
          ))}
        </div>
        <p className="text-xs text-stone-400 mt-2">
          Member colors show as dots next to calendar events mapped to them. Avatar is an emoji.
        </p>
      </Section>

      <Section title="Countdowns">
        <p className="text-xs text-stone-500 mb-3">
          Sticky-note tiles on the TV — “12 sleeps until Rwanda!”. Birthdays appear
          automatically within 30 days.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-[1.4fr_130px_130px_130px_auto] gap-2 mb-4">
          <Input
            value={cd.title}
            placeholder="Rwanda Trip"
            onChange={(e) => setCd((c) => ({ ...c, title: e.target.value }))}
          />
          <Input
            type="date"
            value={cd.date}
            onChange={(e) => setCd((c) => ({ ...c, date: e.target.value }))}
          />
          <Select
            value={cd.sticker}
            onChange={(e) => setCd((c) => ({ ...c, sticker: e.target.value }))}
          >
            {COUNTDOWN_STICKERS.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            value={cd.memberId}
            onChange={(e) => setCd((c) => ({ ...c, memberId: e.target.value }))}
          >
            <option value="">Whole family</option>
            {(members ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
          <Button
            onClick={async () => {
              if (!cd.title.trim() || !cd.date) return;
              await api("/api/admin/countdowns", "POST", {
                title: cd.title,
                date: cd.date,
                sticker: cd.sticker,
                memberId: cd.memberId || null,
              });
              setCd({ title: "", date: "", sticker: "star", memberId: "" });
              mutateCountdowns();
            }}
          >
            Add
          </Button>
        </div>
        <ul className="flex flex-col gap-2">
          {(countdowns ?? []).map((c) => (
            <li key={c.id} className="flex items-center gap-3 border-b border-stone-100 pb-2">
              <span className={`flex-1 text-sm font-semibold ${c.enabled ? "" : "line-through text-stone-400"}`}>
                {c.title} — {c.date}
              </span>
              <Button
                kind="ghost"
                onClick={async () => {
                  await api(`/api/admin/countdowns/${c.id}`, "PATCH", { enabled: !c.enabled });
                  mutateCountdowns();
                }}
              >
                {c.enabled ? "Disable" : "Enable"}
              </Button>
              <Button
                kind="danger"
                onClick={async () => {
                  await api(`/api/admin/countdowns/${c.id}`, "DELETE");
                  mutateCountdowns();
                }}
              >
                ✕
              </Button>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
