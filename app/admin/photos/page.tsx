"use client";

import useSWR from "swr";
import { useRef, useState } from "react";
import { Section, Button, Select, Toggle, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Photo = { id: string; tag: string; enabled: boolean; sortOrder: number };

export default function PhotosPage() {
  const { data: photos, mutate } = useSWR<Photo[]>("/api/admin/photos", fetcher);
  const fileRef = useRef<HTMLInputElement>(null);
  const [tag, setTag] = useState("FAMILY");
  const [uploading, setUploading] = useState(false);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      const form = new FormData();
      form.append("file", file);
      form.append("tag", tag);
      await fetch("/api/admin/photos", { method: "POST", body: form });
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    mutate();
  };

  const move = async (p: Photo, dir: -1 | 1) => {
    if (!photos) return;
    const sorted = [...photos].sort((a, b) => a.sortOrder - b.sortOrder);
    const i = sorted.findIndex((x) => x.id === p.id);
    const j = i + dir;
    if (j < 0 || j >= sorted.length) return;
    await api(`/api/admin/photos/${sorted[i].id}`, "PATCH", { sortOrder: j });
    await api(`/api/admin/photos/${sorted[j].id}`, "PATCH", { sortOrder: i });
    mutate();
  };

  return (
    <div>
      <Section title="Upload photos">
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="FAMILY">Family (header polaroid)</option>
            <option value="PET">Pet (footer polaroid)</option>
            <option value="ANY">Any</option>
          </Select>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => upload(e.target.files)}
            className="text-sm"
          />
          {uploading && <span className="text-sm text-stone-500">Uploading…</span>}
        </div>
        <p className="text-xs text-stone-400 mt-2">
          Photos are compressed to WebP on upload and rotate inside the polaroid frames on the TV.
        </p>
      </Section>

      <Section title="Library">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {(photos ?? [])
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((p) => (
              <div
                key={p.id}
                className={`rounded-xl border p-2 ${
                  p.enabled ? "border-stone-200 bg-white" : "border-stone-100 bg-stone-50 opacity-60"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/photos/${p.id}`}
                  alt=""
                  className="w-full h-28 object-cover rounded-lg mb-2"
                />
                <div className="flex items-center gap-1 flex-wrap">
                  <Select
                    value={p.tag}
                    className="text-xs px-2 py-1"
                    onChange={async (e) => {
                      await api(`/api/admin/photos/${p.id}`, "PATCH", { tag: e.target.value });
                      mutate();
                    }}
                  >
                    <option value="FAMILY">Family</option>
                    <option value="PET">Pet</option>
                    <option value="ANY">Any</option>
                  </Select>
                  <Toggle
                    checked={p.enabled}
                    onChange={async (v) => {
                      await api(`/api/admin/photos/${p.id}`, "PATCH", { enabled: v });
                      mutate();
                    }}
                  />
                  <button className="text-stone-400 hover:text-stone-700 px-1" onClick={() => move(p, -1)}>
                    ←
                  </button>
                  <button className="text-stone-400 hover:text-stone-700 px-1" onClick={() => move(p, 1)}>
                    →
                  </button>
                  <Button
                    kind="danger"
                    onClick={async () => {
                      if (!confirm("Delete this photo?")) return;
                      await api(`/api/admin/photos/${p.id}`, "DELETE");
                      mutate();
                    }}
                  >
                    ✕
                  </Button>
                </div>
              </div>
            ))}
        </div>
        {photos?.length === 0 && (
          <p className="text-sm text-stone-400">
            No photos yet — the TV shows a friendly illustration until you add some.
          </p>
        )}
      </Section>
    </div>
  );
}
