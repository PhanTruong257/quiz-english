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
  Languages,
  XCircle,
} from "lucide-react";

type PartFilter = "ALL" | "5" | "6" | "7";

interface ReadingQuestion {
  num: string;
  promptEn?: string;
  optionsEn?: string[];
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
}

interface ReadingBlock {
  id: string;
  part: "5" | "6" | "7";
  header: string;
  passageEn?: string[];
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

  const [showVi, setShowVi] = useState<boolean>(false);
  const [showAnswers, setShowAnswers] = useState<boolean>(false);
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>({});

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const passageScrollRef = useRef<HTMLDivElement | null>(null);
  const questionsScrollRef = useRef<HTMLDivElement | null>(null);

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
        setShowVi(false);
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
    setShowVi(false);
    setShowAnswers(false);
    setRevealedMap({});
    setSelectedMap({});
    passageScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    questionsScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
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
  const enPassageLines = currentBlock?.passageEn ?? [];
  const viPassageLines = currentBlock?.passage ?? [];
  const hasPassage = Boolean(
    currentBlock && (enPassageLines.length > 0 || viPassageLines.length > 0)
  );

  return (
    <div className="w-full max-w-[1600px] mx-auto p-3 sm:p-5 flex flex-col gap-3 sm:gap-4 lg:h-[calc(100vh-1rem)]">
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handlePickPdf}
        className="hidden"
      />

      {/* Top Navigation & Controls Bar */}
      <div className="bg-white rounded-2xl border border-indigo-200 p-3 sm:p-4 shadow-sm space-y-2.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Title + Test Select + Part Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700">
              Test {selectedTest} · {currentBlock ? `Part ${currentBlock.part}` : "Reading"}
            </span>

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

            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: "ALL", label: "Tất cả" },
                  { id: "5", label: "Part 5" },
                  { id: "6", label: "Part 6" },
                  { id: "7", label: "Part 7" },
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

          {/* Right: Tabs + Dịch TV + Hiện đáp án + Prev/Next */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPanelTab("reading")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  panelTab === "reading"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Bài đọc
              </button>
              <button
                type="button"
                onClick={() => setPanelTab("pdf")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  panelTab === "pdf"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                PDF gốc
              </button>
            </div>

            {panelTab === "reading" ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowVi((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    showVi
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  Dịch TV: {showVi ? "Bật" : "Tắt"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAnswers((v) => !v)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    showAnswers
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100"
                  }`}
                  title="Phím tắt: O"
                >
                  {showAnswers ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  {showAnswers ? "Ẩn đáp án" : "Hiện đáp án"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setLocalPdfUrl("");
                    setPdfType("reading");
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    !localPdfUrl && pdfType === "reading"
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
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
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    !localPdfUrl && pdfType === "reading_vi"
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Reading_VI.pdf
                </button>
                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-indigo-600" />
                  Mở PDF
                </button>
              </>
            )}

            <div className="flex items-center gap-1">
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
        </div>

        {/* Horizontal Strip of Question Blocks */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {filteredBlocks.map((b) => {
            const active = b.id === (currentBlock?.id ?? currentId);
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleSelectBlock(b.id)}
                className={`shrink-0 px-2.5 py-1 rounded-lg border text-xs font-semibold transition ${
                  active
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {b.id.replace("-", "–")}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      {panelTab === "pdf" ? (
        <div className="flex-1 min-h-[70vh] lg:min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <iframe
            key={localPdfUrl || `${selectedTest}-${pdfType}`}
            src={localPdfUrl || `/api/pdf?test=${selectedTest}&type=${pdfType}`}
            className="w-full h-full border-0"
            title={`Test ${selectedTest} ${pdfType}`}
          />
        </div>
      ) : loading ? (
        <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Đang tải dữ liệu Reading Test {selectedTest}...
        </div>
      ) : currentBlock ? (
        <div
          className={`flex-1 min-h-0 grid gap-3 sm:gap-4 ${
            hasPassage ? "grid-cols-1 lg:grid-cols-12" : "grid-cols-1"
          }`}
        >
          {/* Left: Passage / Document (English first, optional Vietnamese translation) */}
          {hasPassage && (
            <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col min-h-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs sm:text-sm font-bold text-indigo-700">
                  {currentBlock.header}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                  {enPassageLines.length > 0 ? "English Passage" : "Bản dịch TV"}
                </span>
              </div>
              <div
                ref={passageScrollRef}
                className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 lg:max-h-none max-h-[45vh]"
              >
                {enPassageLines.length > 0 ? (
                  <div className="space-y-2.5">
                    {enPassageLines.map((line, i) => (
                      <p
                        key={i}
                        className="text-sm sm:text-[15px] text-slate-900 leading-relaxed whitespace-pre-line"
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {viPassageLines.map((line, i) => (
                      <p
                        key={i}
                        className="text-sm sm:text-[15px] text-slate-800 leading-relaxed whitespace-pre-line"
                      >
                        {maskPart6Blank(line, showAnswers, revealedMap)}
                      </p>
                    ))}
                  </div>
                )}

                {showVi && enPassageLines.length > 0 && viPassageLines.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-200 space-y-2.5 bg-indigo-50/40 -mx-4 sm:-mx-5 px-4 sm:px-5 pb-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                      Bản dịch tiếng Việt
                    </div>
                    {viPassageLines.map((line, i) => (
                      <p
                        key={i}
                        className="text-sm text-slate-700 leading-relaxed whitespace-pre-line"
                      >
                        {maskPart6Blank(line, showAnswers, revealedMap)}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Right (or Full-Width for Part 5): Questions & Answers */}
          <div
            className={`${
              hasPassage ? "lg:col-span-6" : "max-w-4xl w-full mx-auto"
            } bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col min-h-0 overflow-hidden`}
          >
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-xs sm:text-sm font-bold text-slate-800">
                {hasPassage ? "Questions & Answers" : currentBlock.header}
              </span>
              {showAnswers ? (
                <div className="flex flex-wrap gap-1">
                  {currentBlock.questions.map((q) => (
                    <span
                      key={q.num}
                      className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold"
                    >
                      {q.num}: ({q.answer})
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  Chọn đáp án hoặc nhấn O để xem giải thích
                </span>
              )}
            </div>

            <div ref={questionsScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {currentBlock.questions.map((q) => {
                const chosen = selectedMap[q.num];
                const isRevealed = showAnswers || Boolean(revealedMap[q.num]);

                const hasEnQ = Boolean(q.promptEn || (q.optionsEn && q.optionsEn.length > 0));
                const displayPrompt = q.promptEn || q.prompt;
                const displayOptions =
                  q.optionsEn && q.optionsEn.length > 0 ? q.optionsEn : q.options;

                return (
                  <div
                    key={q.num}
                    className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 sm:p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                          <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-indigo-100 text-indigo-700 text-xs font-bold">
                            {q.num}
                          </span>
                          {displayPrompt}
                        </p>
                        {showVi && hasEnQ && q.prompt && q.prompt !== displayPrompt && (
                          <p className="text-xs text-slate-600 pl-1">{q.prompt}</p>
                        )}
                      </div>
                      {!showAnswers && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedMap((prev) => ({
                              ...prev,
                              [q.num]: !prev[q.num],
                            }))
                          }
                          className="shrink-0 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          {isRevealed ? "Ẩn" : "Đáp án"}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {displayOptions.map((opt, idx) => {
                        const letter = getOptionLetter(opt, idx);
                        const isCorrect = letter === q.answer;
                        const isChosen = chosen === letter;
                        const viOpt = q.options[idx];

                        let cls =
                          "border-slate-200 bg-white text-slate-700 hover:bg-indigo-50/60 hover:border-indigo-200";
                        if (isRevealed) {
                          if (isCorrect) {
                            cls =
                              "border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold";
                          } else if (isChosen && !isCorrect) {
                            cls = "border-rose-300 bg-rose-50 text-rose-800";
                          } else {
                            cls = "border-slate-200 bg-white/60 text-slate-500";
                          }
                        } else if (isChosen) {
                          cls = "border-indigo-400 bg-indigo-50 text-indigo-900 font-semibold";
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
                            <div>
                              <div>{opt}</div>
                              {showVi &&
                                q.optionsEn &&
                                q.optionsEn.length > 0 &&
                                viOpt &&
                                viOpt !== opt && (
                                  <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                                    {viOpt}
                                  </div>
                                )}
                            </div>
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
                      <div className="rounded-lg bg-emerald-50/80 border border-emerald-200 px-3 py-2 text-xs sm:text-sm text-emerald-950 space-y-1">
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
          </div>
        </div>
      ) : (
        <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Không tìm thấy dữ liệu cho Test {selectedTest}.
        </div>
      )}
    </div>
  );
}
