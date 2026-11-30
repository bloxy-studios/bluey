/**
 * classifyIntent reading the screen: the union of OCR and accessibility text
 * (CTX-011), the vision gate (CTX-009) and ⌘↵ keeping the screen as the
 * subject when a question was heard earlier (CTX-001).
 */

import { classifyIntent } from "@/context/relevance";
import type { AccessibilityContext, ContextSnapshot, OCRContext } from "@/lib/types";
import { makeMode, makeSegment, makeSnapshot } from "../../fixtures/helpers/builders";

const NOW = () => new Date("2026-09-07T09:05:00.000Z");
const SCREEN = { width: 1600, height: 1000, frameId: "f1" };

function ocr(text: string): OCRContext {
  return { blocks: [], text, level: "fast", languages: ["en"], durationMs: 1 };
}

function ax(visibleText: string, focusedValue?: string): AccessibilityContext {
  return {
    application: { name: "Google Chrome", bundleId: "com.google.Chrome", pid: 1 },
    elements: [],
    visibleText,
    truncated: false,
    capturedAt: NOW().toISOString(),
    ...(focusedValue ? { focusedElement: { role: "AXTextArea", value: focusedValue, depth: 1 } } : {}),
  };
}

function screenSnapshot(overrides: Partial<ContextSnapshot>): ContextSnapshot {
  return makeSnapshot({ screen: SCREEN, ...overrides });
}

const MCQ = [
  "Question 3 of 20",
  "What does HTTP stand for?",
  "A. HyperText Transfer Protocol",
  "B. High Transfer Text Process",
  "C. Hyperlink Text Transport",
].join("\n");

const PROBLEM = [
  "Given an array of integers nums and an integer target, return indices of the two numbers that add up to target.",
  "Example 1:",
  "Input: nums = [2,7,11,15], target = 9",
  "Output: [0,1]",
  "Constraints:",
  "2 <= nums.length <= 10^4",
].join("\n");

describe("classifyIntent reads the whole screen, not only OCR (CTX-011)", () => {
  it("detects a multiple choice that only the accessibility text carries", () => {
    const intent = classifyIntent({
      snapshot: screenSnapshot({ ocr: ocr(""), accessibility: ax(MCQ) }),
      mode: makeMode(),
      trigger: "shortcut_capture",
      now: NOW,
    });
    expect(intent.answerShape).toBe("choice");
  });

  it("routes a problem statement in the focused editor to coding", () => {
    const intent = classifyIntent({
      snapshot: screenSnapshot({ ocr: ocr(""), accessibility: ax("", PROBLEM) }),
      mode: makeMode(),
      trigger: "shortcut_capture",
      now: NOW,
    });
    expect(intent.task).toBe("coding");
    expect(intent.answerShape).toBe("code");
  });
});

const CHART_OCR = [
  "Quarterly revenue by region",
  "Legend: North America  Europe  APAC",
  "Q1 Q2 Q3 Q4",
  "0",
  "25",
  "50",
  "75",
  "100",
  "Revenue ($M)",
  "Source: internal finance dashboard, FY2026 figures, updated weekly by the analytics team.",
].join("\n");
const BROWSER_CHROME =
  "Back Forward Reload Address and search bar Bookmarks Tab search Extensions Profile ".repeat(3);

describe("the vision gate (CTX-009)", () => {
  it("attaches the screenshot for a chart on ⌘↵ even when AX chrome and labels add text", () => {
    const intent = classifyIntent({
      snapshot: screenSnapshot({
        ocr: ocr(`${CHART_OCR}\n${"Revenue grew in every region. ".repeat(4)}`),
        accessibility: ax(BROWSER_CHROME),
      }),
      mode: makeMode(),
      trigger: "shortcut_capture",
      now: NOW,
    });
    expect(intent.visionRequired).toBe(true);
  });

  it("measures text sufficiency on OCR only — accessibility chrome does not make a sparse screen textual", () => {
    const intent = classifyIntent({
      snapshot: screenSnapshot({ ocr: ocr("Figure"), accessibility: ax(BROWSER_CHROME) }),
      mode: makeMode(),
      trigger: "shortcut_capture",
      now: NOW,
    });
    expect(intent.visionRequired).toBe(true);
  });

  it("keeps a dense article text-only", () => {
    const article = "The committee met on Tuesday to review the proposal and agreed on the timeline. ".repeat(
      8,
    );
    const intent = classifyIntent({
      snapshot: screenSnapshot({ ocr: ocr(article), accessibility: ax(BROWSER_CHROME) }),
      mode: makeMode(),
      trigger: "shortcut_capture",
      now: NOW,
    });
    expect(intent.visionRequired).toBe(false);
  });
});

describe("⌘↵ keeps the screen as the subject (CTX-001)", () => {
  const heard = {
    segments: [
      makeSegment({ id: "s1", text: "I'll share a problem with you now.", startTime: 0, endTime: 2 }),
      makeSegment({ id: "s2", text: "Can you see my screen?", startTime: 3, endTime: 5 }),
    ],
    windowSeconds: 180,
  };
  const modes = [
    makeMode(),
    makeMode({ id: "interview", responseSchema: "suggested-response" }),
    makeMode({ id: "coding-interview", responseSchema: "coding" }),
  ];

  for (const mode of modes) {
    it(`solves the problem on screen, not the question heard earlier (${mode.id})`, () => {
      const intent = classifyIntent({
        snapshot: screenSnapshot({ ocr: ocr(PROBLEM), transcript: heard }),
        mode,
        trigger: "shortcut_capture",
        now: NOW,
      });
      expect(intent.task).toBe("coding");
      expect(intent.schemaId).toBe("coding");
      expect(intent.answerShape).toBe("code");
    });
  }

  it("still answers the heard question on ⌘⇧↵ (what do I say next)", () => {
    const intent = classifyIntent({
      snapshot: screenSnapshot({ ocr: ocr("Inbox (3)"), transcript: heard }),
      mode: makeMode({ id: "interview", responseSchema: "suggested-response" }),
      trigger: "shortcut_generate",
      now: NOW,
    });
    expect(intent.answerShape).toBe("spoken");
  });
});

describe("⌘↵ in Interview mode keeps the answer spoken", () => {
  const interview = makeMode({ id: "interview", responseSchema: "suggested-response", group: "Looking for work" });
  const design = makeMode({ id: "system-design", responseSchema: "system-design", group: "Looking for work" });
  const capture = (text: string, mode = interview) =>
    classifyIntent({ snapshot: screenSnapshot({ ocr: ocr(text) }), mode, trigger: "shortcut_capture", now: NOW });

  it("does not turn a behavioural question into a design document over the word scale", () => {
    const intent = capture(
      "Question 4 of 12\nTell me about a time you helped a team scale its release process.\nWe are a distributed team.",
    );
    expect(intent.task).toBe("answer");
    expect(intent.answerShape).toBe("spoken");
    expect(intent.voice).toBe("speak-as-user");
  });

  it("still treats an explicit design ask as design", () => {
    expect(capture("Design a URL shortener that handles 100M links a month.").task).toBe("system_design");
  });

  it("keeps the loose cues in System Design mode", () => {
    const intent = classifyIntent({
      snapshot: makeSnapshot({}),
      mode: design,
      trigger: "typed",
      instruction: "How does it scale to ten regions?",
      now: NOW,
    });
    expect(intent.task).toBe("system_design");
  });

  it("does not read two ordinary bullets as a multiple-choice question", () => {
    const intent = capture("Why do you want to work here?\n• Remote-first team\n• Series B, 120 people");
    expect(intent.answerShape).toBe("spoken");
  });
});

describe("heard interview questions stay words to say", () => {
  const interview = makeMode({ id: "interview", responseSchema: "suggested-response", group: "Looking for work" });
  const meeting = makeMode({ id: "meeting", responseSchema: "meeting" });
  const heardQuestion = (text: string, mode = interview) =>
    classifyIntent({
      snapshot: makeSnapshot({}),
      mode,
      trigger: "detected_event",
      detectedEvent: {
        id: "evt",
        type: "question",
        confidence: 0.9,
        requiresResponse: true,
        text,
        segmentIds: [],
        speaker: "Interviewer",
        detectedAt: NOW().toISOString(),
      },
      now: NOW,
    });
  const typed = (text: string, mode = interview) =>
    classifyIntent({ snapshot: makeSnapshot({}), mode, trigger: "typed", instruction: text, now: NOW });

  it.each([
    "How do you usually debug a production issue?",
    "Tell me about a time you had to refactor a large codebase.",
    "What's your favourite algorithm and why?",
    "Compare your last two roles for me.",
    "How would you contrast working at a startup versus a big company?",
    "Can you summarize your experience in two minutes?",
    "Give me a quick recap of your career so far.",
  ])("answers %j aloud, in the first person", (text) => {
    const intent = heardQuestion(text);
    expect(intent.answerShape).toBe("spoken");
    expect(intent.voice).toBe("speak-as-user");
    expect(intent.schemaId).toBe("suggested-response");
  });

  it("still writes code when the interviewer asks for code", () => {
    expect(heardQuestion("Can you implement a function that reverses a linked list?").task).toBe("coding");
  });

  it("still grades two labelled responses", () => {
    expect(heardQuestion("Which response is better, Response A or Response B?").answerShape).toBe("compare");
  });

  it("still summarizes a meeting on request", () => {
    expect(heardQuestion("Can you recap where we landed?", meeting).task).toBe("summarization");
  });

  it("treats a typed interview question as words to say unless I ask for an explanation", () => {
    expect(typed("Why is consistency hard in distributed systems?").voice).toBe("speak-as-user");
    expect(typed("Explain what a mutex is so I understand it").voice).toBe("explain-to-user");
  });
});

describe("a technical interview mode asked something about me on screen", () => {
  const coding = makeMode({ id: "coding", responseSchema: "coding", group: "Looking for work" });
  const design = makeMode({ id: "system-design", responseSchema: "system-design", group: "Looking for work" });
  const capture = (text: string, mode: ReturnType<typeof makeMode>) =>
    classifyIntent({ snapshot: screenSnapshot({ ocr: ocr(text) }), mode, trigger: "shortcut_capture", now: NOW });

  it.each([
    ["Question 2 of 8\nTell me about a time you disagreed with a teammate.", coding, "behavioral"],
    ["Interview prep\nWhy do you want to work at Acme?", design, "suggested-response"],
    ["Warm-up\nTell me about yourself.", coding, "suggested-response"],
  ] as const)("answers %j as words to say", (text, mode, schema) => {
    const intent = capture(text, mode);
    expect(intent.schemaId).toBe(schema);
    expect(intent.answerShape).toBe("spoken");
    expect(intent.voice).toBe("speak-as-user");
  });

  it("keeps a non-personal screen question on the answer schema", () => {
    expect(capture("Glossary\nWhat does the acronym CAP stand for?", design).schemaId).toBe("answer");
  });
});

describe("Regenerate reads the question the way the original ask did", () => {
  const interview = makeMode({ id: "interview", responseSchema: "suggested-response", group: "Looking for work" });

  it("keeps the screen as the subject when a ⌘↵ answer is regenerated", () => {
    const snapshot = screenSnapshot({
      ocr: ocr(PROBLEM),
      transcript: { segments: [makeSegment({ source: "system", text: "Can you see my screen?" })], windowSeconds: 120 },
    });
    const first = classifyIntent({ snapshot, mode: interview, trigger: "shortcut_capture", now: NOW });
    const again = classifyIntent({
      snapshot,
      mode: interview,
      trigger: "regenerate",
      originalTrigger: "shortcut_capture",
      now: NOW,
    });
    expect(again.task).toBe(first.task);
    expect(again.schemaId).toBe(first.schemaId);
    expect(again.voice).toBe(first.voice);
  });
});
