# 12 — Domain model, state machine and application contracts

This document extends 02. All names and TypeScript shapes are proposals; Rust and TS must serialize identically once adopted. Use the current bluey-core/domain conventions rather than introduce an independent state system.

## 1. Ownership matrix

| Data | Authoritative owner | Consumers | Lifetime |
| --- | --- | --- | --- |
| Durable profile/settings | Existing local storage via Rust | UI/context engine | Until user changes/deletes |
| Profile context projection | Local context engine + validated revision | Current session/authorized worker | Bounded, revocable |
| Session lifecycle | Rust Live manager | UI, worker adapter | One session |
| Conversation turn | Session coordinator | UI, private renderer, worker | Current turn + permitted history |
| Provider connection | Adapter | Coordinator diagnostics | Connection |
| External permission | Deterministic coordinator | Authorized output policy | Explicit scope/expiry |
| UI presentation state | React store | Current window | Window lifetime |
| Media buffer | Private renderer/approved runtime | Current session only | Ephemeral |
| Credentials | Keychain or trusted server secret store | Authorized backend only | Until revoke/rotate |
| Usage | Provider receipts + local estimate | User, diagnostics | Retention-controlled |

## 2. Proposed vocabulary

Use stable opaque IDs, not names, URLs or raw sensitive identifiers. Timestamps distinguish wall clock for display from monotonic time for durations. Every wire event has a version.

```ts
type LivePhase =
  | "idle" | "configuring" | "connecting" | "ready"
  | "listening" | "thinking" | "awaitingApproval" | "speaking"
  | "paused" | "recovering" | "stopping" | "ended" | "error";
type SessionPurpose =
  | "privateRehearsal" | "privateVoicePreview" | "privateAvatarPreview"
  | "disclosedAssistiveReading" | "identifiedProjectRepresentative"
  | "disclosedPresentation";
type OutputClass = "private" | "identifiedRoom";
type TurnStatus =
  | "collecting" | "inputFinal" | "drafting" | "draftReady"
  | "approved" | "playing" | "completed" | "interrupted"
  | "rejected" | "failed";
type LiveErrorCategory =
  | "permission" | "policy" | "configuration" | "context"
  | "network" | "provider" | "budget" | "device" | "internal";
interface LiveSessionIdentity {
  sessionId: string;
  epoch: number;
  schemaVersion: number;
}
interface LiveContextRef {
  profileId: string;
  profileRevision: number;
  sourceSetRevision: string;
  contextRevision: string;
}
interface LiveStatus extends LiveSessionIdentity {
  phase: LivePhase;
  purpose: SessionPurpose;
  outputClass: OutputClass;
  context: LiveContextRef;
  micEnabled: boolean;
  avatarEnabled: boolean;
  outputAuthorized: boolean;
  currentTurnId?: string;
  lastEventSequence: number;
  error?: { code: string; category: LiveErrorCategory; retryable: boolean };
}
interface LiveEventEnvelope extends LiveSessionIdentity {
  sequence: number;
  monotonicMs: number;
  turnId?: string;
  kind: string;
  payload: unknown;
}
```

Examples are for application coordination, not raw device/media routing. No secret values or raw media in these events. A profile revision reference is not consent. For external participation use the platform's identified room participant and separate authorization record; do not make private simulations eligible for external delivery.

## 3. Session state transition table

| From | Action/event | To | Required behavior |
| --- | --- | --- | --- |
| idle | Open setup | configuring | No capture/room/media; inspect readiness. |
| configuring | Valid private start | connecting | Freeze context revision, begin scoped provider/mock setup. |
| configuring | Failed readiness | configuring | Show actionable issues; no side effects. |
| connecting | Provider ready | ready | Output stays inactive until user action or permitted policy. |
| connecting | Failure | error | Cleanup partial resources; no automatic scope expansion. |
| ready | Begin permitted input | listening | Start explicit source; no unrelated capture. |
| listening | Final input turn | thinking | Associate stable turn ID; evaluate relevance. |
| thinking | Draft complete for review | awaitingApproval | Show immutable draft revision. |
| thinking | Private response begins | speaking | Clearly private; no external output. |
| awaitingApproval | Reject | listening | Mark rejected; no playback to recipients. |
| awaitingApproval | Edit | awaitingApproval | New draft revision; invalidate prior approval. |
| awaitingApproval | Approved private playback | speaking | Play exact chosen text locally. |
| awaitingApproval | Approved disclosed contribution | speaking | Only if current identified room and scope validated. |
| speaking | Turn complete | listening | Commit actual completion status, release resources. |
| speaking | Interruption | listening | Retire generation; distinguish partial utterance. |
| ready/listening/thinking/speaking | Pause | paused | Cancel active turn; stop media, preserve permitted metadata. |
| paused | Resume private | ready | New turn generation; no old content replay. |
| paused | Resume external | configuring | Require current scope/disclosure check; muted until authorized. |
| active | Recoverable network loss | recovering | Stop output; close or invalidate connection. |
| recovering | Reconnect succeeds | ready | New epoch; private preview only until fresh external validation. |
| recovering | Retry exhausted | error | Actionable failure; no silent provider switch. |
| any non-ended | Stop / quit / revoke | stopping | Immediate mute/disable; invalidate all pending work. |
| stopping | Cleanup completes | ended | Record end reason and cleanup results. |
| stopping | Cleanup incomplete | ended | Local output closed; report remote cleanup pending or failed. |
| error | User reset | configuring | New session or epoch; never restore old approval. |
| ended | Start another | configuring | New session identity; no history leakage. |

Reject invalid transitions with explicit errors and no side effects. Reducer is pure and independently unit-tested. Async effects consume committed transitions; they cannot manufacture authority.

## 4. Turn and draft semantics

- A partial transcript can be replaced; a final segment is immutable unless user makes an explicit correction with provenance.
- Turn ID is unique per session. Duplicate finals with same producer identity do not create new turns.
- A draft has immutable draftId, revision, text, source fact IDs, role and uncertainty flags. UI edits create another revision, never mutate approved content in place.
- A private simulation draft is labeled example, not a statement made by the user.
- Store whether a reply was proposed, approved, heard/completed or interrupted. Never imply a draft was actually spoken.
- On new turn, stop, scope change, profile edit or consent withdrawal, invalidate pending approval and stale worker events.
- A stop initiated locally does not need a remote acknowledgment to disable local media. Report remote acknowledgment independently.
- History must not merge a generated sample answer into factual profile evidence.

## 5. Suggested command contract

| Command | Input | Result | Precondition / behavior |
| --- | --- | --- | --- |
| live_get_capabilities | None or selected provider ref | Capability snapshot | No live request unless explicit check. |
| live_validate | Draft session settings | Issues + validated configuration | No capture, paid room or output. |
| live_prepare | Validated session spec | Session identity + status | Scope frozen; initial private state. |
| live_start_preview | Session identity | Canonical status | Permission and scope valid. |
| live_status | Session identity | Snapshot | No secret/raw media. |
| live_pause | Session identity | Status | Idempotent; cancel turn. |
| live_resume | Session identity | Status | Revalidate scope. |
| live_submit_text | Session identity + text | Turn ID | Private typed practice or permitted session context. |
| live_get_draft | Session/turn ID | Immutable draft | Current session only. |
| live_edit_draft | Draft ID/revision + text | New draft | Stale revisions rejected. |
| live_preview_draft | Draft ID/revision | Status | Private output only. |
| live_reject_draft | Draft ID/revision | Status | No external delivery. |
| live_stop | Session identity | Status | Immediate local closure; idempotent. |
| live_takeover | Session identity | Status | End AI participation; user control restored. |
| live_delete_session | Session ID | Deletion report | Stop if active; honor retention. |
| live_get_diagnostics | Session ID | Redacted summary | No raw content by default. |

External room authorization and contribution are separate, reviewed APIs reserved for Slice B. Their exact transport/SDK semantics must be defined after trust and provider spikes. No generic publish-to-arbitrary-destination method in first release.

## 6. Proposed event families

| Kind | Payload content | UI behavior |
| --- | --- | --- |
| live.state | phase, reason, outputClass, sequence | Render canonical status |
| live.readiness | issue codes and user actions | Enable/disable relevant controls |
| live.transcript.partial | source, segment ID, text | Replace same partial |
| live.transcript.final | segment ID, bounded text, timestamps | Append once |
| live.draft.ready | draft ref, text, evidence IDs, role | Show clearly labeled draft |
| live.draft.invalidated | draft ref, reason | Disable approval/replay |
| live.turn.completed | turn ref, result status | Update timeline |
| live.output.status | private/identified state, mute reason | Update indicator |
| live.provider.health | connection category, latency sample | Update diagnostics |
| live.usage | estimated/confirmed quantity | Display labeled estimates |
| live.error | stable code, retryability, safe message | Present action |
| live.ended | reason, cleanup result | Summary and end controls |

## 7. Consistency and failure semantics

- Sequence numbers ordered within session epoch; drop old epochs and duplicate sequence IDs.
- A gap triggers a status snapshot or safe resync. Do not assume a missing event implies success.
- Commands validate session identity/revision and serialize conflicting mutations through a coordinator.
- Tauri responses are structured result/error contracts; use existing BlueyError patterns.
- Timeouts distinguish local operation timeout, provider timeout, and invalid authorization. Never retry policy or permission failure automatically.
- Reconnect cannot reuse an old room/approval without a new validated authorization. Recovery never expands source or destination.
- UI startup obtains authoritative snapshot after listener registration to avoid event race; reconcile latest sequence.
- Data version changes require TS/Rust contract fixtures for old/new shapes and unknown enum behavior.
- On profile/source deletion, active dependent session stops before scoped data is purged.

## 8. Deterministic testing

Test all allowed transitions; enumerate disallowed transitions; property test arbitrary event order and duplicate events; simulated provider delay/timeout; stop during every async operation; permission revocation; old snapshot after new state; malformed payload; cross-session event; device unavailable in private preview. Assertions include no paid call on validation, no remote call while cloud disabled, no external media for private purpose, and no raw media in serialized state. Use mock transport to exercise the real frontend reducers.

## 9. Deliverables

ADR LIVE-ADR-01, canonical domain type definitions, pure reducer, transition tests, TS/Rust serialization fixture, typed command/event integration, mock transport, user-visible readiness and failure mapping. Do not add real provider SDK or native device code in this foundational PR.
