import { ArrowDown } from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";

import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { Pill } from "@/components/ui/Pill";
import { Spinner } from "@/components/ui/Spinner";
import { truncatedAnswerError } from "@/lib/errors/answers";
import { eventBus } from "@/lib/tauri/event-bus";
import { useChatStore, type ChatTurn, type SuggestionMeta } from "@/stores/chatStore";
import { useHudUiStore } from "@/stores/hudUiStore";
import { useResearchStore } from "@/stores/researchStore";
import { ResponseActions } from "./ResponseActions";
import { ResponseView } from "./ResponseView";
import { followScrollTop, offsetInScroller, revealScrollTop } from "./thread-scroll";

/** Streaming placeholder: what the pipeline is doing right now, incl. deep research. */
function StreamingStatus() {
  const phase = useChatStore((s) => s.phase);
  const research = useResearchStore((s) => s.active);
  const skip = useResearchStore((s) => s.skip);

  if (research) {
    return (
      <div className="flex items-center gap-2 py-1 text-[13px] text-fg-muted motion-safe:animate-fade-in">
        <Spinner size={12} decorative />
        <span className="min-w-0 flex-1 truncate">
          Researching · {research.message}
          {research.toolCalls > 0
            ? ` (${research.toolCalls} ${research.toolCalls === 1 ? "lookup" : "lookups"})`
            : ""}
        </span>
        <button
          type="button"
          onClick={() => void skip()}
          disabled={research.cancelling}
          className="shrink-0 text-[12.5px] font-medium text-accent hover:text-accent-hover disabled:opacity-50"
        >
          Skip research
        </button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 py-1 text-[13px] text-fg-muted motion-safe:animate-fade-in">
      <Spinner size={12} decorative />
      {phase === "capturing" || phase === "analyzing" ? "Reading screen…" : "Thinking…"}
    </div>
  );
}

function PromptPill({ label }: { label: string }) {
  return (
    <div className="flex justify-end">
      <span className="max-w-[80%] rounded-card bg-hud-prompt px-4 py-2.5 text-[14px] leading-snug text-fg">
        {label}
      </span>
    </div>
  );
}

/**
 * Provenance of a suggestion Bluey opened itself — left-aligned, unlike the user's
 * own prompt: who asked, and the question the answer below is for.
 */
function SuggestionHeader({ suggestion }: { suggestion: SuggestionMeta }) {
  return (
    <div className="flex items-start gap-2 text-[13px] leading-snug" data-testid="suggestion-header">
      <Pill size="sm" variant="accent" className="mt-px shrink-0">
        Suggested
      </Pill>
      <p className="m-0 line-clamp-2 min-w-0 text-fg-muted">
        <span className="font-medium text-fg-subtle">
          {suggestion.speaker ? `${suggestion.speaker} asked` : "Question"}
        </span>{" "}
        <span className="italic">“{suggestion.question}”</span>
      </p>
    </div>
  );
}

interface TurnProps {
  turn: ChatTurn;
  isLast: boolean;
  onRetry: (turnId: string) => void;
  onRegenerate: (turnId: string) => void;
}

/** Within this distance of the end the ↓ button hides and scrolling down resumes the follow. */
const NEAR_BOTTOM_PX = 48;

/** Smooth, unless the user asked for reduced motion (the setting, else the system). */
function scrollBehavior(): ScrollBehavior {
  const setting = document.documentElement.dataset.reducedMotion;
  if (setting === "true") return "auto";
  if (setting === "false") return "smooth";
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  return reduce ? "auto" : "smooth";
}

/** Finished turns keep their identity in the store, so only the streaming turn re-renders (PERF-003). */
const Turn = memo(function Turn({ turn, isLast, onRetry, onRegenerate }: TurnProps) {
  const streaming = turn.status === "streaming";
  // Each turn re-sends its own request, not whatever the last turn asked (UX-011).
  const retry = () => onRetry(turn.id);
  const regenerate = () => onRegenerate(turn.id);

  return (
    <div className="flex flex-col gap-3">
      {turn.suggestion ? (
        <SuggestionHeader suggestion={turn.suggestion} />
      ) : (
        <PromptPill label={turn.promptLabel} />
      )}
      {turn.error ? (
        <>
          {/* Text that streamed before the failure stays readable; the error goes under it. */}
          {turn.response && turn.response.content.trim().length > 0 ? (
            <ResponseView response={turn.response} streaming={false} />
          ) : null}
          <ErrorBanner error={turn.error} onRetry={retry} compact />
        </>
      ) : turn.response ? (
        <>
          <ResponseView response={turn.response} streaming={streaming} />
          {turn.response.truncated && turn.status === "done" ? (
            <ErrorBanner error={truncatedAnswerError()} onRetry={regenerate} compact />
          ) : null}
          {turn.response.researchNote && turn.status === "done" ? (
            // The answer went without the web it was meant to use (UX-035).
            <p className="m-0 text-[12px] text-fg-subtle">{turn.response.researchNote}</p>
          ) : null}
          {turn.status === "done" && isLast ? (
            <ResponseActions response={turn.response} onRegenerate={regenerate} />
          ) : null}
          {turn.status === "cancelled" ? (
            // A stopped answer must not read as a finished one.
            <div className="text-[13px] text-fg-subtle">Stopped.</div>
          ) : null}
        </>
      ) : streaming ? (
        <StreamingStatus />
      ) : turn.status === "cancelled" ? (
        <div className="text-[13px] text-fg-subtle">Stopped.</div>
      ) : null}
    </div>
  );
});

const TURN_FALLBACK = <div className="text-[13px] text-fg-subtle">This answer couldn’t be displayed.</div>;

export interface ResponseThreadProps {
  /** Re-send a failed turn's original request. */
  onRetry: (turnId: string) => void;
  /** Ask a finished turn's question again (same request and heard question; the screen is read again). */
  onRegenerate: (turnId: string) => void;
}

/** Scrollable response body with auto-follow and a floating ↓ button. */
export function ResponseThread({ onRetry, onRegenerate }: ResponseThreadProps) {
  const turns = useChatStore((s) => s.turns);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const followedTurnRef = useRef<string | undefined>(undefined);
  const [atBottom, setAtBottom] = useState(true);
  /** Following the newest text: on until the user scrolls up, back on at the bottom / ↓ / a new turn. */
  const followingRef = useRef(true);
  const lastTopRef = useRef(0);
  /** Where our own last scroll went, so its scroll event is not read as the user's. */
  const ownTopRef = useRef<number | null>(null);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const top = el.scrollTop;
    const fromBottom = el.scrollHeight - top - el.clientHeight;
    const previous = lastTopRef.current;
    lastTopRef.current = top;
    const ours = ownTopRef.current !== null && Math.abs(top - ownTopRef.current) < 2;
    if (!ours) {
      // Intent, not distance: any move up stops the follow — even one inside the
      // near-bottom band — and coming back down to the bottom resumes it.
      if (top < previous - 1 && fromBottom > 1) followingRef.current = false;
      else if (top > previous && fromBottom < NEAR_BOTTOM_PX) followingRef.current = true;
    }
    setAtBottom(fromBottom < NEAR_BOTTOM_PX);
  }, []);

  const scrollTo = useCallback(
    (top: number, smooth = false) => {
      const el = scrollRef.current;
      if (!el) return;
      ownTopRef.current = top;
      el.scrollTo({ top, behavior: smooth ? scrollBehavior() : "auto" });
      lastTopRef.current = el.scrollTop;
      handleScroll();
    },
    [handleScroll],
  );

  const followBottom = useCallback(() => {
    const el = scrollRef.current;
    if (el) scrollTo(followScrollTop(el));
  }, [scrollTo]);

  /** The newest turn's first line at the top (a finished answer is read from its start). */
  const revealTurn = useCallback(
    (smooth: boolean) => {
      const el = scrollRef.current;
      const turnEl = contentRef.current?.lastElementChild;
      if (!el || !(turnEl instanceof HTMLElement)) return;
      const view = { scrollTop: 0, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight };
      scrollTo(revealScrollTop(view, offsetInScroller(el, turnEl)), smooth);
    },
    [scrollTo],
  );

  /** ↓ button: back to the newest text, and following again if it is still streaming. */
  const resumeFollow = useCallback(() => {
    followingRef.current = true;
    followBottom();
  }, [followBottom]);

  // The newest text stays in view: a new turn and every streamed draft scroll to
  // the bottom, unless the user scrolled up to re-read. An answer that arrives
  // complete (a prepared suggestion, an undone clear) opens at its first line.
  // One layout read per frame, not one per draft (PERF-003).
  const lastTurn = turns[turns.length - 1];
  const lastTurnId = lastTurn?.id;
  const lastTurnStreaming = lastTurn?.status === "streaming";
  useEffect(() => {
    const isNewTurn = followedTurnRef.current !== lastTurnId;
    if (!isNewTurn && !followingRef.current) {
      // Not following: the text grew below the view, so the ↓ button must show.
      const idle = requestAnimationFrame(handleScroll);
      return () => cancelAnimationFrame(idle);
    }
    followedTurnRef.current = lastTurnId;
    const arrivedComplete = isNewTurn && !lastTurnStreaming;
    followingRef.current = !arrivedComplete;
    const frame = requestAnimationFrame(() => (arrivedComplete ? revealTurn(false) : followBottom()));
    return () => cancelAnimationFrame(frame);
    // The whole turn: a draft, its sections, an error or the actions row all change the height.
  }, [lastTurnId, lastTurn, lastTurnStreaming, followBottom, revealTurn, handleScroll]);

  // Height that changes without a store write: syntax highlighting and diagrams
  // (content), the transcript strip or a notice taking room from the thread (viewport).
  useEffect(() => {
    const content = contentRef.current;
    const scroller = scrollRef.current;
    if (!content || !scroller || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (followingRef.current) followBottom();
      else handleScroll();
    });
    observer.observe(content);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [followBottom, handleScroll]);

  // Asked to see the newest turn (⌘⇧↵ while its live suggestion streams): a
  // streaming one is followed, a finished one is shown from its first line.
  const revealRequest = useHudUiStore((s) => s.revealRequest);
  useEffect(() => {
    if (revealRequest === 0) return;
    const frame = requestAnimationFrame(() => {
      const streaming = useChatStore.getState().turns.at(-1)?.status === "streaming";
      if (streaming) resumeFollow();
      else revealTurn(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [revealRequest, resumeFollow, revealTurn]);

  // Global scroll shortcuts (⌥⌘↑ / ⌥⌘↓ by default, forwarded by the backend).
  useEffect(() => {
    return eventBus.on("panel.scroll", ({ direction }) => {
      const el = scrollRef.current;
      if (!el) return;
      el.scrollBy({ top: direction === "down" ? 160 : -160, behavior: scrollBehavior() });
    });
  }, []);

  return (
    // Natural content height until the SURFACE cap is reached. Both flex
    // ancestors can shrink; only this viewport scrolls, never the chrome.
    <div className="relative flex min-h-0 min-w-0 flex-auto flex-col overflow-hidden">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="region"
        aria-label="Response"
        tabIndex={0}
        className="min-h-0 overflow-y-auto overscroll-contain"
      >
        <div ref={contentRef} className="flex min-h-[120px] flex-col gap-5 px-5 py-4">
          {turns.map((turn, index) => (
            // One turn that fails to render must not blank the HUD (UX-038).
            <ErrorBoundary key={turn.id} resetKey={turn.response} fallback={TURN_FALLBACK}>
              <Turn
                turn={turn}
                isLast={index === turns.length - 1}
                onRetry={onRetry}
                onRegenerate={onRegenerate}
              />
            </ErrorBoundary>
          ))}
        </div>
      </div>
      {!atBottom ? (
        <button
          type="button"
          aria-label="Scroll to bottom"
          onClick={resumeFollow}
          className="absolute bottom-3 right-4 flex size-9 items-center justify-center rounded-full bg-hud-chip text-fg shadow-lg shadow-black/25 backdrop-blur transition-colors hover:bg-fg/20 motion-safe:animate-fade-in"
        >
          <ArrowDown className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
