/**
 * Listening watchdog: says so when Bluey is "listening" but nothing can come of
 * it. A session used to run for minutes with transcription connected, no
 * transcript and no word to the user. Two cases, told apart by the level meter:
 *
 *  - `audio.no_input` — no sound has reached Bluey since listening started
 *    (the call plays on another device, the capture permission is missing);
 *  - `audio.no_transcript` — sound keeps arriving and none of it is transcribed.
 *
 * The rules are a pure reducer over (level, transcript, tick) so they test
 * without timers; `startListeningWatchdog` wires them to the event bus.
 */

import { useToastStore } from "@/components/ui/toast-store";
import { eventBus } from "@/lib/tauri/event-bus";
import type { Unlisten } from "@/lib/tauri/transport";

export type ListeningNotice = "audio.no_input" | "audio.no_transcript";

/** A meter reading above this is sound, not the noise floor (levels are RMS, 0..1). */
export const SOUND_LEVEL = 0.02;
/** Nothing heard this long after listening started: no audio is reaching Bluey. */
export const NO_INPUT_AFTER_MS = 15_000;
/** This long without a transcript while sound arrives: transcription is not working. */
export const NO_TRANSCRIPT_AFTER_MS = 30_000;
/** Sound needed within that time before transcription is blamed (a sentence or two). */
export const SOUND_NEEDED_MS = 8_000;
/** A gap between two meter readings longer than this is not counted as sound. */
const MAX_LEVEL_GAP_MS = 500;
const TICK_MS = 1_000;
const NOTICE_DURATION_MS = 12_000;

export const LISTENING_NOTICE_COPY: Record<ListeningNotice, string> = {
  "audio.no_input":
    "Bluey isn't hearing anything. Check that the call's sound plays on this Mac and that Screen & System Audio Recording is allowed for Bluey.",
  "audio.no_transcript":
    "Sound is coming in but nothing is being transcribed. Stop and start listening to reconnect.",
};

export interface WatchState {
  startedAt: number;
  /** Whether any sound was heard in this run. */
  heardSound: boolean;
  /** The last transcript (partial or final), or the start of the run. */
  lastTranscriptAt: number;
  /** Sound heard since `lastTranscriptAt`. */
  soundSinceTranscriptMs: number;
  lastLevelAt: number | null;
  notified: readonly ListeningNotice[];
}

export function createWatch(now: number): WatchState {
  return {
    startedAt: now,
    heardSound: false,
    lastTranscriptAt: now,
    soundSinceTranscriptMs: 0,
    lastLevelAt: null,
    notified: [],
  };
}

export function onLevel(state: WatchState, level: number, now: number): WatchState {
  const sinceLast = state.lastLevelAt === null ? 0 : now - state.lastLevelAt;
  const isSound = level >= SOUND_LEVEL;
  const counted = isSound ? Math.min(Math.max(sinceLast, 0), MAX_LEVEL_GAP_MS) : 0;
  return {
    ...state,
    heardSound: state.heardSound || isSound,
    soundSinceTranscriptMs: state.soundSinceTranscriptMs + counted,
    lastLevelAt: now,
  };
}

export function onTranscript(state: WatchState, now: number): WatchState {
  return {
    ...state,
    lastTranscriptAt: now,
    soundSinceTranscriptMs: 0,
    // Transcripts flow again: a later outage is worth saying again.
    notified: state.notified.filter((notice) => notice !== "audio.no_transcript"),
  };
}

function due(state: WatchState, now: number): ListeningNotice | null {
  if (!state.heardSound) return now - state.startedAt >= NO_INPUT_AFTER_MS ? "audio.no_input" : null;
  const quietFor = now - state.lastTranscriptAt;
  return quietFor >= NO_TRANSCRIPT_AFTER_MS && state.soundSinceTranscriptMs >= SOUND_NEEDED_MS
    ? "audio.no_transcript"
    : null;
}

/** The notice to show now, if any — each at most once until it clears. */
export function onTick(state: WatchState, now: number): { state: WatchState; notice: ListeningNotice | null } {
  const notice = due(state, now);
  if (!notice || state.notified.includes(notice)) return { state, notice: null };
  return { state: { ...state, notified: [...state.notified, notice] }, notice };
}

/** Wire the rules to the bus: runs while audio is running, pauses with it. */
export function startListeningWatchdog(now: () => number = () => Date.now()): Unlisten {
  let watch: WatchState | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const stop = (): void => {
    watch = null;
    if (timer) clearInterval(timer);
    timer = null;
  };
  const start = (): void => {
    stop();
    watch = createWatch(now());
    timer = setInterval(() => {
      if (!watch) return;
      const result = onTick(watch, now());
      watch = result.state;
      if (!result.notice) return;
      useToastStore.getState().push({
        message: LISTENING_NOTICE_COPY[result.notice],
        variant: "info",
        key: result.notice,
        durationMs: NOTICE_DURATION_MS,
      });
    }, TICK_MS);
  };
  const heard = (): void => {
    if (watch) watch = onTranscript(watch, now());
  };

  const offs = [
    eventBus.on("audio.started", start),
    eventBus.on("audio.resumed", start),
    eventBus.on("audio.stopped", stop),
    eventBus.on("audio.paused", stop),
    eventBus.on("audio.level", ({ microphone, system }) => {
      if (watch) watch = onLevel(watch, Math.max(microphone, system), now());
    }),
    eventBus.on("transcript.partial", heard),
    eventBus.on("transcript.final", heard),
  ];
  return () => {
    stop();
    for (const off of offs) off();
  };
}
