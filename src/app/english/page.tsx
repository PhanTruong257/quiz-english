import rawCore from "@/data/ets2026-core.json";
import rawTest1 from "@/data/ets2026-test1.json";
import rawTest2 from "@/data/ets2026-test2.json";
import rawTest3 from "@/data/ets2026-test3.json";
import rawTest4 from "@/data/ets2026-test4.json";
import rawGrammar from "@/data/toeic-grammar.json";
import rawKnownWords from "@/data/known-words.json";
import TestSelectorShell, { type TestDatasetEntry } from "@/components/TestSelectorShell";
import type { GrammarDataset } from "@/components/GrammarTableView";
import type { KnownWordsDataset } from "@/components/KnownWordsView";
import type { VocabDataset } from "@/types/vocab";

export default function EnglishPage() {
  const tests: TestDatasetEntry[] = [
    {
      id: "ets2026-core",
      label: "TOEIC - Từ Tủ 10 Đề",
      subtitle: `${rawCore.items.length} từ lặp lại nhiều nhất`,
      storageKey: "toeic_ets2026_core_progress_v1",
      dataset: rawCore as VocabDataset,
    },
    {
      id: "ets2026-test1",
      label: "TOEIC - Test 01",
      subtitle: `${rawTest1.items.length} từ cần ôn`,
      storageKey: "toeic_ets2026_test1_progress_v1",
      dataset: rawTest1 as VocabDataset,
    },
    {
      id: "ets2026-test2",
      label: "TOEIC - Test 02",
      subtitle: `${rawTest2.items.length} từ cần ôn`,
      storageKey: "toeic_ets2026_test2_progress_v1",
      dataset: rawTest2 as VocabDataset,
    },
    {
      id: "ets2026-test3",
      label: "TOEIC - Test 03",
      subtitle: `${rawTest3.items.length} từ cần ôn`,
      storageKey: "toeic_ets2026_test3_progress_v1",
      dataset: rawTest3 as VocabDataset,
    },
    {
      id: "ets2026-test4",
      label: "TOEIC - Test 04",
      subtitle: `${rawTest4.items.length} từ cần ôn`,
      storageKey: "toeic_ets2026_test4_progress_v1",
      dataset: rawTest4 as VocabDataset,
    },
  ];

  return (
    <TestSelectorShell
      tests={tests}
      grammar={rawGrammar as GrammarDataset}
      knownWords={rawKnownWords as KnownWordsDataset}
      initialLanguageMode="en"
    />
  );
}
