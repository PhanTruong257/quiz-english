"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Headphones,
  Keyboard,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
} from "lucide-react";

type PartFilter = "ALL" | "1" | "2" | "3" | "4";

interface TrackInfo {
  track: string; // "01".."54"
  part: "1" | "2" | "3" | "4";
  label: string;
}

interface TrackTranscript {
  track: string;
  header: string;
  part: "1" | "2" | "3" | "4";
  answers: Record<string, string>;
  lines: string[];
}

function getPartForTrack(num: number): "1" | "2" | "3" | "4" {
  if (num <= 6) return "1";
  if (num <= 31) return "2";
  if (num <= 44) return "3";
  return "4";
}

const ALL_TRACKS: TrackInfo[] = Array.from({ length: 54 }, (_, idx) => {
  const num = idx + 1;
  const part = getPartForTrack(num);
  let track: string;
  if (num <= 31) {
    track = String(num).padStart(2, "0");
  } else {
    const startQ = 32 + (num - 32) * 3;
    const endQ = startQ + 2;
    track = `${startQ}-${endQ}`;
  }
  return {
    track,
    part,
    label: `Track ${track}`,
  };
});

const TESTS = Array.from({ length: 10 }, (_, idx) =>
  String(idx + 1).padStart(2, "0")
);

export default function AudioPlayerPanel() {
  const [selectedTest, setSelectedTest] = useState<string>("05");
  const [partFilter, setPartFilter] = useState<PartFilter>("ALL");
  const [currentTrack, setCurrentTrack] = useState<string>("01");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [seekStep, setSeekStep] = useState<number>(3);
  const [focusMode, setFocusMode] = useState<boolean>(true);
  const [showPanel, setShowPanel] = useState<boolean>(true);
  const [panelTab, setPanelTab] = useState<"script" | "pdf">("script");
  const [showScriptText, setShowScriptText] = useState<boolean>(false);
  const [showVi, setShowVi] = useState<boolean>(false);
  const [showAnswers, setShowAnswers] = useState<boolean>(false);
  const [pdfType, setPdfType] = useState<"transcript_vi" | "listening">("transcript_vi");
  const [transcripts, setTranscripts] = useState<Record<string, TrackTranscript>>({});
  const [loop, setLoop] = useState<boolean>(false);
  const [autoNext, setAutoNext] = useState<boolean>(false);
  const [localFiles, setLocalFiles] = useState<Record<string, string>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const trackListRef = useRef<HTMLDivElement | null>(null);
  const trackRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const filteredTracks = useMemo(() => {
    if (partFilter === "ALL") return ALL_TRACKS;
    return ALL_TRACKS.filter((t) => t.part === partFilter);
  }, [partFilter]);

  const currentInfo = useMemo(
    () => ALL_TRACKS.find((t) => t.track === currentTrack) ?? ALL_TRACKS[0],
    [currentTrack]
  );

  const audioSrc = useMemo(() => {
    const localKey = `E26-T${selectedTest}-${currentTrack}.mp3`;
    if (localFiles[localKey]) return localFiles[localKey];
    const testNum = Number(selectedTest);
    if (testNum >= 5 && testNum <= 10) {
      return `/audio/${localKey}`;
    }
    return `/api/audio?test=${selectedTest}&track=${currentTrack}`;
  }, [selectedTest, currentTrack, localFiles]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/transcripts/test-${selectedTest}.json`)
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => {
        if (!cancelled) setTranscripts(data || {});
      })
      .catch(() => {
        if (!cancelled) setTranscripts({});
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTest]);

  const currentTranscript = transcripts[currentTrack];

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, audioSrc]);

  useEffect(() => {
    const container = trackListRef.current;
    const item = trackRefs.current[currentTrack];
    if (!container || !item) return;

    const containerRect = container.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const itemTop = itemRect.top - containerRect.top + container.scrollTop;
    const itemBottom = itemTop + itemRect.height;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;

    if (itemTop < viewTop) {
      container.scrollTo({ top: itemTop, behavior: "smooth" });
    } else if (itemBottom > viewBottom) {
      container.scrollTo({
        top: itemBottom - container.clientHeight,
        behavior: "smooth",
      });
    }
  }, [currentTrack]);

  useEffect(() => {
    if (!focusMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        const audio = audioRef.current;
        if (!audio) return;
        if (audio.paused) {
          audio.play().catch(() => {});
        } else {
          audio.pause();
        }
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = Math.max(0, audio.currentTime - seekStep);
        if (audio.paused) audio.play().catch(() => {});
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + seekStep);
        if (audio.paused) audio.play().catch(() => {});
      } else if (e.code === "KeyN" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        const idx = filteredTracks.findIndex((t) => t.track === currentTrack);
        if (idx !== -1 && idx + 1 < filteredTracks.length) {
          handleSelectTrack(filteredTracks[idx + 1].track);
        }
      } else if (e.code === "KeyO" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        setShowPanel(true);
        setPanelTab("script");
        setShowScriptText((v) => !v);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [focusMode, seekStep, filteredTracks, currentTrack]);

  const handleSelectTrack = (track: string) => {
    setCurrentTrack(track);
    setShowScriptText(false);
    setShowVi(false);
    setShowAnswers(false);
    setIsPlaying(true);
    setTimeout(() => {
      audioRef.current?.play().catch(() => {});
    }, 50);
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const seekBy = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + seconds));
    if (audio.paused) audio.play().catch(() => {});
  };

  const goRelativeTrack = (delta: number) => {
    const idx = filteredTracks.findIndex((t) => t.track === currentTrack);
    const nextIdx = idx === -1 ? 0 : idx + delta;
    if (nextIdx >= 0 && nextIdx < filteredTracks.length) {
      handleSelectTrack(filteredTracks[nextIdx].track);
    }
  };

  const handleEnded = () => {
    if (loop) return;
    if (autoNext) {
      const idx = filteredTracks.findIndex((t) => t.track === currentTrack);
      if (idx !== -1 && idx + 1 < filteredTracks.length) {
        handleSelectTrack(filteredTracks[idx + 1].track);
        return;
      }
    }
    setIsPlaying(false);
  };

  const handleFolderPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const map: Record<string, string> = {};
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.name.toLowerCase().endsWith(".mp3")) {
        map[f.name] = URL.createObjectURL(f);
      }
    }
    setLocalFiles(map);
  };

  return (
    <div className={`${showPanel ? "w-full max-w-[1600px]" : "max-w-5xl"} mx-auto p-3 sm:p-5`}>
      <input
        ref={folderInputRef}
        type="file"
        webkitdirectory=""
        multiple
        accept=".mp3"
        onChange={handleFolderPick}
        className="hidden"
      />

      <div className={`grid gap-3 sm:gap-5 ${showPanel ? "grid-cols-1 xl:grid-cols-12 xl:grid-rows-[auto_1fr] xl:h-[calc(100vh-2.5rem)] items-stretch" : "grid-cols-1"}`}>
      {/* Player Card */}
      <div className={`bg-white rounded-2xl border border-indigo-200 p-3.5 sm:p-5 shadow-sm space-y-3 sm:space-y-4 order-1 xl:order-none ${showPanel ? "xl:col-span-5 xl:row-start-1" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 mb-1">
              Test {selectedTest} · Part {currentInfo.part}
            </span>
            <h2 className="text-base font-bold text-slate-900">
              {currentInfo.label} (E26-T{selectedTest}-{currentTrack}.mp3)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={selectedTest}
              onChange={(e) => {
                setSelectedTest(e.target.value);
                setShowScriptText(false);
                setShowVi(false);
                setShowAnswers(false);
                setIsPlaying(false);
              }}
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
              onClick={() => folderInputRef.current?.click()}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
              title="Dùng khi mở web online (không chạy server local)"
            >
              <FolderOpen className="w-3.5 h-3.5 text-indigo-600" />
              {Object.keys(localFiles).length > 0
                ? `${Object.keys(localFiles).length} file`
                : "Chọn thư mục"}
            </button>

            <button
              type="button"
              onClick={() => setShowPanel((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition ${
                showPanel
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {showPanel ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPanel ? "Ẩn Script" : "Hiện Script"}
            </button>

            <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" />

            {[0.75, 1, 1.25].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  playbackRate === rate
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>

        <audio
          ref={audioRef}
          src={audioSrc}
          controls
          loop={loop}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={handleEnded}
          className="w-full"
        />

        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => goRelativeTrack(-1)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700"
              title="Track trước"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => seekBy(-seekStep)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              -{seekStep}s
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlaying ? "Tạm dừng" : "Phát"}
            </button>
            <button
              type="button"
              onClick={() => seekBy(seekStep)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              +{seekStep}s
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <select
              value={seekStep}
              onChange={(e) => setSeekStep(Number(e.target.value))}
              className="px-2 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              title="Chọn số giây tua nhanh/lùi"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                <option key={s} value={s}>
                  Tua {s}s
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => goRelativeTrack(1)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700"
              title="Track tiếp theo"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="relative group hidden sm:block">
              <button
                type="button"
                onClick={() => setFocusMode((v) => !v)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  focusMode
                    ? "bg-amber-50 text-amber-700 border-amber-300 shadow-sm"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
                Tập trung nghe: {focusMode ? "Bật" : "Tắt"}
              </button>
              <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-0 bottom-full mb-2 z-30 w-max max-w-xs rounded-xl bg-slate-900 text-white px-3 py-2 text-xs shadow-lg">
                <div className="font-semibold text-amber-300 mb-1">
                  Phím tắt {focusMode ? "đang bật" : "khi bật"}:
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px]">
                      Space
                    </kbd>{" "}
                    Phát / Dừng
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px]">
                      ←
                    </kbd>{" "}
                    Lùi {seekStep}s
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px]">
                      →
                    </kbd>{" "}
                    Tới {seekStep}s
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px]">
                      N
                    </kbd>{" "}
                    Bài tiếp
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px]">
                      O
                    </kbd>{" "}
                    Đóng/mở Script
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLoop((v) => !v)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                loop
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              Lặp lại
            </button>
            <button
              type="button"
              onClick={() => setAutoNext((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                autoNext
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Tự chuyển bài: {autoNext ? "Bật" : "Tắt"}
            </button>
          </div>
        </div>
      </div>

      {/* Part Filter + Track List */}
      <div className={`bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-sm flex flex-col gap-3 order-3 xl:order-none ${showPanel ? "xl:col-span-5 xl:col-start-1 xl:row-start-2 xl:min-h-0" : ""}`}>
        <div className="flex flex-wrap gap-1.5 shrink-0">
          {(
            [
              { id: "ALL", label: "Tất cả (54)" },
              { id: "1", label: "Part 1 (01–06)" },
              { id: "2", label: "Part 2 (07–31)" },
              { id: "3", label: "Part 3 (32–44)" },
              { id: "4", label: "Part 4 (45–54)" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPartFilter(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                partFilter === p.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div ref={trackListRef} className={`${showPanel ? "max-h-[260px] xl:max-h-none xl:flex-1 xl:min-h-0" : "max-h-[300px]"} overflow-y-auto pr-1 relative`}>
          <div className={`grid gap-2 ${showPanel ? "grid-cols-2 sm:grid-cols-4 xl:grid-cols-4" : "grid-cols-2 sm:grid-cols-4 md:grid-cols-6"}`}>
            {filteredTracks.map((t) => {
              const active = t.track === currentTrack;
              return (
                <button
                  key={t.track}
                  ref={(el) => {
                    trackRefs.current[t.track] = el;
                  }}
                  type="button"
                  onClick={() => handleSelectTrack(t.track)}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    active
                      ? "bg-indigo-50 border-indigo-300 text-indigo-700 shadow-sm"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <div className="text-sm font-bold">{t.label}</div>
                  <div className="text-[11px] text-slate-500">Part {t.part}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
        {showPanel && (
          <div className="order-2 xl:order-none xl:col-span-7 xl:col-start-6 xl:row-start-1 xl:row-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[65vh] min-h-[400px] xl:h-full xl:min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPanelTab("script")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    panelTab === "script"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Script Song Ngữ
                </button>
                <button
                  type="button"
                  onClick={() => setPanelTab("pdf")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    panelTab === "pdf"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  PDF gốc
                </button>
              </div>

              {panelTab === "script" ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowVi((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      showVi
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    Dịch TV: {showVi ? "Bật" : "Tắt"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScriptText((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      showScriptText
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100"
                    }`}
                  >
                    {showScriptText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showScriptText ? "Ẩn Script" : "Hiện Script"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAnswers((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      showAnswers
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {showAnswers ? "Ẩn đáp án" : "Hiện đáp án"}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPdfType("transcript_vi")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                      pdfType === "transcript_vi"
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    Transcript_VI.pdf
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfType("listening")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                      pdfType === "listening"
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    Listening.pdf
                  </button>
                </div>
              )}
            </div>

            {panelTab === "script" ? (
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
                {currentTranscript ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="text-sm font-bold text-indigo-700">
                        {showAnswers
                          ? currentTranscript.header
                          : currentTranscript.header.replace(/\s*—\s*Đáp án:\s*\([ABCD]\)/i, "")}
                      </div>
                      {showAnswers && Object.keys(currentTranscript.answers).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(currentTranscript.answers).map(([q, ans]) => (
                            <span
                              key={q}
                              className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold"
                            >
                              Câu {q}: ({ans})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {!showScriptText && (currentTranscript.part === "1" || currentTranscript.part === "2") ? (
                      <div className="py-16 text-center space-y-3">
                        <p className="text-sm text-slate-500">
                          Script Part {currentTranscript.part} đang ẩn để bạn luyện nghe trước.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowScriptText(true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
                        >
                          <Eye className="w-4 h-4" />
                          Hiện Script xem ngay
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5 text-[13.5px] leading-relaxed">
                        {(() => {
                          const allLines = currentTranscript.lines;
                          const qSepIdx = allLines.indexOf("Câu hỏi & Đáp án:");
                          const isPart34 = currentTranscript.part === "3" || currentTranscript.part === "4";
                          const lines =
                            !showScriptText && isPart34 && qSepIdx !== -1
                              ? allLines.slice(qSepIdx)
                              : allLines;

                          const nodes: React.ReactNode[] = [];
                          if (!showScriptText && isPart34 && qSepIdx !== -1) {
                            nodes.push(
                              <div
                                key="hidden-script-banner"
                                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-800"
                              >
                                <span>Đoạn hội thoại / bài nói đang ẩn để bạn luyện nghe với câu hỏi bên dưới.</span>
                                <button
                                  type="button"
                                  onClick={() => setShowScriptText(true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Hiện Script
                                </button>
                              </div>
                            );
                          }

                          let activeQuestion =
                            currentTranscript.part === "1" || currentTranscript.part === "2"
                              ? String(Number(currentTranscript.track))
                              : "";

                          for (let i = 0; i < lines.length; i++) {
                            const line = lines[i];
                            const nextLine = i + 1 < lines.length ? lines[i + 1] : "";

                            // Section divider for Part 3/4 questions
                            if (line === "Câu hỏi & Đáp án:") {
                              nodes.push(
                                <div
                                  key={`sec-${i}`}
                                  className="pt-3 mt-3 border-t-2 border-indigo-100 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600"
                                >
                                  <span>{line}</span>
                                </div>
                              );
                              continue;
                            }

                            // Option line (A)/(B)/(C)/(D)
                            const optMatch = line.match(/^\(([ABCD])\)\s+(.+)$/);
                            if (optMatch) {
                              const letter = optMatch[1];
                              const body = optMatch[2];
                              const isCorrect =
                                showAnswers &&
                                activeQuestion &&
                                currentTranscript.answers[activeQuestion] === letter;

                              // Check if inline "English — Vietnamese" (Part 2, Part 3/4) or next line is Vietnamese (Part 1)
                              let enText = body;
                              let viText = "";
                              const inlineSplit = body.split(/\s+—\s+/);
                              if (inlineSplit.length >= 2) {
                                enText = inlineSplit[0];
                                viText = inlineSplit.slice(1).join(" — ");
                              } else if (
                                nextLine &&
                                !/^\([ABCD]\)\s+/.test(nextLine) &&
                                !/^\d{1,3}\.\s+/.test(nextLine) &&
                                nextLine !== "Câu hỏi & Đáp án:"
                              ) {
                                viText = nextLine;
                                i++; // consume paired Vietnamese line
                              }

                              nodes.push(
                                <div
                                  key={`opt-${i}`}
                                  className={`px-3.5 py-2.5 rounded-xl border transition ${
                                    isCorrect
                                      ? "bg-emerald-50 border-emerald-300 shadow-xs"
                                      : "bg-slate-50/70 border-slate-200/80"
                                  }`}
                                >
                                  <div className="flex items-start gap-2">
                                    <span
                                      className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold shrink-0 mt-0.5 ${
                                        isCorrect
                                          ? "bg-emerald-600 text-white"
                                          : "bg-slate-200 text-slate-700"
                                      }`}
                                    >
                                      {letter}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                      <div
                                        className={`font-semibold ${
                                          isCorrect ? "text-emerald-950" : "text-slate-900"
                                        }`}
                                      >
                                        {enText}
                                      </div>
                                      {showVi && viText && (
                                        <div
                                          className={`mt-1 text-[12.5px] italic pl-2.5 border-l-2 ${
                                            isCorrect
                                              ? "text-emerald-700 border-emerald-300"
                                              : "text-slate-500 border-slate-300"
                                          }`}
                                        >
                                          {viText}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                              continue;
                            }

                            // Question line in Part 3/4 (e.g. "32. What does...")
                            const qMatch = line.match(/^(\d{1,3})\.\s+(.+)$/);
                            if (qMatch) {
                              activeQuestion = qMatch[1];
                              const viQ =
                                nextLine && /^\(.+\)$/.test(nextLine) ? nextLine.slice(1, -1) : "";
                              if (viQ) i++;
                              nodes.push(
                                <div
                                  key={`q-${i}`}
                                  className="pt-2.5 mt-1 border-t border-slate-100 first:border-t-0 first:pt-0"
                                >
                                  <div className="flex items-start gap-2">
                                    <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 text-xs font-bold shrink-0 mt-0.5">
                                      {qMatch[1]}
                                    </span>
                                    <div>
                                      <div className="font-bold text-slate-900">{qMatch[2]}</div>
                                      {showVi && viQ && (
                                        <div className="mt-0.5 text-[12.5px] italic text-slate-500">
                                          {viQ}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                              continue;
                            }

                            // Part 2 Question ("Q: ...") or Part 3/4 Dialogue turn ("W:", "M:", "M1:", "W2:")
                            const turnMatch = line.match(/^(Q|W\d?|M\d?|Speaker\s*\d?):\s+(.+)$/i);
                            if (turnMatch) {
                              const speaker = turnMatch[1];
                              const enText = turnMatch[2];
                              const isQ = speaker.toUpperCase() === "Q";
                              const isWoman = /^W/i.test(speaker);
                              const viText =
                                nextLine &&
                                !/^(Q|W\d?|M\d?|Speaker\s*\d?):/i.test(nextLine) &&
                                !/^\([ABCD]\)\s+/.test(nextLine) &&
                                nextLine !== "Câu hỏi & Đáp án:"
                                  ? nextLine
                                  : "";
                              if (viText) i++;

                              nodes.push(
                                <div
                                  key={`turn-${i}`}
                                  className={`p-3 rounded-xl border ${
                                    isQ
                                      ? "bg-indigo-50/70 border-indigo-200"
                                      : "bg-white border-slate-200/80 shadow-2xs"
                                  }`}
                                >
                                  <div className="flex items-start gap-2.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 mt-0.5 ${
                                        isQ
                                          ? "bg-indigo-600 text-white"
                                          : isWoman
                                          ? "bg-rose-100 text-rose-700"
                                          : "bg-sky-100 text-sky-700"
                                      }`}
                                    >
                                      {speaker}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                      <div className="font-semibold text-slate-900">{enText}</div>
                                      {showVi && viText && (
                                        <div className="mt-1.5 text-[12.5px] italic text-slate-500 pl-2.5 border-l-2 border-indigo-200">
                                          {viText}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                              continue;
                            }

                            // Part 4 Monologue / fallback English+Vietnamese pair
                            const hasNextVi =
                              nextLine &&
                              nextLine !== "Câu hỏi & Đáp án:" &&
                              !/^\([ABCD]\)\s+/.test(nextLine) &&
                              !/^\d{1,3}\.\s+/.test(nextLine);
                            if (hasNextVi) {
                              i++;
                              nodes.push(
                                <div
                                  key={`mono-${i}`}
                                  className="p-3 rounded-xl border bg-white border-slate-200/80"
                                >
                                  <div className="font-semibold text-slate-900">{line}</div>
                                  {showVi && (
                                    <div className="mt-1.5 text-[12.5px] italic text-slate-500 pl-2.5 border-l-2 border-indigo-200">
                                      {nextLine}
                                    </div>
                                  )}
                                </div>
                              );
                            } else {
                              nodes.push(
                                <div key={`line-${i}`} className="text-slate-600 px-1">
                                  {line}
                                </div>
                              );
                            }
                          }
                          return nodes;
                        })()}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-12 text-center text-sm text-slate-400">
                    Đang tải script cho Test {selectedTest} · {currentInfo.label}...
                  </div>
                )}
              </div>
            ) : (
              <iframe
                key={`${selectedTest}-${pdfType}`}
                src={`/pdf/test-${selectedTest}/${
                  pdfType === "transcript_vi" ? "Transcript_VI.pdf" : "Listening.pdf"
                }`}
                className="w-full flex-1 border-0"
                title={`Test ${selectedTest} ${pdfType}`}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
