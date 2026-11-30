/**
 * A provider that drops a stream mid-answer (Gemini sends `{"error": 503}` as
 * a frame when it is overloaded): the text that had arrived used to be thrown
 * away for an error. One quiet retry; the answer is what the user sees.
 */

import { createResponseEngine } from "@/ai/engine";
import { setTransport } from "@/lib/tauri/transport";
import type { AIChunk, AIRequest, BlueyError, BlueyResponse } from "@/lib/types";
import { FakeTransport } from "../fixtures/helpers/fake-transport";
import { makeMode, makeSettings, makeSnapshot } from "../fixtures/helpers/builders";

const FULL = JSON.stringify({ responseType: "answer", content: "B — the composite index covers the predicate." });
const HALF = '{"responseType":"answer","content":"B — the composite';

type Step = { text: string; error?: BlueyError };

const overloaded: BlueyError = {
  kind: "network",
  code: "network.http_5xx",
  message: "Gemini is overloaded",
  recoverable: true,
  recovery: { type: "retry" },
};
const refused: BlueyError = { kind: "ai", code: "ai.blocked_safety", message: "refused", recoverable: false };

describe("a stream that fails mid-answer", () => {
  let fake: FakeTransport;

  beforeEach(() => {
    fake = new FakeTransport();
    fake.handle("documents_retrieve", () => []);
    fake.handle("responses_save", ({ response }) => response);
    fake.handle("ai_cancel", () => true);
    setTransport(fake);
  });

  async function ask(steps: Step[]) {
    let call = 0;
    fake.setAIScript((request: AIRequest, emit: (chunk: AIChunk) => void) => {
      const step = steps[Math.min(call, steps.length - 1)]!;
      call += 1;
      if (step.text.length > 0) emit({ type: "delta", requestId: request.requestId, text: step.text });
      if (step.error) emit({ type: "failed", requestId: request.requestId, error: step.error });
      else emit({ type: "completed", requestId: request.requestId, finishReason: "stop", totalMs: 10 });
    });
    const engine = createResponseEngine({ now: () => new Date("2026-11-29T10:00:00.000Z") });
    const errors: BlueyError[] = [];
    const handle = engine.ask(
      {
        trigger: "typed",
        instruction: "Which index should I add?",
        captureScreen: false,
        snapshot: makeSnapshot(),
        mode: makeMode(),
        settings: makeSettings(),
      },
      { onError: (error) => errors.push(error) },
    );
    const result: BlueyResponse | null = await handle.done;
    return { result, errors, requests: fake.callsFor("ai_stream").map((c) => c.request) };
  }

  it("retries once and shows the complete answer", async () => {
    const { result, errors, requests } = await ask([{ text: HALF, error: overloaded }, { text: FULL }]);
    expect(errors).toEqual([]);
    expect(requests).toHaveLength(2);
    expect(requests[1]!.requestId).toBe(`${requests[0]!.requestId}_s2`);
    expect(requests[1]!.trace).toBeUndefined();
    expect(result?.content).toBe("B — the composite index covers the predicate.");
  });

  it("keeps what the first attempt wrote, marked cut short, when the retry fails too", async () => {
    const { result, errors, requests } = await ask([{ text: HALF, error: overloaded }]);
    expect(requests).toHaveLength(2);
    expect(errors).toEqual([]);
    expect(result?.content).toBe("B — the composite");
    expect(result?.truncated).toBe(true);
  });

  it("reports the failure when nothing readable had arrived — never a third request", async () => {
    const { result, errors, requests } = await ask([{ text: '{"responseType":"ans', error: overloaded }]);
    expect(result).toBeNull();
    expect(requests).toHaveLength(2);
    expect(errors.map((e) => e.code)).toEqual(["network.http_5xx"]);
  });

  it("does not retry a refusal", async () => {
    const { errors, requests } = await ask([{ text: HALF, error: refused }, { text: FULL }]);
    expect(requests).toHaveLength(1);
    expect(errors.map((e) => e.code)).toEqual(["ai.blocked_safety"]);
  });

  it("leaves a failure before any text to the backend's own failover", async () => {
    const { errors, requests } = await ask([{ text: "", error: overloaded }, { text: FULL }]);
    expect(requests).toHaveLength(1);
    expect(errors.map((e) => e.code)).toEqual(["network.http_5xx"]);
  });
});
