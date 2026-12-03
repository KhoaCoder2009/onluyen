import crypto from "node:crypto";
import type { ChoiceOption, MatchingOptions, SnapshotQuestion } from "@/lib/types";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Shuffles questions while preserving contiguous group_key blocks so shared-stimulus
 * question groups never split apart or lose sub-order.
 */
export function shuffleSnapshotQuestions(
  questions: SnapshotQuestion[],
  shuffleQuestions: boolean,
  shuffleOptions: boolean
): SnapshotQuestion[] {
  let ordered: SnapshotQuestion[];

  if (!shuffleQuestions) {
    ordered = [...questions].sort((a, b) => a.orderIndex - b.orderIndex);
  } else {
    const blocks: SnapshotQuestion[][] = [];
    const groupMap = new Map<string, SnapshotQuestion[]>();

    for (const q of [...questions].sort((a, b) => a.orderIndex - b.orderIndex)) {
      if (q.groupKey) {
        let block = groupMap.get(q.groupKey);
        if (!block) {
          block = [];
          groupMap.set(q.groupKey, block);
          blocks.push(block);
        }
        block.push(q);
      } else {
        blocks.push([q]);
      }
    }

    ordered = shuffleArray(blocks).flat();
  }

  return ordered.map((q, idx) => {
    const next: SnapshotQuestion = {
      ...q,
      orderIndex: idx + 1,
    };

    if (shuffleOptions && q.options) {
      if (
        (q.questionType === "SINGLE_CHOICE" || q.questionType === "MULTIPLE_CHOICE") &&
        Array.isArray(q.options)
      ) {
        const shuffled = shuffleArray(q.options as ChoiceOption[]).map((opt, optIdx) => ({
          ...opt,
          label: String.fromCharCode(65 + optIdx),
        }));
        next.options = shuffled;
      } else if (q.questionType === "MATCHING" && "right" in q.options) {
        const m = q.options as MatchingOptions;
        next.options = {
          left: [...m.left],
          right: shuffleArray(m.right),
        };
      }
      // Deliberately DO NOT shuffle TRUE_FALSE statements (a/b/c/d) or FILL_IN_BLANK order
      // so question semantics stay strictly intact.
    }

    return next;
  });
}
