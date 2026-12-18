"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";

export interface GrammarRule {
  stt: number;
  group: string;
  topic: string;
  formula: string;
  trap: string;
  example: string;
}

export interface GrammarDataset {
  meta: {
    sheet: string;
    total: number;
    updatedAt: string;
  };
  items: GrammarRule[];
}

interface Props {
  dataset: GrammarDataset;
}

export default function GrammarTableView({ dataset }: Props) {
  const [searchText, setSearchText] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("ALL");

  const groups = useMemo(() => {
    const set = new Set<string>();
    dataset.items.forEach((item) => {
      if (item.group) set.add(item.group);
    });
    return Array.from(set);
  }, [dataset.items]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return dataset.items.filter((item) => {
      if (selectedGroup !== "ALL" && item.group !== selectedGroup) return false;
      if (!q) return true;
      return (
        String(item.stt).includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.formula.toLowerCase().includes(q) ||
        item.trap.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    });
  }, [dataset.items, searchText, selectedGroup]);

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 pb-20 sm:px-4 sm:py-6">
      <div className="mb-4">
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          TOEIC — Ngữ pháp Cốt lõi
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          {dataset.meta.sheet} • {dataset.items.length} quy tắc • Cập nhật {dataset.meta.updatedAt}
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm chủ điểm, công thức, dấu hiệu hoặc STT..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
            />
          </div>
          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-400 focus:bg-white"
          >
            <option value="ALL">Tất cả nhóm ({dataset.items.length})</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-2 text-xs font-medium text-slate-500">
          Hiển thị {filtered.length} quy tắc
        </div>

        <div className="max-h-[72vh] overflow-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 shadow-sm">
              <tr>
                <th className="w-12 border-b border-r border-slate-200 px-2.5 py-2.5 text-center font-semibold">
                  STT
                </th>
                <th className="w-36 border-b border-r border-slate-200 px-3 py-2.5 font-semibold">
                  Nhóm
                </th>
                <th className="min-w-[180px] border-b border-r border-slate-200 px-3 py-2.5 font-semibold">
                  Chủ điểm / Từ khóa
                </th>
                <th className="min-w-[240px] border-b border-r border-slate-200 px-3 py-2.5 font-semibold">
                  Công thức & Dấu hiệu 2 giây
                </th>
                <th className="min-w-[220px] border-b border-r border-slate-200 px-3 py-2.5 font-semibold">
                  Phân biệt / Tránh bẫy
                </th>
                <th className="min-w-[240px] border-b border-slate-200 px-3 py-2.5 font-semibold">
                  Ví dụ minh họa + Dịch
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.map((item) => (
                <tr key={item.stt} className="align-top transition-colors hover:bg-indigo-50/40">
                  <td className="border-r border-slate-200 px-2.5 py-2.5 text-center font-semibold text-slate-500">
                    {item.stt}
                  </td>
                  <td className="border-r border-slate-200 px-3 py-2.5">
                    <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                      {item.group}
                    </span>
                  </td>
                  <td className="border-r border-slate-200 px-3 py-2.5 font-bold text-slate-900">
                    {item.topic}
                  </td>
                  <td className="border-r border-slate-200 px-3 py-2.5 whitespace-pre-line leading-relaxed text-slate-700">
                    {item.formula}
                  </td>
                  <td className="border-r border-slate-200 px-3 py-2.5 whitespace-pre-line leading-relaxed text-rose-700">
                    {item.trap}
                  </td>
                  <td className="px-3 py-2.5 whitespace-pre-line leading-relaxed text-emerald-700">
                    {item.example}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
