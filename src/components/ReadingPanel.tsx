"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  XCircle,
} from "lucide-react";

type PartFilter = "ALL" | "5" | "6" | "7";

interface ReadingQuestion {
  num: string;
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
}

interface ReadingBlock {
  id: string;
  part: "5" | "6" | "7";
  header: string;
  passage: string[];
  questions: ReadingQuestion[];
}

interface ReadingTestFile {
  test: string;
  blocks: ReadingBlock[];
}

const TESTS = Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, "0"));

function maskPart6Blank(
  line: string,
  showAnswers: boolean,
  revealedMap: Record<string, boolean>
): string {
  return line.replace(/\[(\d{3})\.\s*([^\]]+)\]/g, (full, qNum: string) => {
    if (showAnswers || revealedMap[qNum]) return full;
    return `[${qNum}. _______]`;
  });
}

function getOptionLetter(opt: string, idx: number): string {
  const m = opt.match(/^\(([ABCD])\)/);
  if (m) return m[1];
  return ["A", "B", "C", "D"][idx] ?? "";
}

export default function ReadingPanel() {
  const [selectedTest, setSelectedTest] = useState<string>("05");
  const [partFilter, setPartFilter] = useState<PartFilter>("ALL");
  const [currentId, setCurrentId] = useState<string>("101-105");
  const [data, setData] = useState<ReadingTestFile | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const [panelTab, setPanelTab] = useState<"reading" | "pdf">("reading");
  const [pdfType, setPdfType] = useState<"reading" | "reading_vi">("reading");
  const [localPdfUrl, setLocalPdfUrl] = useState<string>("");

  const [showAnswers, setShowAnswers] = useState<boolean>(false);
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>({});

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/reading/test-${selectedTest}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ReadingTestFile | null) => {
        if (cancelled) return;
        setData(json);
        if (json?.blocks?.length) {
          setCurrentId(json.blocks[0].id);
        }
        setShowAnswers(false);
        setRevealedMap({});
        setSelectedMap({});
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTest]);

  const blocks = useMemo(() => data?.blocks ?? [], [data]);

  const filteredBlocks = useMemo(() => {
    if (partFilter === "ALL") return blocks;
    return blocks.filter((b) => b.part === partFilter);
  }, [blocks, partFilter]);

  const currentBlock = useMemo(
    () => blocks.find((b) => b.id === currentId) ?? filteredBlocks[0] ?? blocks[0] ?? null,
    [blocks, filteredBlocks, currentId]
  );

  const handleSelectBlock = (id: string) => {
    setCurrentId(id);
    setShowAnswers(false);
    setRevealedMap({});
    setSelectedMap({});
    contentScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goRelativeBlock = (delta: number) => {
    if (!filteredBlocks.length) return;
    const idx = filteredBlocks.findIndex((b) => b.id === (currentBlock?.id ?? currentId));
    const nextIdx = idx === -1 ? 0 : idx + delta;
    if (nextIdx >= 0 && nextIdx < filteredBlocks.length) {
      handleSelectBlock(filteredBlocks[nextIdx].id);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (e.code === "KeyO" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        setShowAnswers((v) => !v);
      } else if (e.code === "KeyN" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        goRelativeBlock(1);
      } else if (e.code === "ArrowRight" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        goRelativeBlock(1);
      } else if (e.code === "ArrowLeft" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        goRelativeBlock(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handlePickPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setLocalPdfUrl(url);
    setPanelTab("pdf");
  };

  const currentIdx = filteredBlocks.findIndex((b) => b.id === (currentBlock?.id ?? currentId));

  return (
    <div className="w-full max-w-[1600px] mx-auto p-3 sm:p-5">
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handlePickPdf}
        className="hidden"
      />

      <div className="grid gap-3 sm:gap-5 grid-cols-1 xl:grid-cols-12 xl:grid-rows-[auto_1fr] xl:h-[calc(100vh-2.5rem)] items-stretch">
        {/* Top Control Card */}
        <div className="bg-white rounded-2xl border border-indigo-200 p-3.5 sm:p-4 shadow-sm space-y-3 order-1 xl:order-none xl:col-span-4 xl:row-start-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 mb-1">
                Test {selectedTest} · {currentBlock ? `Part ${currentBlock.part}` : "Reading"}
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {currentBlock ? `Câu ${currentBlock.id.replace("-", "–")}` : "Luyện Đọc (Part 5–7)"}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={selectedTest}
                onChange={(e) => setSelectedTest(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {TESTS.map((t) => (
                  <option key={t} value={t}>
                    Test {t}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => goRelativeBlock(-1)}
                disabled={currentIdx <= 0}
                className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-slate-700"
                title="Cụm trước (←)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => goRelativeBlock(1)}
                disabled={currentIdx === -1 || currentIdx >= filteredBlocks.length - 1}
                className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-slate-700"
                title="Cụm tiếp (→ hoặc N)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "ALL", label: "Tất cả" },
                  { id: "5", label: "Part 5 (101–130)" },
                  { id: "6", label: "Part 6 (131–146)" },
                  { id: "7", label: "Part 7 (147–200)" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPartFilter(p.id);
                    const first =
                      p.id === "ALL" ? blocks[0] : blocks.find((b) => b.part === p.id);
                    if (first) handleSelectBlock(first.id);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition ${
                    partFilter === p.id
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Reading Panel */}
        <div className="order-2 xl:order-none xl:col-span-8 xl:col-start-5 xl:row-start-1 xl:row-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[68vh] min-h-[440px] xl:h-full xl:min-h-0">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPanelTab("reading")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  panelTab === "reading"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Câu hỏi &amp; Bài đọc
              </button>
              <button
                type="button"
                onClick={() => setPanelTab("pdf")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  panelTab === "pdf"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                PDF gốc
              </button>
            </div>

            {panelTab === "reading" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAnswers((v) => !v)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    showAnswers
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100"
                  }`}
                  title="Phím tắt: O"
                >
                  {showAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showAnswers ? "Ẩn đáp án & giải thích" : "Hiện đáp án & giải thích"}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setLocalPdfUrl("");
                    setPdfType("reading");
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    !localPdfUrl && pdfType === "reading"
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Reading.pdf
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLocalPdfUrl("");
                    setPdfType("reading_vi");
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    !localPdfUrl && pdfType === "reading_vi"
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Reading_VI.pdf
                </button>
                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-indigo-600" />
                  Mở PDF từ máy
                </button>
              </div>
            )}
          </div>

          {panelTab === "reading" ? (
            <div ref={contentScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {loading ? (
                <div className="text-sm text-slate-500 py-10 text-center">
                  Đang tải dữ liệu Reading Test {selectedTest}...
                </div>
              ) : currentBlock ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div className="text-sm font-bold text-indigo-700">{currentBlock.header}</div>
                    {showAnswers && (
                      <div className="flex flex-wrap gap-1.5">
                        {currentBlock.questions.map((q) => (
                          <span
                            key={q.num}
                            className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold"
                          >
                            {q.num}: ({q.answer})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Passage for Part 6 & Part 7 */}
                  {currentBlock.passage.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-2.5">
                      <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                        Đoạn văn / Tài liệu
                      </div>
                      {currentBlock.passage.map((line, i) => (
                        <p key={i} className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                          {maskPart6Blank(line, showAnswers, revealedMap)}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Questions List */}
                  <div className="space-y-4">
                    {currentBlock.questions.map((q) => {
                      const chosen = selectedMap[q.num];
                      const isRevealed = showAnswers || Boolean(revealedMap[q.num]);

                      return (
                        <div
                          key={q.num}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-2.5 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                              <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-indigo-50 text-indigo-700 text-xs font-bold">
                                {q.num}
                              </span>
                              {q.prompt}
                            </p>
                            {!showAnswers && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedMap((prev) => ({
                                    ...prev,
                                    [q.num]: !prev[q.num],
                                  }))
                                }
                                className="shrink-0 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                {isRevealed ? "Ẩn" : "Đáp án"}
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {q.options.map((opt, idx) => {
                              const letter = getOptionLetter(opt, idx);
                              const isCorrect = letter === q.answer;
                              const isChosen = chosen === letter;

                              let cls =
                                "border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-indigo-50/60 hover:border-indigo-200";
                              if (isRevealed) {
                                if (isCorrect) {
                                  cls =
                                    "border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold";
                                } else if (isChosen && !isCorrect) {
                                  cls = "border-rose-300 bg-rose-50 text-rose-800";
                                } else {
                                  cls = "border-slate-200 bg-slate-50/40 text-slate-500";
                                }
                              } else if (isChosen) {
                                cls =
                                  "border-indigo-400 bg-indigo-50 text-indigo-900 font-semibold";
                              }

                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() =>
                                    setSelectedMap((prev) => ({ ...prev, [q.num]: letter }))
                                  }
                                  className={`px-3 py-2 rounded-lg border text-left text-xs sm:text-sm transition flex items-center justify-between gap-2 ${cls}`}
                                >
                                  <span>{opt}</span>
                                  {isRevealed && isCorrect && (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  )}
                                  {isRevealed && isChosen && !isCorrect && (
                                    <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {isRevealed && (
                            <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs sm:text-sm text-emerald-950 space-y-1">
                              <div className="font-bold text-emerald-800">
                                Đáp án đúng: ({q.answer})
                              </div>
                              {q.explanation && (
                                <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                                  {q.explanation}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="text-sm text-slate-500 py-10 text-center">
                  Không tìm thấy dữ liệu cho Test {selectedTest}.
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 bg-slate-100">
              <iframe
                key={localPdfUrl || `${selectedTest}-${pdfType}`}
                src={localPdfUrl || `/api/pdf?test=${selectedTest}&type=${pdfType}`}
                className="w-full h-full border-0"
                title={`Test ${selectedTest} ${pdfType}`}
              />
            </div>
          )}
        </div>

        {/* Block Selector List */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-sm flex flex-col gap-3 order-3 xl:order-none xl:col-span-4 xl:col-start-1 xl:row-start-2 xl:min-h-0">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Danh sách câu / bài đọc ({filteredBlocks.length})</span>
            <span className="hidden sm:inline text-slate-400">Phím tắt: ← → chuyển · O đáp án</span>
          </div>
          <div className="max-h-[240px] xl:max-h-none xl:flex-1 xl:min-h-0 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-2">
              {filteredBlocks.map((b) => {
                const active = b.id === (currentBlock?.id ?? currentId);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBlock(b.id)}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      active
                        ? "bg-indigo-50 border-indigo-300 text-indigo-700 shadow-sm"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <div className="text-sm font-bold">Câu {b.id.replace("-", "–")}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      Part {b.part} · {b.questions.length} câu
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
