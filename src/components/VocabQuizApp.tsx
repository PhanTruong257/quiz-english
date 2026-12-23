"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  XCircle,
} from "lucide-react";
import type {
  MasteryFilter,
  ProgressMap,
  QuizMode,
  VocabDataset,
  VocabItem,
} from "@/types/vocab";

const STORAGE_KEY = "toeic_ets2026_test1_progress_v1";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function parseNotesWithSynAnt(notes?: string) {
  if (!notes) return { syn: "", ant: "", cleanNotes: "" };
  const lines = notes.split(/\r?\n/);
  let syn = "";
  let ant = "";
  const rest: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(Syn|Ant)\s*:/i.test(trimmed)) {
      const parts = trimmed.split("|").map((p) => p.trim());
      for (const p of parts) {
        if (/^Syn\s*:/i.test(p)) syn = p.replace(/^Syn\s*:\s*/i, "").trim();
        else if (/^Ant\s*:/i.test(p)) ant = p.replace(/^Ant\s*:\s*/i, "").trim();
      }
    } else {
      rest.push(line);
    }
  }
  return { syn, ant, cleanNotes: rest.join("\n").trim() };
}

function extractExampleSentence(notes?: string): string {
  if (!notes) return "";
  const match = notes.match(/^Ex:\s*(.+)$/im);
  return match ? match[1].trim() : "";
}

function sanitizeMeaningForQuiz(meaning: string, term: string): string {
  const termWords = term
    .toLowerCase()
    .replace(/\[.*?\]|\(.*?\)/g, "")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  let out = meaning.replace(/\(\s*`[^)]*`\s*\)/g, "").replace(/`[^`]+`/g, "");
  out = out.replace(/\(([^)]+)\)/g, (full, inner: string) => {
    const tokens = inner.toLowerCase().split(/[^a-z]+/).filter(Boolean);
    if (termWords.some((tw) => tokens.includes(tw))) return "";
    if (/[=]/.test(inner)) return "";
    const firstWord = inner.trim().split(/\s+/)[0] || "";
    if (
      /\b(v-ing|to v|sb|sth|with|from)\b/i.test(inner) &&
      !/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(firstWord)
    ) {
      return "";
    }
    return full;
  });
  return out
    .replace(/\s+,/g, ",")
    .replace(/\s{2,}/g, " ")
    .replace(/,\s*$/g, "")
    .trim();
}

function stripExampleLine(notes?: string): string {
  if (!notes) return "";
  return notes
    .split(/\r?\n/)
    .filter((line) => !/^Ex:\s*/i.test(line.trim()))
    .join("\n")
    .trim();
}

function normalizeDictationTokens(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

function evaluateDailyDictation(expected: string, userInput: string) {
  const rawWords = expected.trim().split(/\s+/).filter(Boolean);
  const expNorm = rawWords.map((w) => normalizeDictationTokens(w).join(" "));
  const usrNorm = normalizeDictationTokens(userInput);
  const endsWithSpace = /\s$/.test(userInput);

  let matchedPrefix = 0;
  while (
    matchedPrefix < expNorm.length &&
    matchedPrefix < usrNorm.length &&
    usrNorm[matchedPrefix] === expNorm[matchedPrefix]
  ) {
    matchedPrefix++;
  }
  const allCorrect =
    expNorm.length > 0 &&
    matchedPrefix === expNorm.length &&
    usrNorm.length === expNorm.length;

  return { rawWords, expNorm, usrNorm, endsWithSpace, matchedPrefix, allCorrect };
}

let activeUtterance: SpeechSynthesisUtterance | null = null;
let preferredVoiceName = "";
let pendingSpeakTimer: ReturnType<typeof setTimeout> | null = null;
let pendingDelayTimer: ReturnType<typeof setTimeout> | null = null;

function cancelAllSpeech() {
  if (pendingDelayTimer) {
    clearTimeout(pendingDelayTimer);
    pendingDelayTimer = null;
  }
  if (pendingSpeakTimer) {
    clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  activeUtterance = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function pickBestEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  if (preferredVoiceName) {
    const manual = voices.find((v) => v.name === preferredVoiceName);
    if (manual) return manual;
  }
  const preferredNames = [
    "Microsoft Aria Online (Natural)",
    "Microsoft Jenny Online (Natural)",
    "Microsoft Guy Online (Natural)",
    "Google US English",
    "Google UK English Female",
    "Samantha",
    "Alex",
  ];
  for (const name of preferredNames) {
    const found = voices.find((v) => v.name.includes(name));
    if (found) return found;
  }
  return (
    voices.find((v) => v.lang === "en-US" && v.localService === false) ||
    voices.find((v) => v.lang === "en-US") ||
    voices.find((v) => v.lang.startsWith("en")) ||
    null
  );
}

function speakWord(term?: string, rate = 0.92, delayMs = 0) {
  cancelAllSpeech();
  if (!term || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = term.replace(/\[.*?\]/g, "").replace(/\s*\([^)]*\)/g, "").trim();
  if (!clean) return;

  const runSpeak = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    pendingSpeakTimer = setTimeout(() => {
      pendingSpeakTimer = null;
      const utter = new SpeechSynthesisUtterance(clean);
      const voice = pickBestEnglishVoice(synth.getVoices());
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = "en-US";
      }
      utter.rate = rate;
      utter.onend = () => {
        activeUtterance = null;
      };
      activeUtterance = utter;
      synth.speak(utter);
    }, 40);
  };

  if (delayMs > 0) {
    pendingDelayTimer = setTimeout(() => {
      pendingDelayTimer = null;
      runSpeak();
    }, delayMs);
  } else {
    runSpeak();
  }
}

let sharedAudioCtx: AudioContext | null = null;

function playFeedbackSound(isCorrect: boolean) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume();
    }
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    if (isCorrect) {
      // Cheerful "ting-ting!" ascending bell chime (C6 -> E6)
      [
        { freq: 1046.5, start: 0, dur: 0.14 },
        { freq: 1318.5, start: 0.09, dur: 0.24 },
      ].forEach(({ freq, start, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(0.22, now + start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur);
      });
    } else {
      // Gentle low descending error tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.24, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch {
    // ignore audio errors
  }
}

interface Props {
  dataset: VocabDataset;
  storageKey?: string;
}

export default function VocabQuizApp({ dataset, storageKey = STORAGE_KEY }: Props) {
  const allItems = dataset.items;
  const meta = dataset.meta;

  const [tab, setTab] = useState<"quiz" | "browse">("quiz");
  const [view, setView] = useState<"setup" | "running" | "summary">("setup");

  const [mode, setMode] = useState<QuizMode>("en2vi");
  const [partFilter, setPartFilter] = useState<string>("ALL");
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]);
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>("ALL");
  const [limit, setLimit] = useState<string>("30");

  const [progress, setProgress] = useState<ProgressMap>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setProgress(JSON.parse(saved) as ProgressMap);
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const saveProgress = useCallback((next: ProgressMap) => {
    setProgress(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const recordResult = useCallback((stt: number, isCorrect: boolean) => {
    setProgress((prev) => {
      const cur = prev[stt] || {
        correct: 0,
        wrong: 0,
        lastResult: isCorrect ? "correct" : "wrong",
        updatedAt: Date.now(),
      };
      const next: ProgressMap = {
        ...prev,
        [stt]: {
          correct: cur.correct + (isCorrect ? 1 : 0),
          wrong: cur.wrong + (isCorrect ? 0 : 1),
          lastResult: isCorrect ? "correct" : "wrong",
          updatedAt: Date.now(),
        },
      };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [storageKey]);

  const [sessionItems, setSessionItems] = useState<VocabItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [options, setOptions] = useState<VocabItem[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [fcFlipped, setFcFlipped] = useState(false);
  const [correctItems, setCorrectItems] = useState<VocabItem[]>([]);
  const [wrongItems, setWrongItems] = useState<VocabItem[]>([]);
  const [streak, setStreak] = useState(0);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [autoSpeakExample, setAutoSpeakExample] = useState(true);
  const [dictationEnabled, setDictationEnabled] = useState(true);
  const [dictationInput, setDictationInput] = useState("");
  const [dictationChecked, setDictationChecked] = useState(false);
  const [dictationRevealedCount, setDictationRevealedCount] = useState(0);
  const [dictationAttempted, setDictationAttempted] = useState(false);
  const dictationRef = useRef<HTMLTextAreaElement | null>(null);
  const ctrlComboRef = useRef(false);
  const [enVoices, setEnVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState("");

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const saved = window.localStorage.getItem("toeic_vocab_voice_v1") || "";
    if (saved) {
      setSelectedVoiceName(saved);
      preferredVoiceName = saved;
    }
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      const list = synth.getVoices().filter((v) => v.lang.startsWith("en"));
      setEnVoices(list);
    };
    loadVoices();
    synth.onvoiceschanged = loadVoices;
    return () => {
      synth.onvoiceschanged = null;
    };
  }, []);
  const [startTime, setStartTime] = useState(0);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [copyMsg, setCopyMsg] = useState("");

  const [searchText, setSearchText] = useState("");
  const [browsePart, setBrowsePart] = useState("ALL");
  const [browseLevel, setBrowseLevel] = useState("ALL");

  const levelCounts = useMemo(() => {
    const counts: Record<string, number> = { B1: 0, B2: 0, C1: 0, C2: 0 };
    for (const item of allItems) {
      for (const lv of ["B1", "B2", "C1", "C2"]) {
        if (item.level.includes(lv)) counts[lv]++;
      }
    }
    return counts;
  }, [allItems]);

  const toggleLevel = useCallback((lv: string) => {
    setSelectedLevels((prev) =>
      prev.includes(lv) ? prev.filter((x) => x !== lv) : [...prev, lv]
    );
  }, []);

  const parts = useMemo(
    () => [...new Set(allItems.map((x) => x.part).filter(Boolean))].sort(),
    [allItems]
  );

  const statsOverview = useMemo(() => {
    let practiced = 0;
    let mastered = 0;
    let needReview = 0;
    for (const item of allItems) {
      const p = progress[item.stt];
      if (!p) continue;
      practiced++;
      if (p.lastResult === "correct" && p.correct >= 1) mastered++;
      if (p.lastResult === "wrong") needReview++;
    }
    return { practiced, mastered, needReview };
  }, [allItems, progress]);

  const filteredPool = useMemo(() => {
    return allItems.filter((item) => {
      if (partFilter !== "ALL" && item.part !== partFilter) return false;
      if (
        selectedLevels.length > 0 &&
        !selectedLevels.some((lv) => item.level.includes(lv))
      ) {
        return false;
      }
      const p = progress[item.stt];
      if (masteryFilter === "UNLEARNED") {
        if (p) return false;
      } else if (masteryFilter === "WEAK") {
        if (!p || (p.lastResult === "correct" && p.correct >= 2)) return false;
      } else if (masteryFilter === "NEW_OR_WEAK") {
        if (p && p.lastResult === "correct" && p.correct >= 2) return false;
      } else if (masteryFilter === "WRONG_BEFORE") {
        if (!p || p.wrong === 0) return false;
      } else if (masteryFilter === "MASTERED") {
        if (!p || p.lastResult !== "correct") return false;
      }
      return true;
    });
  }, [allItems, partFilter, selectedLevels, masteryFilter, progress]);

  const buildOptions = useCallback(
    (target: VocabItem) => {
      const samePos = allItems.filter((x) => x.stt !== target.stt && x.pos === target.pos);
      const others = allItems.filter((x) => x.stt !== target.stt && x.pos !== target.pos);
      const distractors = [...shuffle(samePos), ...shuffle(others)].slice(0, 3);
      return shuffle([target, ...distractors]);
    },
    [allItems]
  );

  const startSession = useCallback(
    (pool: VocabItem[], isRetry = false) => {
      const shuffled = shuffle(pool);
      const picked =
        isRetry || limit === "ALL" ? shuffled : shuffled.slice(0, Number(limit));
      if (picked.length === 0) return;

      setSessionItems(picked);
      setCurrentIdx(0);
      setOptions(buildOptions(picked[0]));
      setSelectedIdx(null);
      setFcFlipped(false);
      setDictationInput("");
      setDictationChecked(false);
      setDictationRevealedCount(0);
      setDictationAttempted(false);
      setCorrectItems([]);
      setWrongItems([]);
      setStreak(0);
      setStartTime(Date.now());
      setCopyMsg("");
      setView("running");
    },
    [limit, buildOptions]
  );

  const currentItem = sessionItems[currentIdx];

  useEffect(() => {
    if (
      tab === "quiz" &&
      view === "running" &&
      autoSpeak &&
      currentItem &&
      (mode === "en2vi" || mode === "flashcard")
    ) {
      speakWord(currentItem.term);
    }
  }, [tab, view, autoSpeak, currentItem, mode]);

  const handleSelectOption = useCallback(
    (idx: number) => {
      if (selectedIdx !== null || !currentItem) return;
      setSelectedIdx(idx);
      const isCorrect = options[idx]?.stt === currentItem.stt;
      recordResult(currentItem.stt, isCorrect);
      if (autoSpeak) playFeedbackSound(isCorrect);

      if (isCorrect) {
        setCorrectItems((prev) => [...prev, currentItem]);
        setStreak((s) => s + 1);
      } else {
        setWrongItems((prev) => [...prev, currentItem]);
        setStreak(0);
      }
      const ex = extractExampleSentence(currentItem.notes);
      if (mode === "vi2en") {
        speakWord(currentItem.term, 0.92, autoSpeak ? 240 : 0);
      } else if (autoSpeak && autoSpeakExample && ex) {
        speakWord(ex, 0.92, 320);
      }
    },
    [selectedIdx, currentItem, options, recordResult, mode, autoSpeak, autoSpeakExample]
  );

  const goNext = useCallback(() => {
    cancelAllSpeech();
    const next = currentIdx + 1;
    if (next >= sessionItems.length) {
      setElapsedSecs(Math.max(1, Math.round((Date.now() - startTime) / 1000)));
      setView("summary");
      return;
    }
    setCurrentIdx(next);
    setOptions(buildOptions(sessionItems[next]));
    setSelectedIdx(null);
    setFcFlipped(false);
    setDictationInput("");
    setDictationChecked(false);
    setDictationRevealedCount(0);
    setDictationAttempted(false);
  }, [currentIdx, sessionItems, startTime, buildOptions]);

  const handleFlashcardJudge = useCallback(
    (isCorrect: boolean) => {
      if (!currentItem) return;
      recordResult(currentItem.stt, isCorrect);
      if (isCorrect) {
        setCorrectItems((prev) => [...prev, currentItem]);
        setStreak((s) => s + 1);
      } else {
        setWrongItems((prev) => [...prev, currentItem]);
        setStreak(0);
      }
      goNext();
    },
    [currentItem, recordResult, goNext]
  );

  useEffect(() => {
    if (
      tab === "quiz" &&
      view === "running" &&
      selectedIdx !== null &&
      dictationEnabled &&
      !dictationChecked &&
      currentItem &&
      extractExampleSentence(currentItem.notes)
    ) {
      const t = setTimeout(() => dictationRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [tab, view, selectedIdx, dictationEnabled, dictationChecked, currentItem]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Control") {
        if (!e.repeat) ctrlComboRef.current = false;
        return;
      }
      if (e.ctrlKey) {
        ctrlComboRef.current = true;
      }
      if (tab !== "quiz" || view !== "running" || !currentItem) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      if (mode === "flashcard") {
        if (e.code === "Space") {
          e.preventDefault();
          setFcFlipped((v) => !v);
        } else if (e.code === "KeyR" || e.key.toLowerCase() === "r") {
          e.preventDefault();
          speakWord(currentItem.term);
        }
        return;
      }

      if (selectedIdx === null && ["1", "2", "3", "4"].includes(e.key)) {
        handleSelectOption(Number(e.key) - 1);
      } else if (selectedIdx !== null && (e.key === "Enter" || e.code === "Space")) {
        const hasPendingDictation =
          dictationEnabled && !dictationChecked && Boolean(extractExampleSentence(currentItem.notes));
        if (!hasPendingDictation) {
          e.preventDefault();
          goNext();
        }
      } else if (e.code === "KeyR" || e.key.toLowerCase() === "r") {
        e.preventDefault();
        speakWord(currentItem.term);
      } else if (e.code === "KeyE" || e.key.toLowerCase() === "e") {
        const ex = extractExampleSentence(currentItem.notes);
        if (ex) {
          e.preventDefault();
          speakWord(ex);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Control" || ctrlComboRef.current) return;
      if (tab !== "quiz" || view !== "running" || !currentItem) return;
      if (selectedIdx !== null && dictationEnabled) {
        const ex = extractExampleSentence(currentItem.notes);
        if (ex) {
          e.preventDefault();
          speakWord(ex, 0.92);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [tab, view, currentItem, mode, selectedIdx, dictationEnabled, dictationChecked, handleSelectOption, goNext]);

  const browseItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allItems.filter((item) => {
      if (browsePart !== "ALL" && item.part !== browsePart) return false;
      if (browseLevel !== "ALL" && !item.level.includes(browseLevel)) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.meaning_vi.toLowerCase().includes(q) ||
        String(item.stt).includes(q)
      );
    });
  }, [allItems, searchText, browsePart, browseLevel]);

  return (
    <div className={`mx-auto px-3 py-4 pb-28 sm:px-4 sm:py-6 sm:pb-16 ${tab === "browse" ? "max-w-7xl" : view === "running" && mode !== "flashcard" ? "max-w-6xl" : "max-w-3xl"}`}>
      {/* Header */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            TOEIC Vocab Quiz — {(meta.sheet || "ETS 2026").replace("ETS-2026 - ", "ETS 2026 ")}
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            {meta.sheet} • {allItems.length} từ cần ôn (FALSE) / {meta.totalInSheet} từ • Cập nhật{" "}
            {meta.updatedAt}
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => setTab("quiz")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              tab === "quiz"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Làm Quiz
          </button>
          <button
            onClick={() => setTab("browse")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              tab === "browse"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Tra cứu ({allItems.length})
          </button>
        </div>
      </header>

      {/* BROWSE TAB */}
      {tab === "browse" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/60">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Tìm theo từ tiếng Anh, nghĩa tiếng Việt hoặc STT..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={browsePart}
              onChange={(e) => setBrowsePart(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">Tất cả Part</option>
              {parts.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={browseLevel}
              onChange={(e) => setBrowseLevel(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">Tất cả Level</option>
              {["B1", "B2", "C1", "C2"].map((lv) => (
                <option key={lv} value={lv}>
                  {lv} ({levelCounts[lv]})
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3 text-xs font-medium text-slate-500">
            Hiển thị {browseItems.length} từ
          </div>

          <div className="max-h-[68vh] overflow-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[960px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 shadow-sm">
                <tr>
                  <th className="border-b border-r border-slate-200 px-2.5 py-2.5 font-semibold w-12 text-center">STT</th>
                  <th className="border-b border-r border-slate-200 px-3 py-2.5 font-semibold min-w-[160px]">Từ vựng / Cấu trúc</th>
                  <th className="border-b border-r border-slate-200 px-3 py-2.5 font-semibold min-w-[120px]">IPA</th>
                  <th className="border-b border-r border-slate-200 px-2.5 py-2.5 font-semibold w-24">Loại từ</th>
                  <th className="border-b border-r border-slate-200 px-2 py-2.5 font-semibold w-16 text-center">Level</th>
                  <th className="border-b border-r border-slate-200 px-3 py-2.5 font-semibold min-w-[180px]">Nghĩa tiếng Việt</th>
                  <th className="border-b border-r border-slate-200 px-3 py-2.5 font-semibold min-w-[260px]">Ghi chú / Ví dụ</th>
                  <th className="border-b border-r border-slate-200 px-2.5 py-2.5 font-semibold w-20 text-center">Part</th>
                  <th className="border-b border-slate-200 px-2 py-2.5 font-semibold w-16 text-center">Câu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {browseItems.map((item) => {
                  const p = progress[item.stt];
                  return (
                    <tr
                      key={item.stt}
                      className="hover:bg-indigo-50/40 transition-colors align-top"
                    >
                      <td className="border-r border-slate-200 px-2.5 py-2 text-center font-medium text-slate-500">
                        {item.stt}
                      </td>
                      <td className="border-r border-slate-200 px-3 py-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-bold text-slate-900 text-sm">{item.term}</span>
                          <button
                            onClick={() => speakWord(item.term)}
                            className="rounded border border-slate-200 bg-slate-50 p-1 text-slate-500 hover:border-indigo-400 hover:text-indigo-600 flex-shrink-0"
                            title="Nghe phát âm"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {p && (
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              p.lastResult === "correct"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {p.lastResult === "correct" ? "Đã đúng" : "Từng sai"}
                          </span>
                        )}
                      </td>
                      <td className="border-r border-slate-200 px-3 py-2 font-medium text-indigo-600">
                        {item.ipa}
                      </td>
                      <td className="border-r border-slate-200 px-2.5 py-2 text-slate-600">
                        {item.pos}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center">
                        <span className="inline-block rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700">
                          {item.level}
                        </span>
                      </td>
                      <td className="border-r border-slate-200 px-3 py-2 font-medium text-emerald-700">
                        {item.meaning_vi}
                      </td>
                      <td className="border-r border-slate-200 px-3 py-2 whitespace-pre-line text-slate-600 leading-relaxed">
                        {item.notes}
                      </td>
                      <td className="border-r border-slate-200 px-2.5 py-2 text-center text-slate-600">
                        {item.part}
                      </td>
                      <td className="px-2 py-2 text-center text-slate-600">
                        {item.question}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* QUIZ TAB - SETUP */}
      {tab === "quiz" && view === "setup" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-sm">
              <div className="text-xl font-extrabold text-indigo-600">
                {statsOverview.practiced}/{allItems.length}
              </div>
              <div className="text-xs font-medium text-slate-500">Từ đã ôn</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-sm">
              <div className="text-xl font-extrabold text-emerald-600">
                {statsOverview.mastered}
              </div>
              <div className="text-xs font-medium text-slate-500">Lần gần nhất đúng</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-sm">
              <div className="text-xl font-extrabold text-rose-600">
                {statsOverview.needReview}
              </div>
              <div className="text-xs font-medium text-slate-500">Lần gần nhất sai</div>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/60">
            <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              1. Chọn chế độ kiểm tra
            </div>
            <div className="mb-6 grid gap-3 sm:grid-cols-3">
              {[
                {
                  id: "en2vi" as QuizMode,
                  title: "Anh → Việt",
                  desc: "Nhìn từ tiếng Anh, chọn đúng nghĩa tiếng Việt",
                },
                {
                  id: "vi2en" as QuizMode,
                  title: "Việt → Anh",
                  desc: "Nhìn nghĩa tiếng Việt, chọn đúng từ tiếng Anh",
                },
                {
                  id: "flashcard" as QuizMode,
                  title: "Flashcard",
                  desc: "Lật thẻ xem nghĩa, IPA, ví dụ & tự chấm",
                },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`rounded-xl border-2 p-3.5 text-left transition ${
                    mode === m.id
                      ? "border-indigo-600 bg-indigo-50/70"
                      : "border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-white"
                  }`}
                >
                  <div className="font-bold text-slate-900">{m.title}</div>
                  <div className="mt-1 text-xs text-slate-500">{m.desc}</div>
                </button>
              ))}
            </div>

            <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              2. Chọn Level muốn luyện (chọn được nhiều)
            </div>
            <div className="mb-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedLevels([])}
                className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  selectedLevels.length === 0
                    ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                }`}
              >
                Tất cả ({allItems.length})
              </button>
              {["B1", "B2", "C1", "C2"].map((lv) => {
                const active = selectedLevels.includes(lv);
                return (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => toggleLevel(lv)}
                    className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                      active
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                    }`}
                  >
                    {lv} ({levelCounts[lv]})
                  </button>
                );
              })}
            </div>

            <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              3. Bộ lọc bổ sung
            </div>
            <div className="mb-6 grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Part</label>
                <select
                  value={partFilter}
                  onChange={(e) => setPartFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-800 focus:border-indigo-500 focus:outline-none sm:text-sm"
                >
                  <option value="ALL">Tất cả Part</option>
                  {parts.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Trạng thái ôn
                </label>
                <select
                  value={masteryFilter}
                  onChange={(e) => setMasteryFilter(e.target.value as MasteryFilter)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-800 focus:border-indigo-500 focus:outline-none sm:text-sm"
                >
                  <option value="ALL">Tất cả ({allItems.length} từ)</option>
                  <option value="UNLEARNED">Chưa học (Mới hoàn toàn)</option>
                  <option value="WEAK">Chưa kỹ (Sai hoặc mới đúng 1 lần)</option>
                  <option value="NEW_OR_WEAK">Chưa thuộc / Mới (Gộp cả hai)</option>
                  <option value="WRONG_BEFORE">Chỉ các từ từng sai</option>
                  <option value="MASTERED">Các từ đã trả lời đúng</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Số câu mỗi lượt
                </label>
                <select
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-800 focus:border-indigo-500 focus:outline-none sm:text-sm"
                >
                  <option value="20">20 câu</option>
                  <option value="30">30 câu</option>
                  <option value="50">50 câu</option>
                  <option value="ALL">Tất cả từ đã lọc</option>
                </select>
              </div>
            </div>

            <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">
                  ✍️ Chép chính tả câu ví dụ sau mỗi câu
                </div>
                <div className="text-xs text-slate-500">
                  Nghe và gõ lại câu ví dụ tiếng Anh (giống DailyDictation) ngay sau khi chọn đáp án
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDictationEnabled((v) => !v)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  dictationEnabled
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "border border-slate-300 bg-white text-slate-600"
                }`}
              >
                {dictationEnabled ? "ĐANG BẬT" : "ĐANG TẮT"}
              </button>
            </div>

            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">
                  💬 Tự động đọc câu ví dụ sau khi trả lời
                </div>
                <div className="text-xs text-slate-500">
                  Tắt nếu bạn chỉ muốn đọc từ vựng chính và chuyển câu nhanh
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAutoSpeakExample((v) => !v)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  autoSpeakExample
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "border border-slate-300 bg-white text-slate-600"
                }`}
              >
                {autoSpeakExample ? "ĐANG BẬT" : "ĐANG TẮT"}
              </button>
            </div>

            <button
              onClick={() => startSession(filteredPool)}
              disabled={filteredPool.length === 0}
              className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Bắt đầu làm bài (
              {limit === "ALL"
                ? filteredPool.length
                : Math.min(filteredPool.length, Number(limit))}{" "}
              / {filteredPool.length} từ khớp)
            </button>

            {statsOverview.practiced > 0 && (
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => saveProgress({})}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa lịch sử ôn trên trình duyệt
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* QUIZ TAB - RUNNING */}
      {tab === "quiz" && view === "running" && currentItem && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/60 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
            <span>
              Câu <strong className="text-slate-900">{currentIdx + 1}</strong> /{" "}
              {sessionItems.length}
            </span>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {streak >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                  <Flame className="h-3.5 w-3.5" /> {streak} chuỗi
                </span>
              )}
              <span>
                Đúng: <strong className="text-emerald-600">{correctItems.length}</strong>
              </span>
              <button
                onClick={() => setAutoSpeakExample((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  autoSpeakExample
                    ? "border-sky-200 bg-sky-50 text-sky-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
                title="Bật/tắt tự động đọc câu ví dụ sau khi trả lời"
              >
                💬 Đọc VD: {autoSpeakExample ? "BẬT" : "TẮT"}
              </button>
              <button
                onClick={() => setDictationEnabled((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  dictationEnabled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
                title="Bật/tắt chép chính tả câu ví dụ sau mỗi câu"
              >
                ✍️ Chính tả: {dictationEnabled ? "BẬT" : "TẮT"}
              </button>
              <button
                onClick={() => setAutoSpeak((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  autoSpeak
                    ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
                title="Bật/tắt âm thanh (tự đọc từ & tiếng đúng/sai)"
              >
                🔊 Âm thanh: {autoSpeak ? "BẬT" : "TẮT"}
              </button>
              {enVoices.length > 0 && (
                <select
                  value={selectedVoiceName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedVoiceName(val);
                    preferredVoiceName = val;
                    if (typeof window !== "undefined") {
                      window.localStorage.setItem("toeic_vocab_voice_v1", val);
                    }
                  }}
                  className="max-w-[165px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400"
                  title="Chọn giọng đọc tiếng Anh"
                >
                  <option value="">Giọng: Tự động</option>
                  {enVoices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name.replace(/Microsoft |Google /g, "")} ({v.lang})
                    </option>
                  ))}
                </select>
              )}
              <button
                onClick={() => {
                  cancelAllSpeech();
                  setView("setup");
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900"
              >
                Thoát
              </button>
            </div>
          </div>

          <div className="mb-5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all duration-300"
              style={{ width: `${(currentIdx / sessionItems.length) * 100}%` }}
            />
          </div>

          <div className="mb-4 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
              STT {currentItem.stt}
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
              {currentItem.part} • Câu {currentItem.question}
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
              {currentItem.pos}
            </span>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">
              {currentItem.level}
            </span>
          </div>

          {mode === "flashcard" ? (
            <div>
              <div
                onClick={() => setFcFlipped((v) => !v)}
                className="mb-4 flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-slate-200 bg-slate-50/80 p-6 text-center transition hover:border-indigo-400"
              >
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <span className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    {currentItem.term}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      speakWord(currentItem.term);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:border-indigo-400 hover:text-indigo-600"
                  >
                    <Volume2 className="h-4 w-4" /> Nghe
                  </button>
                </div>
                <div className="mt-1.5 text-base font-medium text-indigo-600">
                  {currentItem.ipa}
                </div>

                {!fcFlipped ? (
                  <p className="mt-5 text-xs text-slate-400">
                    Bấm vào thẻ (hoặc phím Space) để lật xem nghĩa
                  </p>
                ) : (
                  <div className="mt-5 w-full border-t border-slate-200 pt-4 text-left">
                    <div className="text-lg font-bold text-emerald-700">
                      {currentItem.meaning_vi}
                    </div>
                    {currentItem.notes && (
                      <div className="mt-2 whitespace-pre-line text-sm text-slate-600">
                        {currentItem.notes}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
                <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3">
                  <button
                    onClick={() => handleFlashcardJudge(false)}
                    className="rounded-xl bg-rose-600 py-3.5 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-rose-700 sm:py-3 sm:text-base"
                  >
                    Chưa nhớ (Ôn lại)
                  </button>
                  <button
                    onClick={() => handleFlashcardJudge(true)}
                    className="rounded-xl bg-emerald-600 py-3.5 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-emerald-700 sm:py-3 sm:text-base"
                  >
                    Đã nhớ
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-5">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    {mode === "en2vi"
                      ? currentItem.term
                      : sanitizeMeaningForQuiz(currentItem.meaning_vi, currentItem.term)}
                  </h2>
                  {mode === "en2vi" && (
                    <button
                      onClick={() => speakWord(currentItem.term)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600"
                      title="Nghe phát âm (R)"
                    >
                      <Volume2 className="h-4 w-4" /> Nghe
                    </button>
                  )}
                </div>
                <div className="mt-1 text-sm font-medium text-indigo-600">
                  {mode === "en2vi"
                    ? currentItem.ipa
                    : `${currentItem.pos} (${currentItem.level})`}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
                <div className={selectedIdx !== null ? "lg:col-span-7 grid gap-2.5" : "lg:col-span-12 grid gap-2.5"}>
                {options.map((opt, idx) => {
                  const isChosen = selectedIdx === idx;
                  const isCorrectOpt = opt.stt === currentItem.stt;
                  let cls =
                    "border-slate-200 bg-slate-50/70 text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/40";
                  if (selectedIdx !== null) {
                    if (isCorrectOpt)
                      cls = "border-emerald-500 bg-emerald-50 text-emerald-950 font-medium";
                    else if (isChosen)
                      cls = "border-rose-500 bg-rose-50 text-rose-950";
                    else cls = "border-slate-100 bg-slate-50 text-slate-400";
                  }
                  const label =
                    mode === "en2vi"
                      ? sanitizeMeaningForQuiz(opt.meaning_vi, opt.term)
                      : `${opt.term}${opt.ipa ? `  (${opt.ipa})` : ""}`;

                  return (
                    <button
                      key={opt.stt}
                      disabled={selectedIdx !== null}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex min-h-[54px] items-center gap-3 rounded-xl border-2 px-3.5 py-3.5 text-left text-[15px] transition active:scale-[0.99] sm:px-4 sm:text-base ${cls}`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-200/80 text-xs font-bold text-slate-700">
                        {idx + 1}
                      </span>
                      <span className="leading-snug">{label}</span>
                    </button>
                  );
                })}
              </div>

              {selectedIdx !== null && (
                <div className="lg:col-span-5">
                  <div
                    className={`rounded-xl border p-4 ${
                      options[selectedIdx]?.stt === currentItem.stt
                        ? "border-emerald-200 bg-emerald-50/60"
                        : "border-rose-200 bg-rose-50/60"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      {options[selectedIdx]?.stt === currentItem.stt ? (
                        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                          <CheckCircle2 className="h-5 w-5" /> Chính xác!
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-bold text-rose-700">
                          <XCircle className="h-5 w-5" /> Chưa đúng
                        </span>
                      )}
                      <button
                        onClick={goNext}
                        className="hidden rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 sm:inline-flex"
                      >
                        Tiếp theo →
                      </button>
                    </div>
                    <div className="text-sm">
                      <strong className="text-slate-900">{currentItem.term}</strong>{" "}
                      <span className="font-medium text-indigo-600">{currentItem.ipa}</span> —{" "}
                      <span className="text-slate-800">{currentItem.meaning_vi}</span>
                    </div>
                    {(() => {
                      const exSentence = extractExampleSentence(currentItem.notes);
                      const showDictationBox = dictationEnabled && Boolean(exSentence);
                      const notesToShow =
                        showDictationBox && !dictationChecked
                          ? stripExampleLine(currentItem.notes)
                          : currentItem.notes;
                      const { syn, ant, cleanNotes } = parseNotesWithSynAnt(notesToShow);
                      const evalRes = showDictationBox
                        ? evaluateDailyDictation(exSentence, dictationInput)
                        : null;

                      const handleCheckDictation = () => {
                        if (!evalRes) return;
                        if (evalRes.allCorrect) {
                          setDictationChecked(true);
                          if (autoSpeak) playFeedbackSound(true);
                        } else {
                          setDictationAttempted(true);
                          setDictationRevealedCount((prev) =>
                            Math.min(
                              evalRes.rawWords.length,
                              Math.max(prev, evalRes.matchedPrefix + 1)
                            )
                          );
                          if (autoSpeak) playFeedbackSound(false);
                          setTimeout(() => dictationRef.current?.focus(), 20);
                        }
                      };

                      return (
                        <>
                          {showDictationBox && (
                            <div className="mt-3 rounded-xl border border-indigo-200 bg-white p-3.5 shadow-sm">
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold uppercase tracking-wide text-indigo-700">
                                  ✍️ Chép chính tả câu ví dụ
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => speakWord(exSentence, 0.92)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600"
                                    title="Nghe lại câu ví dụ (Ctrl)"
                                  >
                                    <Volume2 className="h-3.5 w-3.5" /> Nghe lại (Ctrl)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => speakWord(exSentence, 0.72)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600"
                                  >
                                    🐢 Chậm
                                  </button>
                                </div>
                              </div>

                              {!dictationChecked ? (
                                <>
                                  {evalRes && (
                                    <div className="mb-2.5 flex flex-wrap gap-1.5 rounded-lg bg-slate-50 p-2.5 text-sm leading-relaxed">
                                      {evalRes.rawWords.map((w, i) => {
                                        const typed = evalRes.usrNorm[i];
                                        const exp = evalRes.expNorm[i];
                                        const isLastActiveWord =
                                          i === evalRes.usrNorm.length - 1 && !evalRes.endsWithSpace;

                                        if (typed && typed === exp) {
                                          return (
                                            <span
                                              key={i}
                                              className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800"
                                            >
                                              {w}
                                            </span>
                                          );
                                        }
                                        if (
                                          typed &&
                                          (!isLastActiveWord || !exp.startsWith(typed))
                                        ) {
                                          return (
                                            <span
                                              key={i}
                                              className="rounded bg-rose-100 px-1.5 py-0.5 font-medium text-rose-700 ring-1 ring-rose-300"
                                              title="Từ này chưa đúng"
                                            >
                                              {i < dictationRevealedCount ? w : typed}
                                            </span>
                                          );
                                        }
                                        if (typed && isLastActiveWord && exp.startsWith(typed)) {
                                          return (
                                            <span
                                              key={i}
                                              className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700 ring-1 ring-indigo-300"
                                            >
                                              {typed}
                                            </span>
                                          );
                                        }
                                        if (i < dictationRevealedCount) {
                                          return (
                                            <span
                                              key={i}
                                              className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-300"
                                              title="Gợi ý từ tiếp theo"
                                            >
                                              {w}
                                            </span>
                                          );
                                        }
                                        return (
                                          <span
                                            key={i}
                                            className="rounded bg-slate-200/70 px-1.5 py-0.5 text-xs font-medium text-slate-400"
                                          >
                                            {"•".repeat(Math.min(6, Math.max(2, w.length)))}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}

                                  <textarea
                                    ref={dictationRef}
                                    rows={2}
                                    value={dictationInput}
                                    onChange={(e) => setDictationInput(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handleCheckDictation();
                                      }
                                    }}
                                    placeholder="Gõ lại câu tiếng Anh bạn vừa nghe (Enter để kiểm tra / gợi ý từ tiếp theo)..."
                                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none sm:text-sm"
                                  />
                                  <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={handleCheckDictation}
                                      className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                                    >
                                      Kiểm tra (Enter)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDictationChecked(true)}
                                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                    >
                                      Bỏ qua / Hiện cả câu
                                    </button>
                                  </div>
                                </>
                              ) : (
                                evalRes && (
                                  <div className="space-y-2">
                                    <div className="flex flex-wrap gap-1.5 rounded-lg bg-emerald-50/70 p-2.5 text-sm leading-relaxed">
                                      {evalRes.rawWords.map((w, i) => (
                                        <span
                                          key={i}
                                          className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800"
                                        >
                                          {w}
                                        </span>
                                      ))}
                                    </div>
                                    <div className="text-xs font-semibold text-emerald-700">
                                      {evalRes.allCorrect
                                        ? "✓ Chính xác 100%! Bấm Enter để sang câu tiếp theo."
                                        : "Đã hiện đáp án đầy đủ. Bấm Enter để sang câu tiếp theo."}
                                    </div>
                                  </div>
                                )
                              )}
                            </div>
                          )}

                          {(syn || ant) && (
                            <div className="mt-2.5 flex flex-wrap gap-2 text-sm">
                              {syn && (
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-1.5 font-medium text-sky-900 ring-1 ring-sky-200">
                                  <span className="font-bold">Đồng nghĩa:</span> {syn}
                                </span>
                              )}
                              {ant && (
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 font-medium text-amber-900 ring-1 ring-amber-200">
                                  <span className="font-bold">Trái nghĩa:</span> {ant}
                                </span>
                              )}
                            </div>
                          )}
                          {cleanNotes && (
                            <div className="mt-2.5 whitespace-pre-line border-t border-slate-200 pt-2.5 text-sm leading-relaxed text-slate-700 sm:text-base">
                              {cleanNotes}
                              {!showDictationBox && exSentence && (
                                <div className="mt-2">
                                  <button
                                    type="button"
                                    onClick={() => speakWord(exSentence)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600"
                                    title="Nghe câu ví dụ (E)"
                                  >
                                    <Volume2 className="h-3.5 w-3.5" /> Nghe ví dụ (E)
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  {/* Mobile sticky bottom Next button */}
                  <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:hidden">
                    <button
                      onClick={goNext}
                      className="w-full rounded-xl bg-indigo-600 py-3.5 text-base font-semibold text-white shadow-md shadow-indigo-200 active:scale-[0.99]"
                    >
                      {currentIdx + 1 >= sessionItems.length ? "Xem kết quả →" : "Câu tiếp theo →"}
                    </button>
                  </div>
                </div>
              )}
              </div>
            </div>
          )}

          <p className="mt-4 hidden text-center text-xs text-slate-400 sm:block">
            Phím tắt: 1–4 chọn đáp án · Enter/Space sang câu tiếp · R nghe từ · E nghe ví dụ
          </p>
        </section>
      )}

      {/* QUIZ TAB - SUMMARY */}
      {tab === "quiz" && view === "summary" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/60">
          <h2 className="text-xl font-bold text-slate-900">Hoàn thành lượt ôn tập!</h2>
          <p className="text-sm text-slate-500">
            Chế độ:{" "}
            {mode === "en2vi"
              ? "Anh → Việt"
              : mode === "vi2en"
              ? "Việt → Anh"
              : "Flashcard"}
          </p>

          <div className="my-5 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              <div className="text-2xl font-extrabold text-emerald-600">
                {correctItems.length}/{sessionItems.length}
              </div>
              <div className="text-xs font-medium text-slate-500">Số câu đúng</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              <div className="text-2xl font-extrabold text-indigo-600">
                {sessionItems.length
                  ? Math.round((correctItems.length / sessionItems.length) * 100)
                  : 0}
                %
              </div>
              <div className="text-xs font-medium text-slate-500">Chính xác</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              <div className="text-2xl font-extrabold text-slate-800">
                {elapsedSecs >= 60
                  ? `${Math.floor(elapsedSecs / 60)}m ${elapsedSecs % 60}s`
                  : `${elapsedSecs}s`}
              </div>
              <div className="text-xs font-medium text-slate-500">Thời gian</div>
            </div>
          </div>

          {wrongItems.length > 0 && (
            <div className="mb-5">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Các từ vừa làm sai ({wrongItems.length})
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {wrongItems.map((w) => (
                  <div
                    key={w.stt}
                    className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-sm"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-rose-700">{w.term}</strong>
                      <span className="text-xs font-medium text-indigo-600">{w.ipa}</span>
                      <span className="text-xs text-slate-500">
                        ({w.part} • {w.level})
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-800">{w.meaning_vi}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            {wrongItems.length > 0 && (
              <button
                onClick={() => startSession(wrongItems, true)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <RotateCcw className="h-4 w-4" />
                Làm lại các câu sai
              </button>
            )}
            <button
              onClick={() => {
                const stts = correctItems
                  .map((x) => x.stt)
                  .sort((a, b) => a - b)
                  .join(", ");
                if (stts) navigator.clipboard?.writeText(stts);
                setCopyMsg(
                  stts
                    ? `Đã copy ${correctItems.length} STT: ${stts}`
                    : "Chưa có từ nào đúng ở lượt này."
                );
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-4 w-4" />
              Copy STT các từ đã đúng
            </button>
            <button
              onClick={() => setView("setup")}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Về màn hình chính
            </button>
          </div>

          {copyMsg && <p className="mt-3 text-xs font-medium text-emerald-700">{copyMsg}</p>}
        </section>
      )}
    </div>
  );
}
