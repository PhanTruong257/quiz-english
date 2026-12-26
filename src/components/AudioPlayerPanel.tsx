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
  const [selectedTest, setSelectedTest] = useState<string>("02");
  const [partFilter, setPartFilter] = useState<PartFilter>("ALL");
  const [currentTrack, setCurrentTrack] = useState<string>("01");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [seekStep, setSeekStep] = useState<number>(3);
  const [focusMode, setFocusMode] = useState<boolean>(true);
  const [showPdf, setShowPdf] = useState<boolean>(false);
  const [pdfType, setPdfType] = useState<"transcript_vi" | "listening">("transcript_vi");
  const [loop, setLoop] = useState<boolean>(false);
  const [autoNext, setAutoNext] = useState<boolean>(false);
  const [localFiles, setLocalFiles] = useState<Record<string, string>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const lastNTimeRef = useRef<number>(0);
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
    return `/api/audio?test=${selectedTest}&track=${currentTrack}`;
  }, [selectedTest, currentTrack, localFiles]);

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
      } else if (e.code === "KeyN") {
        const now = Date.now();
        if (now - lastNTimeRef.current <= 450) {
          e.preventDefault();
          lastNTimeRef.current = 0;
          const idx = filteredTracks.findIndex((t) => t.track === currentTrack);
          if (idx !== -1 && idx + 1 < filteredTracks.length) {
            handleSelectTrack(filteredTracks[idx + 1].track);
          }
        } else {
          lastNTimeRef.current = now;
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [focusMode, seekStep, filteredTracks, currentTrack]);

  const handleSelectTrack = (track: string) => {
    setCurrentTrack(track);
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
    <div className={`${showPdf ? "max-w-7xl" : "max-w-5xl"} mx-auto p-4 sm:p-5 space-y-4`}>
      <input
        ref={folderInputRef}
        type="file"
        webkitdirectory=""
        multiple
        accept=".mp3"
        onChange={handleFolderPick}
        className="hidden"
      />

      <div className={`grid gap-5 ${showPdf ? "grid-cols-1 xl:grid-cols-2 items-start" : "grid-cols-1"}`}>
        <div className="space-y-4">

      {/* Player Card */}
      <div className="bg-white rounded-2xl border border-indigo-200 p-4 sm:p-5 shadow-sm space-y-4">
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
              title="Dùng khi mở web online (không chạy server local)"
            >
              <FolderOpen className="w-3.5 h-3.5 text-indigo-600" />
              {Object.keys(localFiles).length > 0
                ? `${Object.keys(localFiles).length} file`
                : "Chọn thư mục"}
            </button>

            <button
              type="button"
              onClick={() => setShowPdf((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition ${
                showPdf
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {showPdf ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPdf ? "Ẩn PDF" : "Hiện PDF"}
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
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

          <div className="flex items-center gap-2">
            <div className="relative group">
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
                      N × 2
                    </kbd>{" "}
                    Bài tiếp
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
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap gap-2">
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

        <div ref={trackListRef} className="max-h-[300px] overflow-y-auto pr-1 relative">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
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
        </div>

        {showPdf && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden xl:sticky xl:top-4 flex flex-col h-[75vh] xl:h-[calc(100vh-7rem)]">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>Test {selectedTest}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPdfType("transcript_vi")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    pdfType === "listening"
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Listening.pdf
                </button>
              </div>
            </div>
            <iframe
              key={`${selectedTest}-${pdfType}`}
              src={`/pdf/test-${selectedTest}/${
                pdfType === "transcript_vi" ? "Transcript_VI.pdf" : "Listening.pdf"
              }`}
              className="w-full flex-1 border-0"
              title={`Test ${selectedTest} ${pdfType}`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
