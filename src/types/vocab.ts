export interface VocabItem {
  stt: number;
  term: string;
  ipa: string;
  pos: string;
  level: string;
  meaning_vi: string;
  notes: string;
  part: string;
  question: string;
}

export interface VocabDataset {
  meta: {
    sheet: string;
    totalInSheet: number;
    quizCount: number;
    updatedAt: string;
  };
  items: VocabItem[];
}

export type QuizMode = "en2vi" | "vi2en" | "flashcard";
export type MasteryFilter = "ALL" | "UNLEARNED" | "WEAK" | "NEW_OR_WEAK" | "WRONG_BEFORE" | "MASTERED";

export interface WordProgress {
  correct: number;
  wrong: number;
  lastResult: "correct" | "wrong";
  updatedAt: number;
}

export type ProgressMap = Record<number, WordProgress>;
