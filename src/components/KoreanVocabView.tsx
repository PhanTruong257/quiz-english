"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, RotateCcw, Search, Sparkles, Volume2, XCircle } from "lucide-react";
import lesson01Data from "@/data/korean-lesson01.json";

export interface KoreanVocabItem {
  id: string;
  ko: string;
  roman: string;
  vi: string;
  category: string;
}

const ITEMS: KoreanVocabItem[] = lesson01Data.items;

const CATEGORIES = [
  "Tất cả",
  ...Array.from(new Set(ITEMS.map((item) => item.category))),
];

function pickBestKoreanVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const koVoices = voices.filter((v) => v.lang.startsWith("ko"));
  if (!koVoices.length) return null;
  const preferred = [
    "Microsoft SunHi Online (Natural)",
    "Microsoft InJoon Online (Natural)",
    "Google 한국의",
    "Yuna",
  ];
  for (const name of preferred) {
    const found = koVoices.find((v) => v.name.includes(name));
    if (found) return found;
  }
  return koVoices.find((v) => v.localService === false) || koVoices[0];
}

function speakKorean(text: string, rate = 0.88) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  if (synth.paused) synth.resume();

  setTimeout(() => {
    const utter = new SpeechSynthesisUtterance(text);
    const koVoice = pickBestKoreanVoice(synth.getVoices());
    if (koVoice) {
      utter.voice = koVoice;
      utter.lang = koVoice.lang;
    } else {
      utter.lang = "ko-KR";
    }
    utter.rate = rate;
    synth.speak(utter);
  }, 50);
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function KoreanVocabView() {
  const [subTab, setSubTab] = useState<"vocab" | "quiz">("vocab");
  const [category, setCategory] = useState<string>("Tất cả");
  const [search, setSearch] = useState<string>("");
  const [rate, setRate] = useState<number>(0.88);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Quiz state
  const [quizMode, setQuizMode] = useState<"ko_to_vi" | "vi_to_ko">("ko_to_vi");
  const [quizCategory, setQuizCategory] = useState<string>("Tất cả");
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [quizDeck, setQuizDeck] = useState<KoreanVocabItem[]>(() => shuffle(ITEMS));
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [score, setScore] = useState<number>(0);
  const [answeredCount, setAnsweredCount] = useState<number>(0);

  // Warm up voices
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ITEMS.filter((item) => {
      const matchCat = category === "Tất cả" || item.category === category;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        item.ko.toLowerCase().includes(q) ||
        item.roman.toLowerCase().includes(q) ||
        item.vi.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const handlePlay = useCallback(
    (item: KoreanVocabItem) => {
      setActiveId(item.id);
      speakKorean(item.ko, rate);
      setTimeout(() => {
        setActiveId((prev) => (prev === item.id ? null : prev));
      }, 900);
    },
    [rate]
  );

  // Quiz pool
  const quizPool = useMemo(() => {
    if (quizCategory === "Tất cả") return ITEMS;
    return ITEMS.filter((i) => i.category === quizCategory);
  }, [quizCategory]);

  const startNewQuiz = useCallback(
    (cat: string) => {
      const pool = cat === "Tất cả" ? ITEMS : ITEMS.filter((i) => i.category === cat);
      setQuizCategory(cat);
      setQuizDeck(shuffle(pool));
      setQuizIndex(0);
      setSelectedOptionId(null);
      setScore(0);
      setAnsweredCount(0);
    },
    []
  );

  const currentQuestion = quizDeck[quizIndex % quizDeck.length];

  const options = useMemo(() => {
    if (!currentQuestion) return [];
    const distractors = shuffle(
      quizPool.filter((i) => i.id !== currentQuestion.id)
    ).slice(0, 3);
    return shuffle([currentQuestion, ...distractors]);
  }, [currentQuestion, quizPool]);

  // Auto-speak in ko_to_vi mode
  useEffect(() => {
    if (subTab === "quiz" && quizMode === "ko_to_vi" && currentQuestion && !selectedOptionId) {
      speakKorean(currentQuestion.ko, rate);
    }
  }, [subTab, quizMode, currentQuestion, selectedOptionId, rate]);

  const handleSelectOption = (option: KoreanVocabItem) => {
    if (selectedOptionId || !currentQuestion) return;
    setSelectedOptionId(option.id);
    setAnsweredCount((c) => c + 1);
    if (option.id === currentQuestion.id) {
      setScore((s) => s + 1);
    }
    speakKorean(currentQuestion.ko, rate);
  };

  const handleNextQuestion = () => {
    if (quizIndex + 1 >= quizDeck.length) {
      setQuizDeck(shuffle(quizPool));
      setQuizIndex(0);
    } else {
      setQuizIndex((i) => i + 1);
    }
    setSelectedOptionId(null);
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">
              Sơ cấp 1
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {lesson01Data.title}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Tổng hợp {ITEMS.length} từ vựng &amp; biểu hiện (Giáo trình chính + Sách bài tập). Bấm vào từ để nghe phát âm.
          </p>
        </div>

        {/* Sub-tab & Speed */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubTab("vocab")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                subTab === "vocab"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Bảng từ ({ITEMS.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("quiz")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                subTab === "quiz"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Luyện Quiz
            </button>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setRate(0.88)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                rate > 0.75 ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              1.0x
            </button>
            <button
              type="button"
              onClick={() => setRate(0.62)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                rate <= 0.75 ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500"
              }`}
            >
              0.6x Chậm
            </button>
          </div>
        </div>
      </div>

      {subTab === "vocab" ? (
        <div className="space-y-4">
          {/* Filters + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const count =
                  cat === "Tất cả"
                    ? ITEMS.length
                    : ITEMS.filter((i) => i.category === cat).length;
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border ${
                      active
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm từ tiếng Hàn / Việt..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Vocab Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredItems.map((item) => {
              const isActive = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePlay(item)}
                  className={`text-left p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-3 group ${
                    isActive
                      ? "bg-indigo-50 border-indigo-400 ring-2 ring-indigo-200"
                      : "bg-white border-slate-200 hover:border-indigo-300 hover:shadow-sm"
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-lg font-bold text-slate-900">
                        {item.ko}
                      </span>
                      <span className="text-xs font-mono text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                        [{item.roman}]
                      </span>
                    </div>
                    <div className="text-sm text-slate-700 font-medium">
                      {item.vi}
                    </div>
                    <div className="text-[11px] text-slate-400">{item.category}</div>
                  </div>
                  <span
                    className={`p-2 rounded-xl flex-shrink-0 transition ${
                      isActive
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-500 group-hover:bg-indigo-100 group-hover:text-indigo-600"
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* QUIZ VIEW */
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          {/* Quiz Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuizMode("ko_to_vi");
                  setSelectedOptionId(null);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  quizMode === "ko_to_vi"
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                🎧 Nghe / Nhìn Hàn → Chọn Việt
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuizMode("vi_to_ko");
                  setSelectedOptionId(null);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  quizMode === "vi_to_ko"
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                🇻🇳 Nhìn Việt → Chọn Hàn
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={quizCategory}
                onChange={(e) => startNewQuiz(e.target.value)}
                className="text-xs font-semibold border border-slate-200 rounded-xl px-2.5 py-1.5 bg-slate-50 text-slate-700"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <span className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700">
                Đúng: {score}/{answeredCount}
              </span>

              <button
                type="button"
                onClick={() => startNewQuiz(quizCategory)}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
                title="Làm lại từ đầu"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {currentQuestion && (
            <div className="max-w-xl mx-auto space-y-5">
              {/* Question Card */}
              <div className="text-center p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {currentQuestion.category} • Câu {quizIndex + 1}/{quizDeck.length}
                </div>

                {quizMode === "ko_to_vi" ? (
                  <>
                    <div className="text-3xl font-bold text-slate-900">
                      {currentQuestion.ko}
                    </div>
                    <div className="text-sm font-mono text-indigo-600">
                      [{currentQuestion.roman}]
                    </div>
                    <button
                      type="button"
                      onClick={() => speakKorean(currentQuestion.ko, rate)}
                      className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition"
                    >
                      <Volume2 className="w-4 h-4" />
                      Nghe lại
                    </button>
                  </>
                ) : (
                  <div className="text-2xl font-bold text-slate-900 py-2">
                    {currentQuestion.vi}
                  </div>
                )}
              </div>

              {/* Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {options.map((opt) => {
                  const isPicked = selectedOptionId === opt.id;
                  const isCorrect = opt.id === currentQuestion.id;
                  let style =
                    "bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-800";

                  if (selectedOptionId) {
                    if (isCorrect) {
                      style = "bg-emerald-50 border-emerald-500 text-emerald-900";
                    } else if (isPicked) {
                      style = "bg-rose-50 border-rose-500 text-rose-900";
                    } else {
                      style = "bg-slate-50 border-slate-200 text-slate-400";
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(selectedOptionId)}
                      onClick={() => handleSelectOption(opt)}
                      className={`p-4 rounded-xl border text-left transition flex items-center justify-between gap-2 ${style}`}
                    >
                      <div>
                        <div className="font-bold text-base">
                          {quizMode === "ko_to_vi" ? opt.vi : opt.ko}
                        </div>
                        {quizMode === "vi_to_ko" && (
                          <div className="text-xs font-mono text-slate-500 mt-0.5">
                            [{opt.roman}]
                          </div>
                        )}
                      </div>
                      {selectedOptionId && isCorrect && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                      )}
                      {selectedOptionId && isPicked && !isCorrect && (
                        <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOptionId && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition shadow-sm"
                  >
                    Câu tiếp theo →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
