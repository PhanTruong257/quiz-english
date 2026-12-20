"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Sparkles, Volume2 } from "lucide-react";

interface HangulChar {
  char: string;
  soundChar: string;
  roman: string;
  viHint: string;
  group: "basic_c" | "double_c" | "basic_v" | "compound_v";
}

const HANGUL_DATA: HangulChar[] = [
  // 14 Phụ âm cơ bản
  { char: "ㄱ", soundChar: "가", roman: "g / k", viHint: "g / k nhẹ", group: "basic_c" },
  { char: "ㄴ", soundChar: "나", roman: "n", viHint: "n", group: "basic_c" },
  { char: "ㄷ", soundChar: "다", roman: "d / t", viHint: "đ / t nhẹ", group: "basic_c" },
  { char: "ㄹ", soundChar: "라", roman: "r / l", viHint: "r / l", group: "basic_c" },
  { char: "ㅁ", soundChar: "마", roman: "m", viHint: "m", group: "basic_c" },
  { char: "ㅂ", soundChar: "바", roman: "b / p", viHint: "b / p nhẹ", group: "basic_c" },
  { char: "ㅅ", soundChar: "사", roman: "s / sh", viHint: "x / s", group: "basic_c" },
  { char: "ㅇ", soundChar: "아", roman: "ng / âm câm", viHint: "câm ở đầu, ng ở cuối", group: "basic_c" },
  { char: "ㅈ", soundChar: "자", roman: "j", viHint: "ch nhẹ", group: "basic_c" },
  { char: "ㅊ", soundChar: "차", roman: "ch", viHint: "ch bật hơi", group: "basic_c" },
  { char: "ㅋ", soundChar: "카", roman: "k", viHint: "kh bật hơi", group: "basic_c" },
  { char: "ㅌ", soundChar: "타", roman: "t", viHint: "th bật hơi", group: "basic_c" },
  { char: "ㅍ", soundChar: "파", roman: "p", viHint: "ph bật hơi", group: "basic_c" },
  { char: "ㅎ", soundChar: "하", roman: "h", viHint: "h", group: "basic_c" },
  // 5 Phụ âm căng
  { char: "ㄲ", soundChar: "까", roman: "kk", viHint: "c căng", group: "double_c" },
  { char: "ㄸ", soundChar: "따", roman: "tt", viHint: "t căng", group: "double_c" },
  { char: "ㅃ", soundChar: "빠", roman: "pp", viHint: "p căng", group: "double_c" },
  { char: "ㅆ", soundChar: "싸", roman: "ss", viHint: "x căng", group: "double_c" },
  { char: "ㅉ", soundChar: "짜", roman: "jj", viHint: "ch căng", group: "double_c" },
  // 10 Nguyên âm cơ bản
  { char: "ㅏ", soundChar: "아", roman: "a", viHint: "a", group: "basic_v" },
  { char: "ㅑ", soundChar: "야", roman: "ya", viHint: "ia / ya", group: "basic_v" },
  { char: "ㅓ", soundChar: "어", roman: "eo", viHint: "ơ", group: "basic_v" },
  { char: "ㅕ", soundChar: "여", roman: "yeo", viHint: "iơ / yơ", group: "basic_v" },
  { char: "ㅗ", soundChar: "오", roman: "o", viHint: "ô", group: "basic_v" },
  { char: "ㅛ", soundChar: "요", roman: "yo", viHint: "iô / yô", group: "basic_v" },
  { char: "ㅜ", soundChar: "우", roman: "u", viHint: "u", group: "basic_v" },
  { char: "ㅠ", soundChar: "유", roman: "yu", viHint: "iu / yu", group: "basic_v" },
  { char: "ㅡ", soundChar: "으", roman: "eu", viHint: "ư", group: "basic_v" },
  { char: "ㅣ", soundChar: "이", roman: "i", viHint: "i", group: "basic_v" },
  // 11 Nguyên âm ghép
  { char: "ㅐ", soundChar: "애", roman: "ae", viHint: "e", group: "compound_v" },
  { char: "ㅒ", soundChar: "얘", roman: "yae", viHint: "ye", group: "compound_v" },
  { char: "ㅔ", soundChar: "에", roman: "e", viHint: "ê", group: "compound_v" },
  { char: "ㅖ", soundChar: "예", roman: "ye", viHint: "yê", group: "compound_v" },
  { char: "ㅘ", soundChar: "와", roman: "wa", viHint: "oa", group: "compound_v" },
  { char: "ㅙ", soundChar: "왜", roman: "wae", viHint: "oe", group: "compound_v" },
  { char: "ㅚ", soundChar: "외", roman: "oe", viHint: "uê / oê", group: "compound_v" },
  { char: "ㅝ", soundChar: "워", roman: "wo", viHint: "uơ", group: "compound_v" },
  { char: "ㅞ", soundChar: "웨", roman: "we", viHint: "uê", group: "compound_v" },
  { char: "ㅟ", soundChar: "위", roman: "wi", viHint: "uy", group: "compound_v" },
  { char: "ㅢ", soundChar: "의", roman: "ui", viHint: "ưi", group: "compound_v" },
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

let activeKoUtterance: SpeechSynthesisUtterance | null = null;

function speakKorean(text: string) {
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
    utter.rate = 0.88;
    utter.onend = () => {
      activeKoUtterance = null;
    };
    utter.onerror = () => {
      activeKoUtterance = null;
    };
    activeKoUtterance = utter;
    synth.speak(utter);
  }, 60);
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type QuizScope = "ALL" | HangulChar["group"];

export default function HangulPracticeView() {
  const [subTab, setSubTab] = useState<"chart" | "quiz">("chart");
  const [quizMode, setQuizMode] = useState<"listen_then_pick" | "see_then_hear">("see_then_hear");
  const [quizScope, setQuizScope] = useState<QuizScope>("ALL");
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [sessionSeed, setSessionSeed] = useState(0);

  const quizPool = useMemo(() => {
    const filtered = HANGUL_DATA.filter((item) => {
      if (quizScope === "ALL") return true;
      return item.group === quizScope;
    });
    return shuffle(filtered);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizScope, sessionSeed]);

  const current = quizPool[quizIdx];

  useEffect(() => {
    if (subTab === "quiz" && quizMode === "listen_then_pick" && current && selectedIdx === null) {
      const t = setTimeout(() => speakKorean(current.soundChar), 120);
      return () => clearTimeout(t);
    }
  }, [subTab, quizMode, current, selectedIdx]);

  const options = useMemo(() => {
    if (!current) return [];
    const sameGroup = HANGUL_DATA.filter((x) => x.char !== current.char && x.group === current.group);
    const others = shuffle(sameGroup.length >= 3 ? sameGroup : HANGUL_DATA.filter((x) => x.char !== current.char)).slice(0, 3);
    return shuffle([current, ...others]);
  }, [current]);

  const startNewQuiz = useCallback((scope: QuizScope) => {
    setQuizScope(scope);
    setQuizIdx(0);
    setSelectedIdx(null);
    setScore(0);
    setSessionSeed((s) => s + 1);
  }, []);

  const handleChoose = (idx: number) => {
    if (selectedIdx !== null || !current) return;
    setSelectedIdx(idx);
    if (options[idx]?.char === current.char) {
      setScore((s) => s + 1);
    }
    speakKorean(current.soundChar);
  };

  const handleNext = () => {
    setSelectedIdx(null);
    if (quizIdx + 1 >= quizPool.length) {
      setQuizIdx(0);
      setScore(0);
      setSessionSeed((s) => s + 1);
    } else {
      setQuizIdx((i) => i + 1);
    }
  };

  const sections: { title: string; group: HangulChar["group"] }[] = [
    { title: "14 Phụ âm cơ bản", group: "basic_c" },
    { title: "5 Phụ âm căng", group: "double_c" },
    { title: "10 Nguyên âm cơ bản", group: "basic_v" },
    { title: "11 Nguyên âm ghép", group: "compound_v" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 pb-20 sm:px-4 sm:py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            Bảng chữ cái Tiếng Hàn (Hangul)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            40 chữ cái chuẩn • Bấm vào từng chữ để nghe phát âm tiếng Hàn
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setSubTab("chart")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              subTab === "chart" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <BookOpen className="h-4 w-4" /> Bảng chữ cái (40)
          </button>
          <button
            type="button"
            onClick={() => setSubTab("quiz")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              subTab === "quiz" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Sparkles className="h-4 w-4" /> Luyện Quiz
          </button>
        </div>
      </div>

      {subTab === "chart" ? (
        <div className="space-y-6">
          {sections.map((sec) => {
            const list = HANGUL_DATA.filter((x) => x.group === sec.group);
            return (
              <section key={sec.group} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-bold text-slate-800">{sec.title}</h2>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-7">
                  {list.map((item) => (
                    <button
                      key={item.char}
                      type="button"
                      onClick={() => speakKorean(item.soundChar)}
                      className="group flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center transition hover:border-indigo-400 hover:bg-indigo-50/50 active:scale-[0.98]"
                    >
                      <span className="text-3xl font-extrabold text-slate-900 group-hover:text-indigo-700">
                        {item.char}
                      </span>
                      <span className="mt-1 text-xs font-bold text-indigo-600">{item.roman}</span>
                      <span className="mt-0.5 text-[11px] text-slate-500">{item.viHint}</span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setQuizMode("see_then_hear");
                  startNewQuiz(quizScope);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  quizMode === "see_then_hear"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Nhìn chữ → Chọn xong nghe
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuizMode("listen_then_pick");
                  startNewQuiz(quizScope);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  quizMode === "listen_then_pick"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Nghe → Chọn chữ
              </button>
            </div>
            <div className="text-xs font-semibold text-slate-600">
              Câu {quizIdx + 1}/{quizPool.length} • Đúng: <span className="text-emerald-600">{score}</span>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "ALL", label: "Tất cả (40)" },
                  { id: "basic_c", label: "Phụ âm cơ bản (14)" },
                  { id: "double_c", label: "Phụ âm căng (5)" },
                  { id: "basic_v", label: "Nguyên âm cơ bản (10)" },
                  { id: "compound_v", label: "Nguyên âm ghép (11)" },
                ] as const
              ).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => startNewQuiz(sc.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    quizScope === sc.id
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {current && (
            <div>
              <div className="mb-5 flex flex-col items-center rounded-2xl bg-slate-50 py-6">
                {quizMode === "listen_then_pick" && selectedIdx === null ? (
                  <button
                    type="button"
                    onClick={() => speakKorean(current.soundChar)}
                    className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-4 text-base font-bold text-white shadow-md hover:bg-indigo-700 active:scale-[0.98]"
                  >
                    <Volume2 className="h-6 w-6" /> Bấm để nghe lại
                  </button>
                ) : (
                  <>
                    <div className="text-6xl font-extrabold text-slate-900">{current.char}</div>
                    {selectedIdx !== null && (
                      <>
                        <div className="mt-1 text-sm font-bold text-indigo-600">
                          {current.roman} ({current.viHint})
                        </div>
                        <button
                          type="button"
                          onClick={() => speakKorean(current.soundChar)}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600"
                        >
                          <Volume2 className="h-4 w-4" /> Nghe phát âm
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {options.map((opt, idx) => {
                  const isChosen = selectedIdx === idx;
                  const isRight = opt.char === current.char;
                  let cls = "border-slate-200 bg-white hover:border-indigo-300";
                  if (selectedIdx !== null) {
                    if (isRight) cls = "border-emerald-500 bg-emerald-50 text-emerald-800";
                    else if (isChosen) cls = "border-rose-400 bg-rose-50 text-rose-800";
                    else cls = "border-slate-100 bg-slate-50 text-slate-400";
                  }
                  return (
                    <button
                      key={opt.char}
                      type="button"
                      disabled={selectedIdx !== null}
                      onClick={() => handleChoose(idx)}
                      className={`rounded-xl border-2 p-3 text-center transition ${cls}`}
                    >
                      {quizMode === "listen_then_pick" ? (
                        <>
                          <div className="text-3xl font-extrabold">{opt.char}</div>
                          {selectedIdx !== null && (
                            <div className="mt-1 text-xs opacity-80">
                              {opt.roman} ({opt.viHint})
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          <div className="text-base font-bold">{opt.roman}</div>
                          <div className="text-xs opacity-80">{opt.viHint}</div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedIdx !== null && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    {quizIdx + 1 >= quizPool.length ? "Làm lại từ đầu ↻" : "Câu tiếp →"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
