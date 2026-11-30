import { deriveTitle, firstCodeBlock, optimizeResponse, stripFillerOpeners } from "@/ai/optimizer";
import type { BlueyResponse, ResponseStyle } from "@/lib/types";
import { makeMode } from "../../fixtures/helpers/builders";

const STYLE_BALANCED: ResponseStyle = { length: "balanced", tone: "natural" };
const STYLE_CONCISE: ResponseStyle = { length: "concise", tone: "natural" };

function response(content: string, overrides: Partial<BlueyResponse> = {}): BlueyResponse {
  return {
    id: "resp_1",
    requestId: "req_1",
    modeId: "general",
    type: "answer",
    content,
    createdAt: "2026-09-07T09:00:00.000Z",
    ...overrides,
  };
}

describe("optimizeResponse", () => {
  it("strips filler openers", () => {
    const optimized = optimizeResponse(
      response("Certainly! Great question! the index is missing on the email column."),
      { style: STYLE_BALANCED, mode: makeMode() },
    );
    expect(optimized.content.startsWith("The index is missing")).toBe(true);
  });

  it("removes repeated paragraphs and collapses extra blank lines", () => {
    const optimized = optimizeResponse(
      response("Add an index.\n\n\n\nAdd an index.\n\nThen re-run the query."),
      { style: STYLE_BALANCED, mode: makeMode() },
    );
    expect(optimized.content).toBe("Add an index.\n\nThen re-run the query.");
  });

  it("preserves code blocks verbatim, even under the concise cap", () => {
    const code = "```python\ndef two_sum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n        if target - n in seen:\n            return [seen[target - n], i]\n        seen[n] = i\n```";
    const longProse = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} explains a detail.`).join(" ");
    const optimized = optimizeResponse(response(`Use a hash map.\n\n${code}\n\n${longProse}`), {
      style: STYLE_CONCISE,
      mode: makeMode({ responseSchema: "coding" }),
    });
    expect(optimized.content).toContain(code);
  });

  it("caps concise prose at roughly 120 words when there is no code", () => {
    const paragraphs = Array.from({ length: 12 }, (_, i) =>
      `Paragraph ${i} has exactly nine words in this sentence okay.`,
    ).join("\n\n");
    const optimized = optimizeResponse(response(paragraphs), { style: STYLE_CONCISE, mode: makeMode() });
    const words = optimized.content.split(/\s+/).filter((w) => w.length > 0).length;
    expect(words).toBeLessThanOrEqual(135);
  });

  it("keeps caveat and citation paragraphs past the length cap", () => {
    const filler = Array.from({ length: 20 }, (_, i) =>
      `Filler paragraph ${i} adds ten words to the total count now.`,
    ).join("\n\n");
    const caveat = "Note: this pricing may be outdated — double-check the vendor page.";
    const citation = "Source: https://vendor.example/pricing [1]";
    const optimized = optimizeResponse(response(`${filler}\n\n${caveat}\n\n${citation}`), {
      style: STYLE_CONCISE,
      mode: makeMode(),
    });
    expect(optimized.content).toContain(caveat);
    expect(optimized.content).toContain(citation);
  });

  it("derives a title from the first heading, else from the prompt", () => {
    const fromHeading = optimizeResponse(response("## Fix the N+1 query\n\nBatch the loads."), {
      style: STYLE_BALANCED,
      mode: makeMode(),
    });
    expect(fromHeading.title).toBe("Fix the N+1 query");

    const fromPrompt = optimizeResponse(response("Batch the loads.", { prompt: "Why is my page slow?" }), {
      style: STYLE_BALANCED,
      mode: makeMode(),
    });
    expect(fromPrompt.title).toBe("Why is my page slow?");
  });

  it("keeps an existing title", () => {
    const optimized = optimizeResponse(response("Body.", { title: "Kept" }), {
      style: STYLE_BALANCED,
      mode: makeMode(),
    });
    expect(optimized.title).toBe("Kept");
  });

  it("populates code from the first fenced block for coding responses", () => {
    const optimized = optimizeResponse(
      response("Approach first.\n\n```go\nfunc add(a, b int) int { return a + b }\n```", { type: "code" }),
      { style: STYLE_BALANCED, mode: makeMode({ responseSchema: "coding" }) },
    );
    expect(optimized.code).toEqual({ language: "go", code: "func add(a, b int) int { return a + b }" });
  });

  it("keeps sections and citations untouched", () => {
    const optimized = optimizeResponse(
      response("Body.", {
        sections: [{ id: "sec_1", title: "Approach", content: "Hash map." }],
        citations: [{ id: "cit_1", title: "Docs", url: "https://docs.example" }],
      }),
      { style: STYLE_BALANCED, mode: makeMode() },
    );
    expect(optimized.sections).toHaveLength(1);
    expect(optimized.citations).toHaveLength(1);
  });
});

describe("helpers", () => {
  it("stripFillerOpeners removes stacked openers and re-capitalizes", () => {
    expect(stripFillerOpeners("Sure! Of course! here is the fix: use a mutex.")).toBe("Use a mutex.");
    expect(stripFillerOpeners("No filler here.")).toBe("No filler here.");
  });

  it("firstCodeBlock parses language and body", () => {
    expect(firstCodeBlock("pre\n```rust\nfn main() {}\n```\npost")).toEqual({
      language: "rust",
      code: "fn main() {}",
    });
    expect(firstCodeBlock("no code")).toBeNull();
  });

  it("deriveTitle truncates long prompts", () => {
    const title = deriveTitle("body", "w".repeat(80));
    expect(title?.length).toBeLessThanOrEqual(60);
    expect(title?.endsWith("…")).toBe(true);
  });
});

describe("answer-first cleanup", () => {
  it("strips a first sentence that restates the question or narrates the approach", () => {
    expect(
      stripFillerOpeners(
        "The question is asking about the time complexity of binary search. It is O(log n) because the range halves each step.",
      ),
    ).toBe("It is O(log n) because the range halves each step.");
    expect(stripFillerOpeners("Let's break this down. B is correct because the index covers the predicate.")).toBe(
      "B is correct because the index covers the predicate.",
    );
    expect(stripFillerOpeners("Looking at the screen, the error is a missing semicolon on line 12.")).toBe(
      "The error is a missing semicolon on line 12.",
    );
    expect(stripFillerOpeners("I can help: the answer is 42 because both terms cancel.")).toBe(
      "The answer is 42 because both terms cancel.",
    );
    expect(stripFillerOpeners("Sure! To answer your question: yes, the call is idempotent.")).toBe(
      "Yes, the call is idempotent.",
    );
  });

  // Every one of these carries the answer, the diagnosis or the opener (AI-003).
  const MUST_SURVIVE = [
    "Let's go with option B. It keeps the index small.",
    "Let's start with the Kafka migration I led: it cut lag from minutes to seconds.",
    "The error shows that `user` is undefined because `fetchUser` isn't awaited. Add `await` before the call.",
    "This code displays a race condition: two writers share the counter. Guard it with a mutex.",
    "The code requires Python 3.11. Upgrade the runtime and rerun the build.",
    "Sure — I led the migration at FinCo and cut costs by a third.",
    "Of course not — the lock is released when the guard drops.",
    "Absolutely not: the call mutates shared state.",
  ];

  it.each(MUST_SURVIVE)("keeps a first sentence that carries the answer: %s", (text) => {
    expect(stripFillerOpeners(text)).toBe(text);
  });

  it.each(["spoken", "written", "code", "choice", "debug"] as const)(
    "never strips restatements from %s answers, whose text is the deliverable",
    (shape) => {
      const text = "Let me walk you through how I scaled the pipeline. We moved the queue to Kafka.";
      expect(stripFillerOpeners(text, shape)).toBe(text);
      expect(stripFillerOpeners(`Great question! ${text}`, shape)).toBe(text);
    },
  );

  it("never strips a restatement when no answer would remain", () => {
    expect(stripFillerOpeners("The question is asking about caching.")).toBe("The question is asking about caching.");
    expect(stripFillerOpeners("Let's break this down. Done.")).toBe("Let's break this down. Done.");
  });

  it("does not cap spoken or written answers, whatever the style", () => {
    const paragraphs = Array.from({ length: 20 }, (_, i) =>
      `Spoken paragraph ${i} carries exactly ten words to the total count.`,
    ).join("\n\n");
    const capped = optimizeResponse(response(paragraphs, { type: "suggestion" }), {
      style: STYLE_CONCISE,
      mode: makeMode(),
      shape: "explain",
    });
    const spoken = optimizeResponse(response(paragraphs, { type: "suggestion" }), {
      style: STYLE_CONCISE,
      mode: makeMode(),
      shape: "spoken",
    });
    const words = (text: string) => text.split(/\s+/).filter((w) => w.length > 0).length;
    expect(words(capped.content)).toBeLessThanOrEqual(135);
    expect(words(spoken.content)).toBe(words(paragraphs));
    expect(spoken.content).toContain("Spoken paragraph 19");
  });
});

describe("the optimizer agrees with the shape-aware ceiling (AI-006)", () => {
  it.each(["design", "summary"] as const)("does not cap a concise %s answer", (shape) => {
    const paragraphs = Array.from({ length: 20 }, (_, i) => `Part ${i} of the answer carries exactly ten words here.`).join(
      "\n\n",
    );
    const optimized = optimizeResponse(response(paragraphs), { style: STYLE_CONCISE, mode: makeMode(), shape });
    expect(optimized.content).toContain("Part 19");
  });
});

describe("spoken and written answers carry only the words (AI-012)", () => {
  const leaked = "## Suggested response\nHappy to walk you through the pricing.\n\n**Why it works:** it mirrors the buyer.";

  it.each(["spoken", "written"] as const)("drops a leading heading and a trailing rationale from a %s answer", (shape) => {
    const optimized = optimizeResponse(response(leaked), { style: STYLE_CONCISE, mode: makeMode(), shape });
    expect(optimized.content).toBe("Happy to walk you through the pricing.");
  });

  it("keeps headings and rationale in an explanation", () => {
    const optimized = optimizeResponse(response(leaked), { style: STYLE_CONCISE, mode: makeMode(), shape: "explain" });
    expect(optimized.content).toContain("## Suggested response");
    expect(optimized.content).toContain("Why it works");
  });
});

describe("cleaning never empties an answer", () => {
  it("keeps an answer that is only an opener", () => {
    const response = { id: "r", requestId: "q", modeId: "general", type: "answer", content: "Sure!", createdAt: "2026-11-29T00:00:00Z" } as const;
    const style = { length: "concise", tone: "natural" } as never;
    expect(optimizeResponse({ ...response }, { style, mode: { id: "general" } as never }).content.length).toBeGreaterThan(0);
  });
});

describe("words to say keep their natural opener", () => {
  it.each(["Absolutely, I'd start with the customer.", "Sure, I can walk you through that project.", "Of course, happy to explain my role there."])(
    "keeps %j in a spoken answer",
    (text) => {
      expect(stripFillerOpeners(text, "spoken")).toBe(text);
    },
  );

  it("still removes assistant filler from a spoken answer", () => {
    expect(stripFillerOpeners("Great question! I led the migration.", "spoken")).toBe("I led the migration.");
  });

  it("still removes it from an explanation", () => {
    expect(stripFillerOpeners("Sure! A mutex is a lock.", "explain")).toBe("A mutex is a lock.");
  });
});
