# AI Architecture

## Layers

```
AskInput (UI)  ──►  Response Engine (TS)  ──►  AIRequest  ──►  ai_stream (Rust)  ──►  Provider
                       │        ▲                                 │  Model Router
                       │        └── AIChunk stream (Channel) ◄────┘
                       ▼
             Response Optimizer ──► BlueyResponse ──► HUD / storage
```

### Intelligence layer (TypeScript, `src/ai`, `src/context`, `src/modes`, `src/transcript`)

- **Context fusion** (`src/context/fusion.ts`): every source becomes a scored `ContextItem`
  (`user_instruction`, `transcript`, `transcript_old`, `ocr`, `accessibility`, `resume`,
  `job_description`, `document`, `session_memory`, `personal_instructions`).
- **Token budget** (`src/context/budget.ts`): priorities per spec — current question ≫ recent
  transcript / OCR / focused UI > JD / resume > old transcript. Over budget → compress (tail for
  transcript, head for OCR), summarize, drop lowest score; never blindly truncate from the end.
- **Intent classification** (`src/context/relevance.ts`): chooses the `AITask`, whether vision
  is required, reasoning depth and latency budget, the response schema — and the **answer
  shape** (`AnswerShape`: `choice`, `boolean`, `fill_in`, `calculation`, `compare`,
  `short_answer`, `explain`, `spoken`, `written`, `code`, `design`, `summary`). Assessment
  shapes read off the question or the screen beat task-derived shapes, which beat the shapes
  the trigger and mode imply; the detection table is in `MODE_SYSTEM.md › Answer shapes`. A
  multiple-choice or compare question about code keeps the `answer` task and schema.
  Classification reads the whole screen (OCR plus accessibility text, selection and focused
  value). Vision is required when OCR has under 200 characters, the question points at a
  visual, or — on ⌘↵/assist — the OCR reads like a chart or figure (legend, axis, figure…,
  or a run of bare axis numbers); accessibility chrome never counts as screen content.
- **Prompt architecture** (`src/ai/prompt-builder.ts`, `src/ai/prompts/*`,
  `src/modes/prompts/*`): separate parts — system (identity + safety + the **response
  contract**) · mode (judgment) + schema fragment (fields and section titles only) · style
  (ceilings) · context · task line + shape line · output schema. Precedence: contract and mode
  own voice and content, style only caps, the schema never changes the voice
  (`MODE_SYSTEM.md › Voice and precedence`). No giant strings elsewhere.
- **Structured output** (`src/modes/schemas.ts`): zod schemas → JSON Schema per response type;
  providers that support JSON schema use it natively, others are prompted and parsed tolerantly.
  The parser never yields raw JSON: fences are stripped, trailing commas repaired, an embedded
  object extracted, a double-encoded envelope unwrapped (as the whole reply or inside `content`),
  a cut-off envelope salvaged from its streamed `content` (`salvaged: true`, complete `title`
  kept), prose passed through as a plain answer — and an envelope with nothing readable in it
  parses to `null`, which the engine turns into `ai.unreadable_output` (Regenerate).
- **Streaming** (`src/ai/stream.ts`, `src/lib/utils/partial-json.ts`): drafts render
  progressively; unterminated code fences are buffered so malformed code is never shown as final;
  the partial-JSON scanner behind structured drafts is shared with the parser and the HUD guard.
- **Output budgets** (`src/ai/request.ts`): `maxOutputTokens` = the style's length (600 / 1200 /
  2400) raised to the task floor (coding 1600, system_design 2400, summarization 1600, research
  1200) and to the shape floor (pick / yes-no / blank / calculation / short answer 400, compare /
  explain 600, spoken / written 700, code 2000, design 3000, summary 1600), plus 200 for the JSON
  envelope when a schema is sent — never below the pre-shape values. A `finishReason: "length"`
  is retried **once** with double the budget (request id `<id>_r2`, same generation, no trace);
  whatever finishes is parsed with salvage and marked `truncated: true` (the HUD shows the text
  plus *Answer was cut short* with Regenerate), and nothing readable becomes `ai.truncated`.
  Gemini 3.x adds a thinking allowance on top in Rust (orchestration layer below).
- **Generations** (`src/ai/generations.ts`): stale-response protection (ADR 0005).
- **Optimizer** (`src/ai/optimizer.ts`): remove repetition, filler openers and first sentences
  that restate the question or narrate the approach ("The question is asking…", "Let's break
  this down.", "Looking at the screen, …" — only when an answer remains, never a sentence naming
  an option, a number or code, and never for spoken, written, code, choice or debug answers),
  respect length & tone,
  preserve code, caveats and citations. The length cap keeps the first paragraph and never
  applies to the spoken, written, code, design and summary shapes (the concise style line drops
  its ~120-word ceiling for design, code and summary answers too). Goal: the minimum text necessary to be useful.
- **Prompt evaluation** (`tests/prompt-eval/`): the real engine composes one request per row of
  the evaluation matrix over the fake transport. `invariants.test.ts` checks one `Task:`,
  `Shape:` and `Voice:` line, the question once, untrusted text only inside the request's
  nonce blocks, spoken transcript order and the static-layer token budget; `golden.test.ts`
  snapshots six composed prompts (`__golden__/`, update with `-u` only after reading the diff);
  `live.test.ts` grades real answers against each case's rubric only with
  `BLUEY_PROMPT_EVAL_LIVE=1` and `ANTHROPIC_API_KEY` set.
- **Proactive preparation**: when the classifier detects a likely question with
  `requiresResponse`, the loop in `src/stores/proactive.ts` calls `engine.prepare()`. With
  *Show suggestions = Live* (default) it first opens a suggestion turn in the HUD and passes
  callbacks, so the same pipeline streams the answer into that turn as it is written, persists
  it like any shown answer, and neither caches nor announces it. With *On request* — or while
  another answer is already streaming — `prepare()` runs silently, caches the result by event
  id (5 entries, 3-minute TTL) and emits `response.prepared`; ⌘⇧↵ shows it instantly (and
  saves it to the session). A pure `shouldSurface` gate drops back-channel, repeats, stale
  queued questions and (outside conversational modes) anything but direct questions; a
  counterpart's unfinished fragment is held ~900 ms and merged with the next final. Esc, Stop,
  a manual ask, ⌘⇧↵ or New chat cancel the live stream (only Esc and Stop count as dismissing
  it and raise the gate's bar); nothing streams into a hidden HUD (the newest question is
  prepared when it is shown, unless it has gone stale meanwhile). Team Meeting / Lecture detections that need
  no answer go on the session timeline instead.

### Orchestration layer (Rust, `src-tauri/src/ai`)

- **Model router** (`bluey_core::router`): `select(task, latency, reasoning, contextTokens,
visionRequired, preferredRole)` over the user's role assignments
  (`default/fast/reasoning/vision/research/transcription/embedding`) with fallbacks. Default
  strategy: classification → fast · answer → fast (ultra-fast/fast budgets) or default
  (balanced/deep) · coding → default · system design → reasoning (when reasoning ≥ light) ·
  research → research (fallback reasoning → default) · summarization → fast. All model
  identifiers are configuration.
- **Failover and deadlines** (`AiManager::run_stream`, `router::failover`): a provider that
  fails *before its first token* — network, 5xx/overload, a rate or plan limit, a refused key,
  a model it no longer offers, a refusal — does not cost the question its answer: the same
  request reruns on the next usable provider (the role's other assignments first, then the
  API-key stand-in), at most twice, and the WebView receives a second `started` chunk naming
  it. A provider that has produced no token after 12 s (ultra-fast), 15 s (fast), 45 s
  (balanced) or 150 s (deep) — however many of its own retries are pending — counts as down
  the same way, and a stream that goes quiet for 45 s after it started ends with
  `network.timeout`. An overloaded or silent model (`network.http_5xx`, `network.timeout`) is
  first retried once on the same provider's fast-role model (`router::lighter_model`) — with a
  single provider that is the only answer left. Once text has streamed, Rust lets a failure
  stand; the engine then retries a transient mid-answer failure once (`<id>_s2`: Gemini sends a
  503 as a stream frame when overloaded) and keeps the draft on screen meanwhile.
- **Provider presets** (`bluey_core::presets`): one table of reserved provider ids
  (`gemini`, `azure-foundry`, `anthropic`, `openai`), display names and the recommended model
  per role. `ai_apply_provider_presets { providerId, overwrite }` points roles at a provider's
  presets (`overwrite = false` fills only unassigned roles) — each preset model is first checked
  against the provider's live model list (`presets::live_replacement`; Gemini and Anthropic) and
  replaced by the newest listed model of the same line when the key cannot call it; at launch,
  text roles a preset assigned are re-checked the same way (models the user chose are left
  alone); the `.env` import
  (`app::env_import`, planned by `presets::plan_env_import`) applies the nominated provider's
  presets at boot and honours `BLUEY_MODEL_*` overrides. `ai_list_models { providerId, role? }`
  narrows a provider's catalogue to models fit for a role.
- **Provider adapters** (`AIProvider` trait: `stream(request) -> Stream<AIChunk>`,
  `embed(model, texts, purpose)`, `list_models(role?)`, `transcribe_audio(model, audio, options)`;
  connection tests are a tiny `stream` against a *text* model of the provider — never the
  transcription or embedding assignment — falling back to the kind's preset default):
  - `google_gemini` — **the default** (ADR 0007). Gemini API over REST with the AI Studio key
    in `x-goog-api-key` (never `?key=`): `POST /v1beta/models/{model}:streamGenerateContent?alt=sse`
    with bodies from `bluey_protocols::gemini` — roles `user`/`model`, `systemInstruction`,
    inline base64 images, `responseJsonSchema` (top-level `$schema` stripped), and on 3.x models
    **only** `thinkingConfig.thinkingLevel` (never `temperature`/`topP`/`topK`/`candidateCount`/
    `thinkingBudget`). Thinking policy: `deep` reasoning, `deep_reasoning`, `system_design` with
    reasoning ≥ light or a `deep` latency budget → `high`; `classification` / `ultra-fast` →
    `minimal` on the models that accept it (3.5/3.6 Flash, the Flash-Lite line, the 3 Flash
    preview; else `low`); `answer`/`vision` at `fast` → `low`; everything else `medium`. The
    level is always sent explicitly because server defaults differ per model (Flash-Lite
    defaults to `minimal`). 3.x counts thinking tokens against `maxOutputTokens`, so the adapter
    sends the WebView's budget plus a per-level allowance
    (`ThinkingLevel::output_allowance`: minimal 256 · low 512 · medium 1024 · high 2048,
    `max_output_tokens_with_thinking`); a structured answer that still ends in `MAX_TOKENS` goes
    through the engine's retry (*Output budgets* above). Known limitation: assistant turns replayed as history carry no
    `thoughtSignature` (accepted because the chat path sends no tools; reasoning continuity
    across turns is not preserved). Embeddings via `batchEmbedContents` on
    `gemini-embedding-2`, MRL-truncated to `ai.embeddingDimensions` (768 default), with the
    documented prompt prefixes (`title: {title|none} | text: …` for chunks, `task: search result |
    query: …` for queries). Model listing pages `GET /models` and filters by role
    (`embedContent`, `bidiGenerateContent`+`transcribe`, or `generateContent` minus TTS/image/
    live/embedding/transcribe ids). Presets: `gemini-3.8-flash` (default/reasoning/vision/
    research), `gemini-3.5-flash-lite` (fast), `gemini-3.5-transcribe` (batch transcription),
    `gemini-embedding-2`.
    Error mapping: 400 `API_KEY_INVALID` → `config.api_key_invalid`; other 400 →
    `ai.invalid_request`; 403 → `config.http_403`; 404 → `config.model_not_found`; 429 →
    `network.http_429` with `details.retryAfterMs` and `details.dailyQuota` (a `quotaId`
    containing `PerDay`; a daily quota carries no Retry action); every 5xx → `network.http_5xx`;
    refusals (`promptFeedback.blockReason` or an error-class `finishReason`) →
    `ai.blocked_<reason>`; a stream that ends without a `finishReason`, stalls for 120 s, or
    carries an `{"error": …}` event → `network.stream` / `network.timeout` (never a truncated
    answer reported as complete). Retries: 3 attempts on 408/429/5xx honouring `retryDelay`
    (a daily quota or a delay above 8 s ends the loop at once; never on 400/403/404); streams
    retry only before the first byte; unary calls have a 60 s deadline (15 min for a batch
    transcription).
  - `azure_foundry` — Microsoft Foundry's OpenAI-compatible **v1 GA** endpoint
    `https://{resource}.openai.azure.com/openai/v1/chat/completions` (no `api-version`;
    `api_version = "preview"` opts into v1 preview features, a dated value selects the legacy
    `/openai/deployments/{d}/…` form), `api-key` header, `model = deployment`,
    `stream_options.include_usage`, `response_format: json_schema`, vision via `image_url`
    data URLs, embeddings via `/openai/v1/embeddings`. Current ids: `gpt-6-astra`,
    `gpt-5.6-sol` / `-terra` / `-luna`, `text-embedding-3-small|large`.
  - `anthropic` — Messages API (`anthropic-version: 2023-06-01`), SSE events
    `message_start/content_block_delta/message_delta/message_stop`, base64 image blocks,
    structured output via `output_config.format = json_schema`. Also serves **Claude in
    Microsoft Foundry**: base URL `https://{resource}.services.ai.azure.com/anthropic`, same
    resource key (Foundry accepts `x-api-key`), `model` = deployment name
    (`claude-opus-5`, `claude-sonnet-5`, `claude-haiku-4-5`).
  - `openai_compatible` — any `/v1/chat/completions` (Bearer auth).
  - **Structured-output schemas** (zod → JSON Schema in the WebView) are normalised per provider
    by `bluey_protocols::json_schema` before they go on the wire: the top-level `$schema` is
    stripped for everyone (Gemini and Anthropic reject unknown keywords); for OpenAI's *strict*
    mode — Codex `text.format`, Foundry / OpenAI-compatible `response_format` — every property
    is listed in `required`, previously optional ones become nullable (`["string", "null"]`) and
    every object gets `additionalProperties: false`, because a schema that breaks those rules is
    answered with HTTP 400 (`ai.invalid_request`). The WebView parsers read `null` as absent.
  - `mock` — deterministic streamed answers for development and tests (clearly isolated; only
    selectable when developer mode is on).
- **Provider accounts** (ADR 0009, `src-tauri/src/accounts`): the owner's ChatGPT, Claude and
  Google AI subscriptions as credential sources next to API keys. `AccountsManager` owns the
  account list and catalogs (settings table, no credentials), the tokens (Keychain
  `account:<id>:oauth_tokens`, Rust-only), a single-flight refresh per account
  (`bluey_oauth::TokenCache`), the pending sign-in flows and the `accounts.changed` /
  `accounts.catalog` events; what a provider *is* — OAuth flow, catalog, refresh, revoke, probe —
  is a `ProviderProfile`, and its request fingerprint a `bluey_protocols::request_shaper::RequestShaper`
  applied last by the adapter. Statuses: `disconnected` · `connecting{flow}` · `connected` ·
  `needs_reauth` · `rate_limited{until, window}` · `unavailable{reason}`; the pure rules
  (`bluey_core::accounts`) map provider errors to statuses, decide usability and catalog
  freshness, and derive preset roles from a catalog. Not `connected` = keyless for the router;
  `rate_limited` is skipped until `until`. Reserved provider ids `chatgpt`, `claude`,
  `antigravity` (kinds `chatgpt_codex`, `claude_subscription`, `antigravity_google`); ChatGPT is real since PR 3a — `accounts/chatgpt.rs` signs in (PKCE loopback 1455 →
  1457 → device code, or a read-only import of the Codex CLI's `auth.json`), fetches the plan's
  catalog and refreshes; `ai/providers/chatgpt.rs` streams the Responses API at
  `chatgpt.com/backend-api/codex` with the account's token, shaped like the Codex CLI by
  `bluey_protocols::codex::CodexShaper` (instructions = the model's template, Bluey's prompt as a
  `developer` item; a test diffs the shaper against the documented fingerprint). A connected
  account is a provider to the router (`has_api_key` = usable); a 401, plan limit or block moves
  the account's status and the router falls back to the API-key providers. Claude is real since PR 3b — `accounts/claude.rs`
  signs in (PKCE loopback 54545 → any port → pasted `code#state`, or a read-only import of Claude
  Code's Keychain item), the Anthropic adapter runs in OAuth mode (Bearer, `?beta=true`,
  `bluey_protocols::claude_code::ClaudeCodeShaper`: two fingerprint `system` blocks, Bluey's prompt as
  a `<system-reminder>` on the first user turn, `metadata.user_id`, betas) and the Claude error mapper
  carries the extra-usage guard — a "billed outside the plan" 400 or a bare 429 stops the account. Google AI
  is real since PR 3c — `accounts/antigravity.rs` signs in with the Antigravity client (loopback
  51121 → any port), resolves the Cloud Code project and plan through `loadCodeAssist` /
  `onboardUser`, and `providers/antigravity.rs` sends the Gemini body wrapped by
  `bluey_protocols::antigravity::AntigravityShaper` to `v1internal:streamGenerateContent` over a
  dedicated HTTP/1.1 client, unwrapping the `{response, traceId}` frames in the shared Gemini SSE
  loop (`SseMode::CloudCode`); a Terms-of-Service 403 stops the account for good.
  Switches: `settings.experimental.subscriptionAccounts` (runtime) and the Cargo feature
  `subscription-accounts` (build). The fingerprints themselves are data: `bluey_protocols::fingerprints` holds
  `VERSION` / `CAPTURED_ON`, the comparison rules and the documented capture per provider
  (`tests/fixtures/fingerprints/<provider>/documented/`), and the `bluey-fingerprints` harness
  (`bun run fingerprints:capture | import-har | diff | bless`) keeps them true against the real
  clients. Facts, consent copy and the runbook: `docs/PROVIDER_ACCOUNTS.md`.
- **Cancellation**: each request has a `CancellationToken`; `ai_cancel(requestId)` aborts the
  HTTP stream; a newer generation cancels an older one only within the same session and
  `scope` (ask / live / prepare / classify), so a live suggestion never cancels the user's own
  answer. `background` requests (prepare, live suggestions) never move the app state (no
  Thinking, no Error); `ai.*` events still flow.
- **Cloud AI switch**: with Privacy → Cloud AI off, `AiManager` refuses every model call
  (`ai_stream`, `ai_embed`, `ai_transcribe_file`, so document embedding too) with
  `privacy.cloud_ai_disabled`.
- **Metrics**: time to first token, total latency, token usage → `ai_requests` table +
  `dev.metrics` event.

### Fast-path trace (ADR 0010 §2)

Every request's `ai_requests` record carries `trace` — the merged `LatencyTrace`: shortcut → capture
done → snapshot ready → retrieval done → prompt built → request sent → response headers → first token
→ first paint → done, all on Bluey's monotonic clock (`crate::clock::mono_ms`, ms since the process
started). `AiManager::run_stream` merges the Rust stamps (request received / sent, headers, first
delta, stream end) with the WebView's offsets (`AiRequest.trace`, anchored on the
`context_build_snapshot` reply that `ContextSnapshot.trace` stamps); `ai_report_trace` folds first
paint / done in afterwards; `ai.trace` (developer mode) feeds the p50 / p95 per stage in
Settings → Advanced → *Fast path*. `dev_bench_fast_path` (`app/bench.rs`, `bun run bench:fastpath`)
drives the native path against the mock or a real provider and prints the table `docs/LATENCY.md`
asks fast-path PRs to paste. The trace measures; PR 4b / 5 change the path.

### Transcription providers (`TranscriptionProvider` trait)

`src-tauri/src/transcription/`: `TranscriptionProvider::open(options, sink) → TranscriptionSession`
(`push_audio(PcmChunk)`, `close()`), one session per audio source. The audio manager forwards the
helper's PCM16 16 kHz chunks and maps `Interim` / `Final` / `Failed` events back onto transcript
segments; a provider that cannot run falls back to Apple with `audio.error{stt_fallback}`.

- `gemini_live` (**default**) — Gemini Live API, `gemini-3.5-transcribe-live`, with the Google AI
  Studio key from `provider:gemini:api_key`. Session rotation at 9 min 30 s / `goAway` with a
  2 s drain and final dedupe; `audioStreamEnd` after 500 ms of silence; configuration errors
  map to `config.api_key_invalid` / `config.model_not_found`. See `AUDIO_ARCHITECTURE.md`.
- `apple` — on-device `SFSpeechRecognizer` inside the helper; partial/final events.
- `cloud_realtime` — live cloud STT over WebSocket. The transport is chosen from
  the transcription-role model id (`bluey_protocols::voice_live::transport_for_model`):
  - **MAI-Transcribe-1.5** (`MAI-Transcribe-1.5`, `mai-transcribe`, or the Foundry
    catalog URI `azureml://registries/azureml-cogsvc/models/MAI-Transcribe-1.5/versions/2026-06-02`) →
    Foundry **Voice Live**. The catalog URI and version are **not** sent on the wire.
    Voice Live gets `input_audio_transcription.model = mai-transcribe` (service default = 1.5).
    Fast Transcription REST (Foundry playground / file upload) uses
    `enhancedMode.model = "MAI-Transcribe-1.5"` on
    `POST …/speechtotext/transcriptions:transcribe?api-version=2025-10-15` — that is
    WAV/MP3/FLAC, not live PCM. **MAI-Transcribe-2** aliases still map if the project
    has that model; Bluey's default is 1.5 because 2 is not on every Foundry project.
    The WebSocket `model=` query is a Voice Live _companion_ (`BLUEY_MODEL_VOICE_LIVE`,
    default `gpt-4.1-mini`) — fully managed, not a Foundry deployment, and **not**
    `gpt-5.6-luna` / `gpt-6-astra` (those are not on the Voice Live companion list).
    PCM16 @ 16 kHz matches helper capture. Auth: Foundry `api-key` header.
  - **OpenAI STT** (`gpt-4o-mini-transcribe`, `gpt-4o-transcribe`,
    `gpt-4o-transcribe-diarize`, `gpt-realtime-whisper`) → Azure/OpenAI
    `/openai/v1/realtime?intent=transcription`. Often **not deployed** on Foundry
    resources; Bluey's default is MAI-Transcribe-1.5.
    File-based Azure Speech Fast Transcription is the Foundry playground path (WAV/MP3/FLAC),
    not live meetings. Codec: `bluey_protocols::voice_live` + shared `realtime::parse_event` /
    `append_audio`; manager: `src-tauri/src/transcription/cloud_realtime.rs` (Voice Live over
    `api-key`; the OpenAI realtime transport is rejected as `not_supported` because it expects
    24 kHz audio while the helper captures 16 kHz).
- `mock` — fixture-driven for tests.
  Speaker labels derive from the audio channel (`microphone` → "You", `system` → other party,
  labelled per mode) with explicit confidence; Bluey never claims certain diarization.

**Batch (`ai_transcribe_file`)** — a whole recording (WAV, MP3, AIFF, AAC, OGG, FLAC) goes through
the transcription-role provider in one `generateContent` call on `gemini-3.5-transcribe` with
`audioTranscriptionConfig { languageCodes, diarization, wordTimestamp }` (`AiProvider::transcribe_audio`;
other providers answer `not_supported`). Files up to 14 MB travel inline as `inlineData`; larger ones
use the Files API resumable upload (`upload/v1beta/files`, polled until `ACTIVE`) and are deleted right
after the call. `transcription::batch` turns the `audioTranscription` speaker turns into finalized
`TranscriptSegment`s (`speaker = spk_n`, cut on speaker change / 1.5 s pauses / 40 words, estimated
timings when the model returns none), stores them when privacy → store transcripts is on, and adds a
`recording_imported` event to the session — the one given (segments start after its last
stored segment), or a new completed "Imported · <file>" session. Uploads are deleted right after
the call — also when the upload fails or times out; recordings above 512 MB are refused (convert
to MP3/FLAC first); the service's 30-minute (with diarization/word timestamps) and 1-hour caps
are enforced server-side and surface as `ai.invalid_request`. Nothing is created for a recording
without speech (`transcription.no_speech`), and a new session requires session history to be on.
Settings → Sessions → *Import recording…* / *Add recording*.

### Research

Research Router → `none | search | search_scrape | deep_agent` (ADR 0004). `search`/`scrape`
run in Rust (Exa `POST /search`, Firecrawl `POST /v2/scrape`); `deep_agent` spawns the Bun
sidecar with scoped tools — `RESEARCH_BACKEND=gemini` (default: Gemini function calling over
`@google/genai`, exactly `GEMINI_API_KEY` in its environment) or `claude` (the Claude Agent SDK,
with the `ANTHROPIC_*` / Foundry variables; see `sidecars/agent/README.md`). The sidecar runs
with a **cleared environment**: `PATH`/`HOME`/`TMPDIR`/`USER`/`LANG` plus the variables
`AgentManager::job_env` passes for the selected backend, so `.env` keys loaded into Bluey's own
process never reach it for the other backend. Public queries only; the sidecar is never used for
the latency-sensitive live paths, which stay on the direct provider adapters above.

### Offline behaviour

There is no offline mode or banner. Each request that cannot reach its provider fails on its own
with `BlueyError{kind: network}` (`network.timeout`, `network.http_5xx`, …) and a *Retry* action,
shown on that turn in the HUD with the copy from `src/lib/errors/present.ts` ("Network problem").
Mode switching, settings, session history, transcript display, screen capture and local OCR
don't need the network and keep working; live transcription handles outages on its own
(`audio.error{stt_degraded}` while the provider reconnects — see `AUDIO_ARCHITECTURE.md`).

### Performance targets (targets, not guarantees)

shortcut reaction < 100 ms · capture < 200 ms · OCR < 500 ms · context assembly < 300 ms ·
fast model first token < 1 s where the provider allows · normal answer 2–3 s · transcript partial
< 1 s. Dev overlay shows each stage.
