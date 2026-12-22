"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Search, Volume2 } from "lucide-react";

export interface KnownWordItem {
  term: string;
  meaning_vi: string;
  source: string;
}

export interface KnownWordsDataset {
  description?: string;
  updated_at?: string;
  total: number;
  items: KnownWordItem[];
}

function speakWord(term?: string) {
  if (!term || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = term.replace(/\[.*?\]/g, "").trim();
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = "en-US";
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
}

interface Props {
  dataset: KnownWordsDataset;
}

export default function KnownWordsView({ dataset }: Props) {
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  const sources = useMemo(
    () => [...new Set(dataset.items.map((x) => x.source).filter(Boolean))].sort(),
    [dataset.items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.items.filter((item) => {
      if (sourceFilter !== "ALL" && item.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.meaning_vi.toLowerCase().includes(q)
      );
    });
  }, [dataset.items, search, sourceFilter]);

  return (
    <div className="mx-auto max-w-3xl px-3 py-4 pb-16 sm:px-4 sm:py-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            Từ vựng đã thuộc ({dataset.items.length})
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Danh sách các từ đã đánh dấu TRUE & loại khỏi đề thi để tránh học lặp
          </p>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/60 sm:p-5">
        <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm từ tiếng Anh hoặc nghĩa tiếng Việt..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-800 focus:border-emerald-500 focus:outline-none sm:text-sm"
          >
            <option value="ALL">Tất cả nguồn ({dataset.items.length})</option>
            {sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-3 text-xs font-medium text-slate-500">
          Hiển thị {filtered.length} / {dataset.items.length} từ đã thuộc
        </div>

        <div className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
          {filtered.map((item, idx) => (
            <div
              key={`${item.term}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-700/70">
                    #{idx + 1}
                  </span>
                  <span className="font-bold text-slate-900">{item.term}</span>
                  <button
                    type="button"
                    onClick={() => speakWord(item.term)}
                    className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:border-emerald-400 hover:text-emerald-600"
                    title="Nghe phát âm"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-0.5 text-sm text-slate-700">{item.meaning_vi}</div>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                {item.source}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
