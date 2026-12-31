"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, GraduationCap, Headphones, Languages, Layers, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import AudioPlayerPanel from "@/components/AudioPlayerPanel";
import ReadingPanel from "@/components/ReadingPanel";
import VocabQuizApp from "@/components/VocabQuizApp";
import GrammarTableView, { type GrammarDataset } from "@/components/GrammarTableView";
import HangulPracticeView from "@/components/HangulPracticeView";
import KoreanVocabView from "@/components/KoreanVocabView";
import KnownWordsView, { type KnownWordsDataset } from "@/components/KnownWordsView";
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
  knownWords?: KnownWordsDataset;
  initialLanguageMode?: "en" | "ko";
}

export default function TestSelectorShell({ tests, grammar, knownWords, initialLanguageMode = "en" }: Props) {
  const languageMode = initialLanguageMode;
  const [koSection, setKoSection] = useState<"hangul" | "lesson01">("lesson01");
  const [selectedId, setSelectedId] = useState<string>(tests[0]?.id ?? "");
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const isGrammar = languageMode === "en" && selectedId === "toeic-grammar" && Boolean(grammar);
  const isKnown = languageMode === "en" && selectedId === "known-words" && Boolean(knownWords);
  const isAudio = languageMode === "en" && selectedId === "toeic-audio";
  const isReading = languageMode === "en" && selectedId === "toeic-reading";
  const activeTest = tests.find((t) => t.id === selectedId) ?? tests[0];

  if (languageMode === "en" && !activeTest && !isGrammar && !isKnown && !isAudio && !isReading) return null;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left Sidebar */}
      {sidebarOpen && (
      <aside className="w-full lg:w-64 lg:min-h-screen bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex-shrink-0">
        <div className="flex items-center justify-between gap-2 px-2 pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">
                {languageMode === "en" ? "TOEIC ETS 2026" : "Học Tiếng Hàn"}
              </div>
              <div className="text-xs text-slate-500">
                {languageMode === "en" ? "Chọn đề để ôn tập" : "Chế độ riêng biệt"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            title="Thu gọn thanh bên"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* Language Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 mb-4">
          <Link
            href="/english"
            className={`rounded-lg py-1.5 text-xs font-bold text-center transition ${
              languageMode === "en"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            🇬🇧 Tiếng Anh
          </Link>
          <Link
            href="/korean"
            className={`rounded-lg py-1.5 text-xs font-bold text-center transition ${
              languageMode === "ko"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            🇰🇷 Tiếng Hàn
          </Link>
        </div>

        <nav className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible">
          {languageMode === "en" ? (
            <>
              {tests.map((test) => {
                const isActive = !isGrammar && !isKnown && test.id === activeTest?.id;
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

              {knownWords && (
                <button
                  type="button"
                  onClick={() => setSelectedId("known-words")}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal ${
                    isKnown
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm"
                      : "text-slate-700 hover:bg-slate-100 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2
                      className={`w-4 h-4 flex-shrink-0 ${
                        isKnown ? "text-emerald-600" : "text-slate-400"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">Từ đã thuộc</div>
                      <div className="text-xs text-slate-500 truncate">Đã đánh dấu TRUE</div>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                      isKnown
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {knownWords.items.length}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedId("toeic-audio")}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal ${
                  isAudio
                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm"
                    : "text-slate-700 hover:bg-slate-100 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Headphones
                    className={`w-4 h-4 flex-shrink-0 ${
                      isAudio ? "text-indigo-600" : "text-slate-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">Luyện Nghe (Audio)</div>
                    <div className="text-xs text-slate-500 truncate">Test 01–10 (MP3)</div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedId("toeic-reading")}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal ${
                  isReading
                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm"
                    : "text-slate-700 hover:bg-slate-100 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BookOpen
                    className={`w-4 h-4 flex-shrink-0 ${
                      isReading ? "text-indigo-600" : "text-slate-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">Luyện Đọc (Reading)</div>
                    <div className="text-xs text-slate-500 truncate">Test 01–10 (P5–P7)</div>
                  </div>
                </div>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setKoSection("lesson01")}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal ${
                  koSection === "lesson01"
                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm"
                    : "text-slate-700 hover:bg-slate-100 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BookOpen
                    className={`w-4 h-4 flex-shrink-0 ${
                      koSection === "lesson01" ? "text-indigo-600" : "text-slate-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">Bài 01: 소개</div>
                    <div className="text-xs text-slate-500 truncate">Giới thiệu &amp; Nghề nghiệp</div>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                    koSection === "lesson01"
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  58
                </span>
              </button>

              <button
                type="button"
                onClick={() => setKoSection("hangul")}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal ${
                  koSection === "hangul"
                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm"
                    : "text-slate-700 hover:bg-slate-100 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Languages
                    className={`w-4 h-4 flex-shrink-0 ${
                      koSection === "hangul" ? "text-indigo-600" : "text-slate-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">Bảng chữ cái Hangul</div>
                    <div className="text-xs text-slate-500 truncate">40 chữ cái &amp; Quiz</div>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                    koSection === "hangul"
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  40
                </span>
              </button>
            </>
          )}
        </nav>
      </aside>
      )}

      {/* Main Quiz Area */}
      <main className="flex-1 min-w-0 relative">
        {!sidebarOpen && (
          <div className="p-3 pb-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              title="Mở thanh bên"
            >
              <PanelLeftOpen className="w-4 h-4 text-indigo-600" />
              Mở menu
            </button>
          </div>
        )}
        {languageMode === "ko" ? (
          koSection === "lesson01" ? (
            <KoreanVocabView />
          ) : (
            <HangulPracticeView />
          )
        ) : isGrammar && grammar ? (
          <GrammarTableView dataset={grammar} />
        ) : isKnown && knownWords ? (
          <KnownWordsView dataset={knownWords} />
        ) : isAudio ? (
          <AudioPlayerPanel />
        ) : isReading ? (
          <ReadingPanel />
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
