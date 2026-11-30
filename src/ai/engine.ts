/**
 * Response engine: the intelligence-layer entry point implementing
 * `ResponseEngine` (src/lib/engine-contract.ts).
 *
 * ask():  capturing → analyzing (retrieval + fusion + budget + intent) →
 *         thinking (request build) → streaming (fence-safe drafts; one retry
 *         with double the budget when the output was cut short) → done
 *         (structured parse with salvage, optimize, persist, events).
 * prepare(): the same pipeline for a detected question — silent and cached by
 *         event id for ⌘⇧↵, or streamed live through the caller's callbacks
 *         (Settings → AI → Show suggestions).
 * classify(): heuristics first, fast-model refinement in the 0.4–0.7 band.
 * summarizeSession(): mode-structured post-session summary.
 *
 * Stale protection: a monotonic GenerationGate per scope — a newer ask always
 * wins; stale streams are cancelled and never overwrite newer output.
 */

import * as z from "zod";
import {
  PREPARED_TTL_MS,
  type AskInput,
  type ClassifyInput,
  type EngineCallbacks,
  type EngineHandle,
  type EnginePhase,
  type ResponseEngine,
  type SummarizeInput,
} from "@/lib/engine-contract";
import { truncatedAnswerError, unreadableAnswerError } from "@/lib/errors/answers";
import { bluey } from "@/lib/tauri/api";
import { eventBus } from "@/lib/tauri/event-bus";
import {
  toBlueyError,
  type AIChunk,
  type AIRequest,
  type BlueyResponse,
  type Citation,
  type ContextItem,
  type ContextSnapshot,
  type DeepResearchRequest,
  type DetectedEvent,
  type DetectedEventType,
  type LatencyTrace,
  type ModelSelection,
  type ResponseSection,
  type ResponseSelection,
  type RetrievalQuery,
  type RetrievedChunk,
  type ScrapeResult,
  type SearchResult,
  type Session,
  type SessionEvent,
  type SessionEventType,
  type SessionSummary,
  type SnapshotOptions,
  type StructuredModelOutput,
  type TraceStamps,
} from "@/lib/types";
import { useAuthStore } from "@/lib/auth/auth-store";
import { allocateBudget, defaultContextBudget } from "@/context/budget";
import { estimateTokens, fuseContext } from "@/context/fusion";
import { classifyIntent, forLiveSuggestion, type Intent } from "@/context/relevance";
import { retrieveRelevantContext } from "@/context/retrieval";
import { buildNativeSnapshot, enrichSnapshot } from "@/context/snapshot";
import { outputSchemaFor, parseJsonLoose, parseStructuredOutput } from "@/modes/schemas";
import { effectiveStyle } from "@/modes/registry";
import { classifySegment } from "@/transcript/classifier";
import { assertCloudAiAllowed, cloudAiAllowed } from "./cloud-gate";
import { GenerationGate } from "./generations";
import { assembleMetrics, emitDevMetrics } from "./metrics";
import { PromptBuilder, type VisionAttachment } from "./prompt-builder";
import { afterNextPaint, perfNow } from "./trace";
import { CLASSIFICATION_SYSTEM, classificationUser } from "./prompts";
import { buildAIRequest, maxOutputTokensFor } from "./request";
import {
  decideResearch,
  buildPublicQuery,
  keptResearchCitations,
  runResearch,
  OPTIMISTIC_AVAILABILITY,
  type ResearchOutcome,
} from "./research";
import { generateSessionSummary } from "@/sessions/summary";
import { optimizeResponse } from "./optimizer";
import {
  CodeFenceBuffer,
  draftSafeText,
  extractPartialStringField,
  streamRequest,
  type StreamHandle,
  type StreamOutcome,
} from "./stream";

// ── Injectable dependencies ─────────────────────────────────────────────────

export interface EngineApi {
  context: { buildSnapshot(args: { options: SnapshotOptions }): Promise<ContextSnapshot> };
  documents: { retrieve(args: { query: RetrievalQuery }): Promise<RetrievedChunk[]> };
  ai: {
    stream(request: AIRequest, onChunk: (chunk: AIChunk) => void): Promise<void>;
    cancel(args: { requestId: string }): Promise<boolean>;
    cancelAll(): Promise<number>;
    /** The fast-path trace's late stamps (first paint, done) — optional, best-effort (ADR 0010 §2). */
    reportTrace?(args: { requestId: string; stamps: TraceStamps }): Promise<LatencyTrace | null>;
  };
  responses: { save(args: { response: BlueyResponse }): Promise<BlueyResponse> };
  session: {
    addEvent(args: {
      sessionId: string;
      type: SessionEventType;
      title: string;
      detail?: string;
      refs?: Record<string, string>;
      confidence?: number;
    }): Promise<SessionEvent>;
    saveSummary(args: { summary: Omit<SessionSummary, "id" | "createdAt"> }): Promise<SessionSummary>;
  };
  research: {
    search(args: { query: string; numResults?: number }): Promise<SearchResult[]>;
    scrape(args: { url: string }): Promise<ScrapeResult>;
    deepStart(args: { request: DeepResearchRequest }): Promise<void>;
    deepCancel(args: { jobId: string }): Promise<boolean>;
    available(): Promise<{ search: boolean; scrape: boolean; deepAgent: boolean }>;
  };
}

export type EngineBus = Pick<typeof eventBus, "emit" | "on">;

export interface EngineDeps {
  api?: EngineApi;
  bus?: EngineBus;
  now?: () => Date;
  idGen?: () => string;
  /** Deep-research wall clock cap in ms (default 90s). */
  researchTimeoutMs?: number;
}

const SCOPE_ASK = "ask";
const SCOPE_PREPARE = "prepare";
const SCOPE_LIVE = "live";

export const PREPARED_CACHE_MAX = 5;
/**
 * How long the optional fast-model classification may take to overrule the
 * heuristic: a later verdict is ignored, so it can never delay or reorder a
 * question already being answered.
 */
export const CLASSIFY_REFINE_DEADLINE_MS = 700;
export { PREPARED_TTL_MS };

interface PreparedEntry {
  response: BlueyResponse;
  at: number;
}

/** Provider-side failures that a second attempt usually survives. */
const TRANSIENT_STREAM_ERRORS: ReadonlySet<string> = new Set([
  "network.http_5xx",
  "network.stream",
  "network.timeout",
]);

/** A stream that had started answering and then failed for a transient reason. */
function diedMidAnswer(outcome: StreamOutcome): boolean {
  return (
    outcome.finishReason === "error" &&
    outcome.text.length > 0 &&
    outcome.error !== undefined &&
    TRANSIENT_STREAM_ERRORS.has(outcome.error.code)
  );
}

/** Characters of a reply read before deciding it is prose, not a JSON envelope. */
const PROSE_PROBE_CHARS = 16;
/** How long a finished answer waits for its own save before it is shown anyway. */
const PERSIST_WAIT_MS = 1_500;

class CancelledError extends Error {
  constructor() {
    super("cancelled");
    this.name = "CancelledError";
  }
}

// Strict-mode providers answer optional fields with `null` (see `src/modes/schemas.ts`).
const classifyRefinement = z.object({
  type: z.string(),
  requiresResponse: z.boolean().nullish(),
  confidence: z.number().min(0).max(1).nullish(),
});

const DETECTED_TYPES: readonly DetectedEventType[] = [
  "question",
  "behavioral_question",
  "technical_question",
  "coding_problem",
  "objection",
  "buying_signal",
  "pricing_concern",
  "competitor_mention",
  "decision",
  "action_item",
  "topic_change",
  "important_statement",
  "follow_up",
];

// ── Pipeline result plumbing ────────────────────────────────────────────────

interface PipelineOptions {
  requestId: string;
  generation: number;
  scope: string;
  /** Prepared for later: no persistence, no session events, `response.prepared = true`. */
  silent: boolean;
  /** Work the user did not start (prepare/live): Rust keeps it out of the app state machine. */
  background: boolean;
  /** Always honoured — a silent preparation simply passes none. */
  callbacks: EngineCallbacks;
  isCancelled(): boolean;
  /**
   * Aborted when the request is cancelled (Esc/Stop, a manual ask, a newer request):
   * slow side work such as research listens to it to stop early.
   */
  signal: AbortSignal;
  onStreamHandle(handle: StreamHandle): void;
}

export function createResponseEngine(deps: EngineDeps = {}): ResponseEngine {
  const api: EngineApi = deps.api ?? bluey;
  const bus: EngineBus = deps.bus ?? eventBus;
  const now = deps.now ?? (() => new Date());
  const idGen = deps.idGen ?? (() => crypto.randomUUID());

  const gate = new GenerationGate();
  const prepared = new Map<string, PreparedEntry>();

  function isStale(scope: string, generation: number): boolean {
    return gate.isStale(scope, generation);
  }

  function checkAlive(opts: PipelineOptions): void {
    if (opts.isCancelled() || isStale(opts.scope, opts.generation)) throw new CancelledError();
  }

  function phase(opts: PipelineOptions, value: EnginePhase): void {
    opts.callbacks.onPhase?.(value, opts.requestId);
  }

  // ── Research (best-effort, never fails the ask) ───────────────────────────

  async function maybeResearch(input: AskInput, opts: PipelineOptions): Promise<ResearchOutcome | null> {
    const instruction = input.instruction?.trim();
    if (!instruction || !input.settings.ai.researchEnabled) return null;
    const policyDepth = decideResearch({
      instruction,
      mode: input.mode,
      settings: input.settings,
      availability: OPTIMISTIC_AVAILABILITY,
      now,
    });
    if (policyDepth === "none") return null;
    const availability = await api.research
      .available()
      .catch(() => ({ search: false, scrape: false, deepAgent: false }));
    const depth = decideResearch({
      instruction,
      mode: input.mode,
      settings: input.settings,
      availability,
      now,
    });
    if (depth === "none") return null;
    // The user's names go in explicitly: the public query never carries them (SEC-013).
    const user = useAuthStore.getState().user;
    const query = buildPublicQuery(instruction, {
      names: [user?.firstName, user?.lastName, user?.email?.split("@")[0]],
    });
    if (query.length === 0) return null;
    return runResearch(depth, query, {
      jobId: `res_${idGen()}`,
      api,
      bus,
      timeoutMs: deps.researchTimeoutMs,
      availability,
      // A cancelled or superseded ask stops its research job (AI-010): the signal
      // aborts at once on cancel, the predicate also catches supersede.
      signal: opts.signal,
      isCancelled: () => opts.isCancelled() || isStale(opts.scope, opts.generation),
    });
  }

  // ── Final response assembly ───────────────────────────────────────────────

  /** Provenance for the HUD: which model answered, and why when the router fell back. */
  function toResponseSelection(selection: ModelSelection | undefined): ResponseSelection | undefined {
    if (!selection) return undefined;
    return {
      role: selection.role,
      providerId: selection.providerId,
      model: selection.model,
      ...(selection.reason.includes("→ fallback") ? { fallbackReason: selection.reason } : {}),
    };
  }

  function toSections(parsed: StructuredModelOutput): ResponseSection[] | undefined {
    if (!parsed.sections || parsed.sections.length === 0) return undefined;
    return parsed.sections.map((section, index) => ({ id: `sec_${index + 1}`, ...section }));
  }

  function mergeCitations(
    parsed: StructuredModelOutput,
    research: ResearchOutcome | null,
  ): Citation[] | undefined {
    const merged: Citation[] = [];
    const seen = new Set<string>();
    for (const citation of research?.citations ?? []) {
      if (seen.has(citation.url)) continue;
      seen.add(citation.url);
      merged.push(citation);
    }
    // With web research in the prompt, the answer may only cite what research
    // found — any other URL is invented. Answer ids get their own prefix: deep
    // research citations are already `cit_N` (AI-009).
    const researched = (research?.citations.length ?? 0) > 0;
    (parsed.citations ?? []).forEach((citation, index) => {
      if (seen.has(citation.url) || researched) return;
      seen.add(citation.url);
      merged.push({ id: `ans_${index + 1}`, ...citation });
    });
    return merged.length > 0 ? merged : undefined;
  }

  // ── The core pipeline ─────────────────────────────────────────────────────

  async function runPipeline(input: AskInput, opts: PipelineOptions): Promise<BlueyResponse> {
    // Privacy master switch: nothing is captured or sent while Cloud AI is off.
    assertCloudAiAllowed(input.settings);
    const startedAt = now().getTime();

    // The fast-path trace (ADR 0010 §2): WebView stamps are offsets from the
    // moment the native snapshot reply arrived; Rust merges them by request id.
    const askStartedTs = perfNow();
    let anchorTs = askStartedTs;
    let anchorRust: number | undefined;
    let ipcMs: number | undefined;
    let snapshotReadyMs: number | undefined;
    let captureDoneMs: number | undefined;
    let imageBytes: number | undefined;
    let imagePx: number | undefined;

    // Phase: capturing ──────────────────────────────────────────────────────
    if (input.captureScreen && input.screenAllowed !== false && !input.snapshot) phase(opts, "capturing");
    let snapshot: ContextSnapshot;
    if (input.snapshot) {
      snapshot = input.snapshot;
    } else {
      const invokeTs = perfNow();
      snapshot = await buildNativeSnapshot({
        mode: input.mode,
        settings: input.settings,
        trigger: input.trigger,
        captureScreen: input.captureScreen,
        screenAllowed: input.screenAllowed,
        transcriptWindowSeconds: input.transcriptWindowSeconds,
        detectedEvent: input.detectedEvent,
        background: opts.background,
        api,
      });
      const replyTs = perfNow();
      anchorTs = replyTs;
      snapshotReadyMs = 0;
      const nativeTrace = snapshot.trace;
      if (nativeTrace) {
        anchorRust = nativeTrace.replyMs;
        const nativeMs = nativeTrace.replyMs - nativeTrace.startedMs;
        ipcMs = Math.max(0, replyTs - invokeTs - nativeMs);
        captureDoneMs = nativeTrace.captureDoneMs;
        imageBytes = nativeTrace.imageBytes;
        imagePx = nativeTrace.imagePx;
      }
    }
    checkAlive(opts);

    // Phase: analyzing ──────────────────────────────────────────────────────
    phase(opts, "analyzing");
    const retrieved = await retrieveRelevantContext({
      instruction: input.instruction,
      snapshot,
      mode: input.mode,
      session: input.session,
      settings: input.settings,
      api,
    });
    const retrievalDoneMs = perfNow() - anchorTs;
    checkAlive(opts);

    const research = await maybeResearch(input, opts);
    checkAlive(opts);

    snapshot = enrichSnapshot(snapshot, {
      mode: input.mode,
      settings: input.settings,
      session: input.session,
      instruction: input.instruction,
      previousResponses: input.previousResponses,
      retrieved,
      sessionEvents: input.sessionEvents,
      sessionNotes: input.sessionNotes,
      sessionDocumentIds: input.sessionDocumentIds,
    });

    const items: ContextItem[] = fuseContext(snapshot, {
      instruction: input.instruction,
      detectedEvent: input.detectedEvent,
    });
    // One item per page plus one for the snippets, so the budget keeps what fits (AI-002).
    for (const item of research?.items ?? []) {
      items.push({
        source: "document",
        content: item.content,
        relevance: item.relevance,
        tokens: estimateTokens(item.content),
        ref: item.ref,
      });
    }

    const classified: Intent = classifyIntent({
      instruction: input.instruction,
      snapshot,
      mode: input.mode,
      detectedEvent: input.detectedEvent,
      trigger: input.trigger,
      originalTrigger: input.originalTrigger,
      now,
    });
    // prepare() (silent or live) answers a heard question: instant over deep.
    const intent: Intent = opts.background ? forLiveSuggestion(classified) : classified;

    const style = effectiveStyle(input.mode, input.settings);
    const headroom = maxOutputTokensFor(style.length, intent.task, intent.answerShape, true);
    const budget = allocateBudget(items, defaultContextBudget(input.settings, headroom));
    const keptResearch =
      research && keptResearchCitations(research, new Set(budget.included.map((item) => item.ref ?? "")));
    const contextAssemblyMs = now().getTime() - startedAt;
    checkAlive(opts);

    // Phase: thinking ───────────────────────────────────────────────────────
    phase(opts, "thinking");
    const outputSchema = outputSchemaFor(intent.schemaId);
    let visionImage: VisionAttachment | undefined;
    if (intent.visionRequired && snapshot.screen?.image) {
      visionImage = {
        mediaType: (snapshot.screen.mimeType ?? "image/jpeg") as VisionAttachment["mediaType"],
        data: snapshot.screen.image,
      };
    }

    const builder = new PromptBuilder({
      mode: input.mode,
      style,
      schemaId: intent.schemaId,
      trigger: input.trigger,
      items: budget.included,
      instruction: input.instruction,
      detectedEvent: input.detectedEvent,
      answerShape: intent.answerShape,
      voice: intent.voice,
      outputSchema,
      visionImage,
      omittedNote: budget.omittedNote,
      outputLanguage: input.settings.general.outputLanguage,
      blueyName: input.settings.general.blueyName,
    });

    const request = buildAIRequest({
      requestId: opts.requestId,
      generation: opts.generation,
      intent,
      messages: builder.buildMessages(),
      contextTokens: budget.totalTokens,
      responseLength: style.length,
      session: input.session,
      outputSchema,
      now,
    });
    // Rust supersedes per (session, scope) and routes by the request's own mode role, so a
    // mode switch mid-flight cannot re-route it (MODE-012).
    request.scope = opts.scope;
    request.background = opts.background;
    if (input.mode.preferredModelRole) {
      // A mode that prefers the slow reasoning/research roles (System Design)
      // still gets its live suggestions from the default role.
      const preferred = input.mode.preferredModelRole;
      request.preferredModelRole =
        opts.background && (preferred === "reasoning" || preferred === "research") ? "default" : preferred;
    }
    const promptBuiltMs = perfNow() - anchorTs;
    let firstPaintMs: number | undefined;
    let firstPaintScheduled = false;

    // Phase: streaming ──────────────────────────────────────────────────────
    const responseId = `resp_${idGen()}`;
    const prompt = input.instruction ?? input.detectedEvent?.text;
    const baseResponse: BlueyResponse = {
      id: responseId,
      requestId: opts.requestId,
      sessionId: input.session?.id,
      modeId: input.mode.id,
      type: intent.responseType,
      content: "",
      prompt,
      createdAt: now().toISOString(),
    };

    let fenceBuffer = new CodeFenceBuffer();
    let lastDraftLength = -1;
    let streamingAnnounced = false;

    const streamInvokedMs = perfNow() - anchorTs;
    request.trace = {
      trigger: opts.silent ? "prepare" : input.trigger,
      anchorMs: anchorRust,
      ipcMs,
      shortcutMs: input.triggeredAtMs,
      captureDoneMs,
      imageBytes,
      imagePx,
      askStartedMs: askStartedTs - anchorTs,
      snapshotReadyMs,
      retrievalDoneMs,
      promptBuiltMs,
      streamInvokedMs,
    };

    // One streaming attempt; drafts restart when a retry replaces the first one.
    const streamOnce = (attempt: AIRequest): StreamHandle => {
      fenceBuffer = new CodeFenceBuffer();
      // `lastDraftLength` is kept: a length retry only paints once it outgrows the draft
      // already on screen, instead of wiping it and regrowing from nothing (LIVE-015).
      const handle = streamRequest(
        attempt,
        {
          onDelta: (delta, accumulated) => {
            if (opts.isCancelled() || isStale(opts.scope, opts.generation)) return;
            if (!streamingAnnounced) {
              streamingAnnounced = true;
              phase(opts, "streaming");
            }
            fenceBuffer.push(delta);
            // A model that answers a structured request in plain prose still
            // streams: without this nothing painted until the reply finished.
            const opening = accumulated.trimStart();
            const prose = opening.length >= PROSE_PROBE_CHARS && !opening.startsWith("{") && !opening.startsWith("`");
            const draftContent =
              attempt.outputSchema && !prose
                ? draftSafeText(extractPartialStringField(accumulated, "content") ?? "")
                : fenceBuffer.visible();
            if (draftContent.length > lastDraftLength) {
              lastDraftLength = draftContent.length;
              opts.callbacks.onDraft?.({ ...baseResponse, content: draftContent });
              if (!firstPaintScheduled) {
                firstPaintScheduled = true;
                afterNextPaint(() => {
                  if (firstPaintMs === undefined) firstPaintMs = perfNow() - anchorTs;
                });
              }
            }
          },
        },
        api,
        () => now().getTime(),
      );
      opts.onStreamHandle(handle);
      return handle;
    };

    let outcome: StreamOutcome = await streamOnce(request).done;
    /** Both attempts died mid-answer; the first one's text is kept as a cut-short answer. */
    let interrupted = false;

    // The provider dropped the stream mid-answer (Gemini sends a 503 as a frame
    // when it is overloaded): one quiet retry instead of an error over the text
    // already on screen. Failures before any text are the backend's to fail over.
    if (diedMidAnswer(outcome)) {
      checkAlive(opts);
      const { trace: _trace, ...untraced } = request;
      const retry = await streamOnce({ ...untraced, requestId: `${opts.requestId}_s2` }).done;
      if (retry.finishReason === "cancelled") throw new CancelledError();
      // The retry failed too: what the first attempt had written is still an
      // answer — shown as cut short (Regenerate) rather than lost to the error.
      const firstReadable =
        retry.finishReason === "error" && parseStructuredOutput(intent.schemaId, outcome.text) !== null;
      if (firstReadable) interrupted = true;
      else outcome = retry;
    }

    // The output budget cut the answer short (`finishReason: "length"`): one
    // retry with twice the room. Whatever finishes is then salvaged and
    // marked `truncated` — a half answer is never shown as raw JSON.
    let truncated = false;
    if (outcome.finishReason === "length") {
      checkAlive(opts);
      const { trace: _trace, ...untraced } = request;
      const retry = await streamOnce({
        ...untraced,
        requestId: `${opts.requestId}_r2`,
        maxOutputTokens: (request.maxOutputTokens ?? headroom) * 2,
      }).done;
      if (retry.finishReason === "cancelled") throw new CancelledError();
      // The better of the two is kept: a finished retry, else whichever attempt
      // has more readable answer in it — an errored, empty or shorter retry
      // never replaces a first attempt that could be salvaged.
      const readable = (attempt: StreamOutcome): number =>
        parseStructuredOutput(intent.schemaId, attempt.text)?.content.length ?? 0;
      const retryReadable = retry.finishReason === "error" ? 0 : readable(retry);
      if (retryReadable > 0 && (retry.finishReason === "stop" || retryReadable >= readable(outcome))) {
        outcome = retry;
      }
      truncated = outcome.finishReason === "length";
    }
    const doneMs = perfNow() - anchorTs;
    if (api.ai.reportTrace) {
      // Best-effort: the late half of the trace; never delays the answer.
      void api.ai
        .reportTrace({
          requestId: opts.requestId,
          stamps: { anchorMs: anchorRust, ipcMs, streamInvokedMs, firstPaintMs, doneMs },
        })
        .catch(() => null);
    }
    checkAlive(opts);
    if (outcome.finishReason === "cancelled") throw new CancelledError();
    if (interrupted) truncated = true;
    else if (outcome.finishReason === "error") {
      throw (
        outcome.error ?? {
          kind: "ai" as const,
          code: "ai.stream_failed",
          message: "The model stream failed",
          recoverable: true,
        }
      );
    }

    // Phase: done ───────────────────────────────────────────────────────────
    phase(opts, "done");
    const parsed: StructuredModelOutput | null = parseStructuredOutput(intent.schemaId, outcome.text);
    if (!parsed) {
      // Nothing showable — an empty reply, or an envelope with no readable
      // content in it. Raw JSON never reaches the HUD: this is a failure state
      // with Regenerate as the recovery.
      throw truncated ? truncatedAnswerError() : unreadableAnswerError();
    }
    const parserFellBack =
      parsed.responseType === "answer" &&
      parsed.sections === undefined &&
      parsed.content === outcome.text.trim();

    const metrics = assembleMetrics({
      snapshot,
      contextAssemblyMs,
      contextTokens: budget.totalTokens,
      outcome,
    });

    let response: BlueyResponse = {
      ...baseResponse,
      type: parserFellBack ? intent.responseType : parsed.responseType,
      title: parsed.title,
      content: parsed.content,
      sections: toSections(parsed),
      code: parsed.code,
      diagram: parsed.diagram,
      confidence: parsed.confidence,
      citations: mergeCitations(parsed, keptResearch),
      ...(research?.note ? { researchNote: research.note } : {}),
      metrics,
      createdAt: now().toISOString(),
      ...(truncated ? { truncated: true } : {}),
    };
    const selection = toResponseSelection(outcome.selection);
    if (selection) response.selection = selection;
    response = optimizeResponse(response, { style, mode: input.mode, shape: intent.answerShape });
    if (opts.silent) response.prepared = true;

    // Persist + events (best-effort; the response is already usable).
    if (!opts.silent) {
      // Saving must not hold a finished answer back from the screen: a slow or
      // stuck storage call gets a moment, then the answer goes on without it.
      await Promise.race([
        persistShown(response, input.session),
        new Promise<void>((resolve) => setTimeout(resolve, PERSIST_WAIT_MS)),
      ]);
      bus.emit("context.updated", { snapshot, reason: "response_generated" });
      emitDevMetrics(metrics, bus, now);
    }

    return response;
  }

  // ── persistence ───────────────────────────────────────────────────────────

  /** Save a shown answer and log `response_generated` (best-effort; the answer is already usable). */
  async function persistShown(response: BlueyResponse, session: Session | null | undefined): Promise<void> {
    try {
      await api.responses.save({ response });
    } catch {
      // Storage failures must not lose the answer.
    }
    if (!session) return;
    try {
      await api.session.addEvent({
        sessionId: session.id,
        type: "response_generated",
        title: "Response generated",
        detail: response.title,
        refs: { responseId: response.id, requestId: response.requestId },
      });
    } catch {
      // Best-effort.
    }
  }

  async function commitShown(response: BlueyResponse, session?: Session | null): Promise<BlueyResponse> {
    const { prepared: _prepared, ...rest } = response;
    const shown: BlueyResponse = { ...rest, sessionId: rest.sessionId ?? session?.id };
    await persistShown(shown, session);
    return shown;
  }

  // ── cancellation ──────────────────────────────────────────────────────────

  /**
   * One request's cancellation: aborts its signal, then cancels the live stream (or, before
   * the stream exists, the request id in Rust). Shared by `ask` and `prepare`.
   */
  function createCancellation(requestId: string) {
    const controller = new AbortController();
    let streamHandle: StreamHandle | null = null;
    return {
      signal: controller.signal,
      attach: (handle: StreamHandle) => {
        streamHandle = handle;
        // Cancelled while the stream was being started: stop it rather than let it run unseen.
        if (controller.signal.aborted) void handle.cancel();
      },
      cancel: async (): Promise<void> => {
        controller.abort();
        if (streamHandle) await streamHandle.cancel();
        else await api.ai.cancel({ requestId }).catch(() => false);
      },
    };
  }

  // ── ask ───────────────────────────────────────────────────────────────────

  function ask(input: AskInput, callbacks: EngineCallbacks = {}): EngineHandle {
    const requestId = `req_${idGen()}`;
    const generation = gate.next(SCOPE_ASK);

    // Supersede: cancel whatever was in flight for this window.
    const previous = gate.takeInflight(SCOPE_ASK);
    if (previous) void api.ai.cancel({ requestId: previous }).catch(() => false);
    gate.setInflight(SCOPE_ASK, requestId);

    const cancellation = createCancellation(requestId);
    const opts: PipelineOptions = {
      requestId,
      generation,
      scope: SCOPE_ASK,
      silent: false,
      background: false,
      callbacks,
      isCancelled: () => cancellation.signal.aborted,
      signal: cancellation.signal,
      onStreamHandle: cancellation.attach,
    };

    const done: Promise<BlueyResponse | null> = (async () => {
      try {
        const response = await runPipeline(input, opts);
        callbacks.onComplete?.(response);
        return response;
      } catch (error) {
        if (error instanceof CancelledError) {
          phase(opts, "cancelled");
          return null;
        }
        const blueyError = toBlueyError(error, "ai");
        callbacks.onError?.(blueyError, requestId);
        phase(opts, "error");
        return null;
      } finally {
        gate.clearInflight(SCOPE_ASK, requestId);
      }
    })();

    return { requestId, generation, cancel: cancellation.cancel, done };
  }

  // ── prepare / takePrepared ────────────────────────────────────────────────

  function purgeExpired(): void {
    const cutoff = now().getTime() - PREPARED_TTL_MS;
    for (const [key, entry] of prepared) {
      if (entry.at < cutoff) prepared.delete(key);
    }
  }

  /**
   * Live when the caller wants the finished answer (`onComplete`): drafts stream to it,
   * the response is persisted like any shown answer and is neither cached nor announced.
   * Otherwise silent: cached under the event id and announced as `response.prepared`.
   */
  async function prepare(input: AskInput, callbacks: EngineCallbacks = {}): Promise<BlueyResponse | null> {
    if (!input.settings.ai.proactivePreparation) return null;
    purgeExpired();
    const live = callbacks.onComplete !== undefined;
    const key = input.detectedEvent?.id ?? "generic";
    const cached = prepared.get(key);
    if (cached) {
      if (!live) return cached.response;
      prepared.delete(key);
      // Opened live: it is shown now, so it is saved like any shown answer (DATA-007).
      const shown = await commitShown(cached.response, input.session);
      callbacks.onComplete?.(shown);
      return shown;
    }

    const requestId = `req_${idGen()}`;
    // Live suggestions and silent preparations are separate supersede groups: a background
    // preparation must never cancel the suggestion the user is reading.
    const scope = live ? SCOPE_LIVE : SCOPE_PREPARE;
    const generation = gate.next(scope);
    const cancellation = createCancellation(requestId);
    callbacks.onHandle?.({ requestId, cancel: cancellation.cancel });
    const opts: PipelineOptions = {
      requestId,
      generation,
      scope,
      silent: !live,
      background: true,
      callbacks,
      isCancelled: () => cancellation.signal.aborted,
      signal: cancellation.signal,
      onStreamHandle: cancellation.attach,
    };
    try {
      const response = await runPipeline(input, opts);
      if (live) {
        callbacks.onComplete?.(response);
        return response;
      }
      purgeExpired();
      prepared.set(key, { response, at: now().getTime() });
      while (prepared.size > PREPARED_CACHE_MAX) {
        let oldestKey: string | undefined;
        let oldestAt = Number.POSITIVE_INFINITY;
        for (const [entryKey, entry] of prepared) {
          if (entry.at < oldestAt) {
            oldestAt = entry.at;
            oldestKey = entryKey;
          }
        }
        if (oldestKey === undefined) break;
        prepared.delete(oldestKey);
      }
      bus.emit("response.prepared", response);
      return response;
    } catch (error) {
      if (error instanceof CancelledError) {
        phase(opts, "cancelled");
        return null;
      }
      callbacks.onError?.(toBlueyError(error, "ai"), requestId);
      return null;
    }
  }

  function takePrepared(eventId?: string): BlueyResponse | null {
    purgeExpired();
    if (eventId) {
      const entry = prepared.get(eventId);
      if (!entry) return null;
      prepared.delete(eventId);
      return entry.response;
    }
    let newestKey: string | undefined;
    let newestAt = -1;
    for (const [key, entry] of prepared) {
      if (entry.at > newestAt) {
        newestAt = entry.at;
        newestKey = key;
      }
    }
    if (newestKey === undefined) return null;
    const entry = prepared.get(newestKey);
    prepared.delete(newestKey);
    return entry?.response ?? null;
  }

  // ── classify ──────────────────────────────────────────────────────────────

  async function refineWithFastModel(
    input: ClassifyInput,
    event: DetectedEvent,
  ): Promise<DetectedEvent | null> {
    const request: AIRequest = {
      requestId: `req_${idGen()}`,
      generation: 1,
      task: "classification",
      latencyBudget: "ultra-fast",
      reasoning: "none",
      visionRequired: false,
      contextTokens: estimateTokens(input.segment.text),
      messages: [
        { role: "system", content: [{ type: "text", text: CLASSIFICATION_SYSTEM }] },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: classificationUser(input.segment.text, event.speaker ?? "Speaker", input.mode.name),
            },
          ],
        },
      ],
      outputSchema: {
        name: "bluey_classification",
        schema: z.toJSONSchema(classifyRefinement) as Record<string, unknown>,
        strict: true,
      },
      maxOutputTokens: 100,
      temperature: 0,
      // Transcript triage the user never asked for: kept out of the app state machine.
      scope: "classify",
      background: true,
      createdAt: now().toISOString(),
    };

    const outcome = await streamRequest(request, {}, api, () => now().getTime()).done;
    if (outcome.finishReason !== "stop") return event;
    const json = parseJsonLoose(outcome.text);
    const refined = classifyRefinement.safeParse(json);
    if (!refined.success) return event;

    if (refined.data.type === "none") {
      return (refined.data.confidence ?? 0.7) > 0.6 ? null : event;
    }
    const type = DETECTED_TYPES.includes(refined.data.type as DetectedEventType)
      ? (refined.data.type as DetectedEventType)
      : event.type;
    return {
      ...event,
      type,
      confidence: refined.data.confidence ?? event.confidence,
      requiresResponse: (refined.data.requiresResponse ?? event.requiresResponse) && event.speaker !== "You",
    };
  }

  /** The fast model's verdict, or `"late"` when it missed the deadline. */
  async function refineInTime(
    input: ClassifyInput,
    heuristic: DetectedEvent,
  ): Promise<DetectedEvent | null | "late"> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<"late">((resolve) => {
      timer = setTimeout(() => resolve("late"), CLASSIFY_REFINE_DEADLINE_MS);
    });
    // Model assist is strictly optional: a failure keeps the heuristic.
    const refined = refineWithFastModel(input, heuristic).catch(() => heuristic);
    try {
      return await Promise.race([refined, deadline]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function classify(input: ClassifyInput): Promise<DetectedEvent | null> {
    const heuristic = classifySegment({
      segment: input.segment,
      recent: input.recent,
      mode: input.mode,
      ...(input.segmentIds ? { segmentIds: input.segmentIds } : {}),
      now,
      idGen,
    });
    if (!heuristic) return null;
    // Announced at once: the answer must start while the question is fresh, and
    // waiting on the model would also let a later question overtake this one.
    if (heuristic.requiresResponse) bus.emit("question.detected", heuristic);

    const fastModelConfigured = input.settings.ai.models.fast != null && cloudAiAllowed(input.settings);
    if (!fastModelConfigured || heuristic.confidence < 0.4 || heuristic.confidence > 0.7) return heuristic;
    const refined = await refineInTime(input, heuristic);
    if (refined === "late") return heuristic;
    if (refined === null) {
      // A timely "none" withdraws the suggestion the heuristic already opened.
      if (heuristic.requiresResponse) input.onRefuted?.(heuristic);
      return null;
    }
    if (!heuristic.requiresResponse && refined.requiresResponse) bus.emit("question.detected", refined);
    return refined;
  }

  // ── summarizeSession ──────────────────────────────────────────────────────

  async function summarizeSession(input: SummarizeInput): Promise<SessionSummary> {
    assertCloudAiAllowed(input.settings);
    const summary = await generateSessionSummary(input, { api, now, idGen });
    try {
      const { id: _id, createdAt: _createdAt, ...rest } = summary;
      return await api.session.saveSummary({ summary: rest });
    } catch {
      return summary; // persistence failure must not lose the summary
    }
  }

  // ── cancelAll ─────────────────────────────────────────────────────────────

  async function cancelAll(): Promise<void> {
    gate.invalidateAll();
    gate.next(SCOPE_ASK);
    gate.next(SCOPE_PREPARE);
    gate.next(SCOPE_LIVE);
    try {
      await api.ai.cancelAll();
    } catch {
      // Best-effort.
    }
  }

  function clearPrepared(): void {
    prepared.clear();
  }

  return { ask, prepare, takePrepared, clearPrepared, commitShown, classify, summarizeSession, cancelAll };
}
