import rawTest1 from "@/data/ets2026-test1.json";
import rawTest2 from "@/data/ets2026-test2.json";
import rawTest3 from "@/data/ets2026-test3.json";
import rawGrammar from "@/data/toeic-grammar.json";
import TestSelectorShell, { type TestDatasetEntry } from "@/components/TestSelectorShell";
import type { GrammarDataset } from "@/components/GrammarTableView";
import type { VocabDataset } from "@/types/vocab";

export default function HomePage() {
  const tests: TestDatasetEntry[] = [
    {
      id: "ets2026-test1",
      label: "ETS 2026 - Test 01",
      subtitle: "483 từ (306 quiz)",
      storageKey: "toeic_ets2026_test1_progress_v1",
      dataset: rawTest1 as VocabDataset,
    },
    {
      id: "ets2026-test2",
      label: "ETS 2026 - Test 02",
      subtitle: "369 từ B1–C2",
      storageKey: "toeic_ets2026_test2_progress_v1",
      dataset: rawTest2 as VocabDataset,
    },
    {
      id: "ets2026-test3",
      label: "ETS 2026 - Test 03",
      subtitle: "213 từ B1–C2",
      storageKey: "toeic_ets2026_test3_progress_v1",
      dataset: rawTest3 as VocabDataset,
    },
  ];

  return <TestSelectorShell tests={tests} grammar={rawGrammar as GrammarDataset} />;
}
