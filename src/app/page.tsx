import rawDataset from "@/data/ets2026-test1.json";
import VocabQuizApp from "@/components/VocabQuizApp";
import type { VocabDataset } from "@/types/vocab";

export default function HomePage() {
  const dataset = rawDataset as VocabDataset;
  return <VocabQuizApp dataset={dataset} />;
}
