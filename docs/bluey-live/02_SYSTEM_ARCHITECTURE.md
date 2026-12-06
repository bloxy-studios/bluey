# 02 — System architecture

## Existing integration points (verified in repository documentation)

| Existing component | Integration |
| --- | --- |
| `src/context/fusion.ts`, budget and relevance modules | Produce a minimal, scoped context projection and evidence IDs for each conversation; reuse relevance rules. |
| `src/ai/prompt-builder.ts`, `src/modes/prompts` | Share grounding and response style, keep Live's speech policy distinct from the text response contract. |
| `src/transcript`, `src/stores/proactive.ts` | Reuse transcript segments and question events; do not treat a prepared HUD answer as speech authorization. |
| `src-tauri/src/audio`, `src-tauri/src/transcription` | Preserve mic/system separation, existing 16 kHz PCM16 transcription format and fallback; introduce an independently scoped live media path. |
| `src-tauri/swift/BlueyHelper` | Native permission/capture integration; review audio ownership and helper lifecycle. |
| `src-tauri/crates/bluey-core`, `bluey-storage` | Add shared typed state and versioned SQLite migration. |
| `src/lib/tauri`, stores, mock transport | Add typed commands/events, deterministic fake sessions, scoped capabilities. |
| `sidecars/agent` | Existing research sidecar stays independent; it is not the voice worker. |
| `src-tauri/src/secrets`, auth, release scripts | Reuse Keychain, browser auth and signed release architecture. |

Existing Gemini Live transcription sessions are transcription-only. Do not enable generation in that provider by changing a flag. Live speech must use an independently managed session.

## Logical topology

```mermaid
flowchart LR
  U[User or authorized participants] --> I[Explicit input and session consent]
  I --> L[Live session coordinator]
  C[Existing context engine] --> G[Scoped facts and response policy]
  G --> L
  L --> A[LiveKit agent runtime / approved model]
  A --> P[Private preview or authorized response gate]
  P --> S[Speech]
  P --> V[Optional disclosed avatar]
  S --> O[Permitted audio destination]
  V --> O2[Permitted video destination]
  L --> H[Session state and diagnostics]
  H --> UI[Bluey Live control center]
```

The external-output gate is owned by Bluey, not by an LLM or avatar provider. Remote agent instructions cannot grant permission, acknowledge consent, change device state or publish to another destination. No hidden AI participant.

## Proposed boundaries (paths are not yet created)

- `src/features/live/`: control center, private preview, studio, device health, consent flow.
- `src/live/`: context projection, session commands, speech approval state and view models.
- `src/stores/live.ts`: UI projection of canonical backend state, keyed by session ID.
- `src-tauri/src/live/`: lifecycle manager, capability/authorization checks, cancellation, usage limits, event normalization.
- `src-tauri/crates/bluey-core/src/live/`: shared types, mode policy, state machine, error taxonomy.
- `src-tauri/crates/bluey-storage/`: migrations for profile metadata, sessions and consent records; no raw media.
- `sidecars/live-agent/` or separate deployed worker: LiveKit Agents adapter, realtime/pipeline provider adapters and test doubles. Runtime and deployment decision at discovery; do not add both stacks speculatively.
- Native media extensions: separate signed targets only after platform feasibility is verified; no legacy injection or undocumented hooks.

Keep Rust as the authority for session lifecycle and locally enforceable permissions. TypeScript builds context from the current engine; send only a consented projection. Do not put service secrets in a WebView. Evaluate a local authenticated broker versus a deployed token service for room credentials; worker credentials stay server-side and scopes are session-limited.

## Session model

```ts
type LiveMode = "preview" | "simulation" | "voice" | "avatar";
type LiveState = "idle" | "configuring" | "connecting" | "ready" |
  "listening" | "thinking" | "awaitingApproval" | "speaking" |
  "paused" | "recovering" | "stopping" | "ended" | "error";
type OutputAuthority = "private" | "approvedContribution" | "authorizedRepresentative";
interface LiveSessionSpec {
  sessionId: string;
  mode: LiveMode;
  profileId: string;
  profileRevision: number;
  contextRevision: string;
  authority: OutputAuthority;
  providerProfileId: string;
  voiceProfileId: string;
  avatarProfileId?: string;
  consentRecordId?: string;
  mediaDestinations: string[];
}
interface LiveEvent {
  sessionId: string;
  epoch: number;
  sequence: number;
  monotonicMs: number;
  kind: string;
}
```

This is a proposed domain contract, not executable code. A new epoch invalidates approvals, pending audio/video, stale events and prior room authorization. Deduplicate sequence IDs; stop is idempotent. Reconnect starts muted. Failure of consent validation, credential refresh or context scope must not fall through into output.

## Command and event surface

Suggested commands: `live_validate`, `live_prepare`, `live_start_preview`, `live_authorize_output`, `live_pause`, `live_stop`, `live_takeover`, `live_approve_utterance`, `live_reject_utterance`, `live_status`, `live_delete_session`. Names require review against current commands. Events: state transition, transcript partial/final, proposed utterance, approval invalidation, consent change, provider error, output mute, quality, usage and ended. Each external publication decision is auditable without logging content by default.

## Storage and context isolation

Store session ID, provider/model descriptors, selected profile revisions, consent state, transcript references (if enabled), error category and aggregate metrics in SQLite. Durable preferences are distinct from ephemeral authority. Reuse existing retention/delete behavior. Do not persist raw audio/video, room tokens, temporary uploads or secrets. Separate session contexts; old events cannot affect the new session.

## Deployment assumptions and risks

LiveKit worker placement, macOS native media SDK support on x86_64, signed extension distribution, native SDK compatibility, provider feature parity and cloud cost all require spikes. Private voice preview is the first target and must be testable with mock transport without network. No deployment architecture is approved merely because an SDK documents a feature.
