import type { Metadata } from "next";
import TestSelectorShell from "@/components/TestSelectorShell";

export const metadata: Metadata = {
  title: "Tiếng Hàn Sơ cấp 1 — Từ vựng & Ngữ pháp",
  description: "Học từ vựng, ngữ pháp và luyện nghe tiếng Hàn Sơ cấp 1",
};

export default function KoreanPage() {
  return <TestSelectorShell tests={[]} initialLanguageMode="ko" />;
}
