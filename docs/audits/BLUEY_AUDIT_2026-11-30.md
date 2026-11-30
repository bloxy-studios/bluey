# Bluey audit — 2026-11-30

Scope: Google providers, voice sessions, answer speed, HUD scrolling and UI, answer voice,
security. Evidence came from the owner's own request history (`ai_requests`, metadata only), the
app log, live calls to the Gemini API with the development key, and eight read-only review agents
whose findings were each re-checked by a second agent. Ids below are the reviewers' ids.

Verification at the end of the work: 1,324 Vitest tests, `tsc`, ESLint; `cargo test` (app crate 207, `bluey-oauth` 22,
`bluey-core` 133, `bluey-protocols` 228), clippy `-D warnings`, rustfmt; the Swift helper builds and
its 71 XCTest tests pass. The HUD
was exercised in a browser against the mock backend, and a development build of the app was
launched through the fast-path bench (mock and live Gemini) with a scratch data directory.

## Root causes found

| Symptom | Cause | Evidence |
|---|---|---|
| Google AI subscription: the answer streams, then an error replaces it | Cloud Code does not enforce the JSON schema; Gemini sent `sections` as an object or a list of strings and the parser rejected the whole reply over that optional field | 181 streams finished `stop`, 26 answers kept; reproduced 3 of 4 times against the API with the schema off; 7 of 7 parse after the fix |
| Gemini API key: the answer streams, then an error | Gemini sends `{"error": {"code": 503}}` as a stream frame when overloaded, after most of the answer; a failure after the first token was final | 1 of 6 live runs on `gemini-3.5-flash-lite` |
| Gemini API key: timeout, no answer | `gemini-3.8-flash` answered 503 on every attempt (3–8 s each) and `gemini-3.5-flash` took 14 s to a first token on this key; three adapter retries used the 12–15 s deadline | 15 of 15 requests since Nov 9 ended `network.timeout`; measured again on Nov 29 |
| A heard question gets no answer | Five separate gates in the live loop (below) | Review + tests |
| A voice session stores no transcript | The captured system audio was silent. Live test with the app's own protocol on `gemini-3.5-transcribe-live`: speech is transcribed (also at 2 % volume, final word-perfect); digital silence produces no frame and no error. Chunks did reach the session on Nov 25 (the session opens on the first chunk), so the service was sent silence. Why capture was silent is not known (the helper had crashed 16 s into the previous start). Related defects fixed: audio buffered during connect never sent; a connected-but-mute session never detected; a lost system-audio stream ending the run | Nov 25: 365 s session, session "ready", 0 segments, no log line; reproduced the same signature with silence |
| Long answers scroll out of view | The thread deliberately stopped following at the answer's first line (UX-027) | Code |

## Fixed

Google / providers
- Parser keeps any reply with readable `content`; reads `sections` as an object or `"Title: text"` strings; unwraps a reply nested under one key; coerces a string confidence (`src/modes/schemas.ts`).
- The prompt spells out the envelope shape and no longer names the schema (naming it made models nest the reply under it); spoken answers are no longer asked for markdown (`src/ai/prompts/output.ts`).
- A stream that dies mid-answer from a transient provider error is retried once (`<id>_s2`); if the retry fails too, the first attempt's readable text is kept and marked cut short (`src/ai/engine.ts`).
- An overloaded or silent model is retried once on the same provider's fast-role model (`router::lighter_model`); the flag is spent only when used (AICORE-03).
- Streamed Gemini requests retry a 5xx once, not twice, so the real error reaches the failover inside the deadline (AICORE-04).
- A Gemini error-class `finishReason` after text keeps the text as a cut-short answer (AICORE-05).
- A failed stream keeps its streamed text on screen with the error under it.

Voice
- Audio buffered while the first socket opens is sent once connected (Gemini Live and Voice Live).
- 25 s of speech with no transcript replaces the session; a second mute one moves to Apple Speech.
- "System audio only": a lost system-audio stream is retried three times instead of ending the run (Swift).
- Helper stderr errors and the exit signal are logged at the default level; each run logs chunks, speech chunks, interims and finals when it ends.
- HUD notice when nothing is heard for 15 s, or sound arrives and nothing is transcribed for 30 s (`src/stores/listeningWatchdog.ts`).
- Live loop: a short complete prompt ("Tell me about yourself.") is answered; a follow-up inside the 8 s cooldown is delayed, not dropped; dismissals expire after 3 minutes; a question beats a non-answerable label in conversational modes; a failed answer no longer makes the repeated question a duplicate.
- Detector: invitation prompts ("I'd love to hear about…", "Let's start with your background", "Share an example of…").

HUD
- Follow-to-bottom by intent: any scroll up stops it, the bottom / ↓ / a new turn resume it; an answer that arrives complete opens at its first line; the viewport shrinking is followed (HUD-01…06).
- "Stopped." under a stopped answer (HUD-07); inline code and tables no longer widen the thread (HUD-08); programmatic scrolling honours reduced motion (HUD-09); empty section headings are not rendered.

Later fixes (same session)
- Parser: the answer under an alias key (`answer`, `response`…), `content` as a list or `{ text }`, a one-element array, an envelope after prose that has braces of its own, a quote left unescaped inside the answer, and content that is JSON data rather than an envelope (ENG-02 / 03 / 04 / 07).
- Engine: the length retry keeps the better of the two attempts (ENG-05); a plain-prose reply to a structured request streams as it arrives (ENG-08); a finished answer waits at most 1.5 s for its own save (ENG-10).
- Router: an image ask at the instant budgets stays on the fast role; a fast model that rejects the image is remembered and the Vision role answers (LAT-01). OpenAI-compatible / Azure token usage is no longer dropped (AICORE-07).
- Voice: spoken answers get speaking-time length lines and no "tight list"; ⌘↵ in a spoken conversation gets its own task line; Regenerate reads the question the way the original ask did. Ending the session stops the listening that fed it.
- A heard question answered silently behind the user's own ask (live display) is shown by itself when that ask finishes, if it is under 45 s old. Listening fails with `audio.speech_unavailable` when no speech recognizer could start, instead of reporting success. Once a provider has responded, the first text gets a fresh allowance (at most twice the limit in all), so a thinking model is not cut off for the time the connection took (AICORE-01, partly).
- Confirmed in the app after these: `bench:fastpath --provider gemini` with a screenshot, first token p50 1 230 ms, 0 failures.

Speed
- A model that goes unanswered is skipped for three minutes in favour of the provider's fast model (`RestingModels`, `src-tauri/src/ai/mod.rs`). Measured with `bun run bench:fastpath --provider gemini` in the real app while `gemini-3.8-flash` was overloaded: first token p50 16 053 ms → 1 360 ms, 0 failures both times (before the fallback existed: 15 of 15 such requests failed). Local total (trigger → request sent) with the mock provider: 8.4 ms p50.
- Provider connections stay open 5 minutes with TCP keep-alive; API-key providers are pre-connected when listening starts. Measured handshake cost from this Mac: Google hosts 330–430 ms, ChatGPT / Anthropic 25–40 ms. End-to-end gain not measured in the app.

Security
- Links in model-generated diagrams are inert (SEC-01); remote images in answers are not fetched (SEC-06); provider base URLs must be `https://`, or `http://` only for loopback / private addresses (SEC-02); mermaid pinned to `securityLevel: "strict"`; `documents_add` reads only files returned by the native picker in this run (SEC-03); the subscription sign-in listeners ignore stray or forged requests and wait for the one carrying the flow's `state` (SEC-04).

Answer voice
- Stronger spoken-shape and first-person voice lines, with a rule for sayable numbers. Checked on typed, heard and on-screen interview questions with `gemini-3.1-flash-lite` and `gemini-3.5-flash-lite` only.
- Interview-type modes no longer leave the spoken shape over everyday words: "scale", "shard", "distributed" count as design cues only outside conversational modes (an explicit "Design a…" still counts everywhere), and `•` / `●` bullets are no longer multiple-choice markers (`src/context/relevance.ts`).
- Questions answered aloud in conversational modes stay spoken: "debug" / "refactor" / "algorithm" are topics, not coding tasks (an outright "implement…" still is); "compare" / "versus" and "summarize" / "recap" no longer switch shape; a typed "why…" / "explain…" is explained to the user only on an explicit for-me cue.
- Coding Interview and System Design modes answer a personal question read off the screen ("Tell me about yourself", "Tell me about a time…") as words to say.
- "Absolutely, …", "Sure, …", "Of course, …" are kept in words to say; assistant filler is still removed. The plain-sentences output rule follows the voice, not only the shape.

## Open (confirmed or plausible, not changed)

Speed — these change routing or the capture pipeline and need a decision or a live measurement:
- LAT-02 The snapshot waits up to 150 ms for OCR on every ⌘↵.
- LAT-05 A heard question in a mode that lists Screen still captures and inlines a screenshot.
- LAT-07 OAuth tokens are refreshed inside the answer request.
- LAT-08 Answers start only on a final transcript (500–600 ms of silence, plus 900 ms for an open fragment).
- LAT-10 Rust sorts schema keys, so `citations` and `confidence` are requested before `content`.
- LAT-11 With embeddings on, every ask awaits an uncached query embedding.
- LAT-12 The screenshot always travels at 1600 px / q 0.8.
- LAT-03 The warm-up skips subscription accounts on purpose (only client-shaped requests reach them) and runs once per listening start.
- LAT-06 The cooldown delay added here holds a follow-up up to 8 s; a shorter cooldown for direct questions is the next step.
- AICORE-01 / 02 The first-token deadline counts silent thinking time and each failover attempt gets a fresh one.
- AICORE-08 / 09 / 10 Only the last attempt is recorded; an abandoned attempt keeps generating upstream; an empty completed Gemini answer counts as success.

Live loop — deliberate behaviours with tests behind them:
- Questions heard while the HUD is hidden are not prepared.
- An unpunctuated final adds 0.9–1.8 s before classification.
- A timely "none" from the fast model can withdraw a suggestion already opened.

Voice
- Session rotation connects inline, pausing audio while it does.
- The transcription socket opens on the first audio chunk (3–5 s); the audio is now replayed, not lost, but arrives late.

Answer voice (classifier, `src/context/relevance.ts`)

Parser / engine
- ENG-01 A spoken reply whose words are only in `sections` is rejected (AI-012 keeps rationale from being spoken).

Refuted on re-check (not defects): ENG-09, ENG-11, LAT-04, LAT-13.

Security hardening
- SEC-05 No per-window command ACL.
