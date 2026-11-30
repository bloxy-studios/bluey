import { describe, expect, it } from "vitest";

import {
  NO_INPUT_AFTER_MS,
  NO_TRANSCRIPT_AFTER_MS,
  SOUND_NEEDED_MS,
  createWatch,
  onLevel,
  onTick,
  onTranscript,
} from "@/stores/listeningWatchdog";

const LOUD = 0.2;

/** Feed `ms` of level events at 100 ms intervals starting at `from`. */
function hear(state: ReturnType<typeof createWatch>, from: number, ms: number, level: number) {
  let next = state;
  for (let t = from; t < from + ms; t += 100) next = onLevel(next, level, t);
  return next;
}

describe("listening watchdog", () => {
  it("reports no input when nothing was heard since listening started", () => {
    const state = hear(createWatch(0), 0, NO_INPUT_AFTER_MS, 0);
    expect(onTick(state, NO_INPUT_AFTER_MS - 1).notice).toBeNull();
    expect(onTick(state, NO_INPUT_AFTER_MS).notice).toBe("audio.no_input");
  });

  it("says so only once per run", () => {
    const first = onTick(createWatch(0), NO_INPUT_AFTER_MS);
    expect(first.notice).toBe("audio.no_input");
    expect(onTick(first.state, NO_INPUT_AFTER_MS + 5_000).notice).toBeNull();
  });

  it("stays quiet when sound arrives and transcripts follow", () => {
    let state = hear(createWatch(0), 0, 5_000, LOUD);
    state = onTranscript(state, 5_000);
    state = hear(state, 5_000, 10_000, LOUD);
    state = onTranscript(state, 15_000);
    expect(onTick(state, 40_000).notice).toBeNull();
  });

  it("reports sound that is never transcribed", () => {
    const state = hear(createWatch(0), 0, NO_TRANSCRIPT_AFTER_MS, LOUD);
    expect(onTick(state, NO_TRANSCRIPT_AFTER_MS).notice).toBe("audio.no_transcript");
  });

  it("does not blame transcription for a quiet room", () => {
    // A blip of sound, far less than a sentence, then silence.
    let state = hear(createWatch(0), 0, SOUND_NEEDED_MS / 4, LOUD);
    state = hear(state, SOUND_NEEDED_MS / 4, NO_TRANSCRIPT_AFTER_MS, 0);
    expect(onTick(state, NO_TRANSCRIPT_AFTER_MS + 5_000).notice).toBeNull();
  });

  it("counts untranscribed sound afresh after each transcript", () => {
    let state = hear(createWatch(0), 0, 20_000, LOUD);
    state = onTranscript(state, 20_000);
    expect(onTick(state, 20_000 + NO_TRANSCRIPT_AFTER_MS).notice).toBeNull();
    state = hear(state, 20_000, NO_TRANSCRIPT_AFTER_MS, LOUD);
    expect(onTick(state, 20_000 + NO_TRANSCRIPT_AFTER_MS).notice).toBe("audio.no_transcript");
  });
});
