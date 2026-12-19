"use client";

import React, { useState } from "react";
import { BookOpen, GraduationCap, Languages, Layers } from "lucide-react";
import VocabQuizApp from "@/components/VocabQuizApp";
import GrammarTableView, { type GrammarDataset } from "@/components/GrammarTableView";
import HangulPracticeView from "@/components/HangulPracticeView";
import type { VocabDataset } from "@/types/vocab";

export interface TestDatasetEntry {
  id: string;
  label: string;
  subtitle: string;
  storageKey: string;
  dataset: VocabDataset;
}

interface Props {
  tests: TestDatasetEntry[];
  grammar?: GrammarDataset;
}

export default function TestSelectorShell({ tests, grammar }: Props) {
  const [selectedId, setSelectedId] = useState<string>(tests[0]?.id ?? "");
  const isGrammar = selectedId === "toeic-grammar" && Boolean(grammar);
  const isHangul = selectedId === "korean-hangul";
  const activeTest = tests.find((t) => t.id === selectedId) ?? tests[0];

  if (!activeTest && !isGrammar && !isHangul) return null;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left Sidebar */}
      <aside className="w-full lg:w-64 lg:min-h-screen bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex-shrink-0">
        <div className="flex items-center gap-2.5 px-2 pb-4 mb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">ETS 2026 Vocab</div>
            <div className="text-xs text-slate-500">Chọn đề để ôn tập</div>
          </div>
        </div>

        <nav className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible">
          {tests.map((test) => {
            const isActive = !isGrammar && !isHangul && test.id === activeTest?.id;
            return (
              <button
                key={test.id}
                type="button"
                onClick={() => setSelectedId(test.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm"
                    : "text-slate-700 hover:bg-slate-100 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BookOpen
                    className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? "text-indigo-600" : "text-slate-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{test.label}</div>
                    <div className="text-xs text-slate-500 truncate">{test.subtitle}</div>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                    isActive
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {test.dataset.items.length}
                </span>
              </button>
            );
          })}

          {grammar && (
            <button
              type="button"
              onClick={() => setSelectedId("toeic-grammar")}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal ${
                isGrammar
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm"
                  : "text-slate-700 hover:bg-slate-100 border border-transparent"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <GraduationCap
                  className={`w-4 h-4 flex-shrink-0 ${
                    isGrammar ? "text-indigo-600" : "text-slate-400"
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">TOEIC - GRAMMAR</div>
                  <div className="text-xs text-slate-500 truncate">Ngữ pháp cốt lõi</div>
                </div>
              </div>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                  isGrammar
                    ? "bg-indigo-100 text-indigo-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {grammar.items.length}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSelectedId("korean-hangul")}
            className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal ${
              isHangul
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm"
                : "text-slate-700 hover:bg-slate-100 border border-transparent"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Languages
                className={`w-4 h-4 flex-shrink-0 ${
                  isHangul ? "text-indigo-600" : "text-slate-400"
                }`}
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">Tiếng Hàn (Hangul)</div>
                <div className="text-xs text-slate-500 truncate">Bảng chữ cái & Quiz</div>
              </div>
            </div>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                isHangul
                  ? "bg-indigo-100 text-indigo-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              40
            </span>
          </button>
        </nav>
      </aside>

      {/* Main Quiz Area */}
      <main className="flex-1 min-w-0">
        {isHangul ? (
          <HangulPracticeView />
        ) : isGrammar && grammar ? (
          <GrammarTableView dataset={grammar} />
        ) : (
          activeTest && (
            <VocabQuizApp
              key={activeTest.id}
              dataset={activeTest.dataset}
              storageKey={activeTest.storageKey}
            />
          )
        )}
      </main>
    </div>
  );
}
