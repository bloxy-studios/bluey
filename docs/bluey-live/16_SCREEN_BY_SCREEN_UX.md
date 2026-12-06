# 16 — Screen-by-screen UX specification

Extends 07. Existing Bluey design tokens, components, window ownership, native tray and accessibility rules take precedence. These are functional wireframes, not a final visual design. Do not replace Bluey's current HUD. No mock screenshot should be mistaken for implemented functionality.

## 1. Navigation and information architecture

Entry: current tray/menu or Settings > Live > Open Bluey Live. The existing floating copilot remains unchanged. New window has persistent header and logical sidebar or tabs, depending on existing window architecture.

- Overview / Control Center: readiness, setup, session status, preview.
- Practice: scenarios, user response, example answer, feedback.
- Agents: versioned profile configuration.
- Knowledge: approved documents/facts and source scope.
- Voices: stock voice catalog and private preview.
- Avatars: licensed catalog, appearance and private preview.
- Sessions: history, transcripts, feedback, export/delete.
- Usage & Diagnostics: estimates, errors, provider status.
- Settings & Privacy: provider, permission, retention, branding, accessibility, device availability.

Feature availability can be unavailable/experimental/planned. Do not display a working control for a not-implemented feature; use explicit copy and a read-only state.

## 2. Control Center (empty/setup)

Header: Bluey Live title, "Private preview" status, settings and close. Main panel shows session purpose, selected profile and context review, voice selection, optional avatar (off), provider status and permission checklist. Secondary panel shows recent practice sessions when retention permits.

Wireframe:
```
+---------------------------------------------------------------+
| Bluey Live                 Private preview     Settings  Close |
+------------------+--------------------------------------------+
| Overview         | Set up your session                         |
| Practice         | Purpose: Private rehearsal                  |
| Agents           | Profile: [Choose]   [Review selected facts] |
| Knowledge        | Voice: [Stock voice] [Preview]               |
| Voices           | Avatar: Off                                  |
| Avatars          | Input: [Select]                               |
| Sessions         | Cloud processing: [Current privacy state]    |
| Usage            | Readiness: permission / provider / context    |
| Settings         | [Start private rehearsal]                    |
+------------------+--------------------------------------------+
```

States: no profile (allow general practice or prompt to add), no permission (request only upon explicit action), no key (local mock available), cloud-off (remote disabled), provider unknown (verify), feature unavailable (reason), loading (cancel available), ready (start enabled).
Starting must not ask for unrelated permissions. Do not change current system audio/video defaults.

## 3. Active private practice

Header: session title, timer (elapsed), phase, visible "Private practice • AI simulation". Main transcript distinguishes interviewer simulation, actual user speech, private example and feedback. Input bar supports typed response, push-to-talk or selected permitted audio mode, mute, pause, stop. Example panel has exact text, evidence drawer, "Play example privately", "Edit example", "Try my own answer". Display whether the draft is generated or user-authored.

User flow:
1. Start private scenario.
2. AI interviewer asks one question.
3. User responds; partial/final caption and source shown when supported.
4. Show feedback on actual answer or offer example.
5. User can request follow-up, repeat, change difficulty, pause or end.
6. End shows summary, source-linked feedback, session duration and retention options.
No attempt to direct the model's generated practice speech to an actual interviewer.

## 4. Approved script reader

Purpose: accessibility/authorized reading in a disclosed setting. Separate route from private practice; explicit destination authorization. Screen shows immutable approved text, draft revision, evidence/attribution, role, recipient scope, current disclosure state and controls.

States:
- draft loading: cancel and edit context available
- draft ready: full text visible, review action
- edited: new revision, old approval invalid
- recipient/permission unknown: external action unavailable
- approved: exact statement shown, identified reading control
- playing: clear source, pause/stop/takeover
- interrupted: status reflects incomplete statement; replay requires appropriate new action
- failed: safe private/text alternative, never auto-send
- complete: record status only if retention permits

Do not make "approve" an invisible background shortcut. A manual review action is separate from audio destination selection. External identity remains truthful.

## 5. Identified representative control center (gated)

Show AI participant name and role, approved knowledge collection, intended room, participant permission status, current response mode, budget and takeover controls. Room UI itself identifies the AI. A local indicator alone is insufficient to inform external participants. The system does not offer a human candidate impersonation mode.

Controls: pause, mute AI, end participation, request human handoff, review draft (where enabled), inspect source attribution, connection quality. Reconnect begins non-publishing. If permission or disclosure cannot be maintained, show "Participation paused" with reason.

## 6. Agents screen

List cards: profile name, purpose, active revision, knowledge source count, voice, avatar (optional), last private test and readiness. Actions: new, edit, clone, private test, archive/delete. No active session starts by selecting a card.

Editor sections:
- Overview: name, permitted purpose, description, language.
- Context: select source collection/revision, scope review.
- Style: concise/normal/detailed, tone, pronunciation notes; no identity override.
- Voice: adapter capability-dependent stock options.
- Avatar: off/stock preview options.
- Privacy/limits: existing cloud preference, retention, usage cap.
- Review: changes, validation, private test result, save as revision.

A new draft revision does not silently change a running session. Cloning copies ordinary settings only; never clone credentials, consent, asset rights, output authorization or external room membership.

## 7. Knowledge screen

Left: selected profiles and source collections. Main: document list with source type, imported status, revision, selected scope and action. Details: evidence excerpt, fact list, conflict panel, user-confirmed/document-claim/unknown status. Show when retrieval/index build is running or failed. Editing fact creates a new revision.

Empty: "Add approved sources or start a general practice session."
Conflict: show two competing claims, source references and user decision.
Deletion: show dependent profile/session count and whether the underlying document is shared. Confirm before deleting shared data. Stop affected sessions and invalidate dependent drafts.

## 8. Voice Studio

Catalog tiles: voice name, provider, language, preview status, supported attributes. Filter language and provider. Default stock voice. Detail panel: sample text, play/stop private preview, supported rate/style, pronunciation glossary. Do not display unsupported controls as if they work. Personal voice creation (future) shows explicit eligibility, consent, revocation and provider requirements; no upload until approved.

Preview never changes system default device or broadcasts. On selecting another voice, cancel previous preview. Network/credit failure shows "Preview unavailable" and action.

## 9. Avatar Studio

Library: stock licensed avatar cards, fictional characters, and future consent-verified asset eligibility. No real person's image imported without rights and purpose approval. Selection shows preview, license/consent state, provider capabilities, voice compatibility and usage estimate. Appearance: background/crop/framing/quality where supported. Test private preview with clear synthetic status.

Branding section:
- Show Bluey logo: optional toggle; default on.
- Logo placement: bottom-left/right where supported; disabled when logo off.
- Show display name: optional styling, subject to required external identity.
- AI identity disclosure: separate read-only requirement for external synthetic participation; explain that branding choices do not change it.
- Provider-required labels: preserve.
Private preview always identified in application UI; no external output. No option to make external synthetic media appear to be a live human camera.

## 10. Device settings (gated research / later release)

Display native device availability, version, verified supported OS/architecture, not installed / awaiting approval / installed inactive / unavailable / removal pending state. Offer explicit install/remove only after signed feasibility and release gates. Test pattern/tone preview, permission explanation, clear device names. Never auto-install at upgrade, alter system default or disable platform protections. External authorized use requires separate trust review; no hidden interview use.

## 11. Session history and feedback

Session row: date, purpose, selected profile/revision, duration, completion state, retention status. Detail: actual user transcript, simulated questions, generated examples, approved statements and interruptions labeled separately. Feedback summary includes relevant evidence, uncertainty and suggested practice action. If no transcript is retained, show metadata only and do not fabricate summary.

Actions: search permitted history, export with preview, delete, start new private rehearsal from configuration (not old authority), open referenced evidence if still allowed.
Empty, filtered-no-results, retention-disabled, deleted-source, export-failed and deletion-pending states required.

## 12. Usage and diagnostics

Display provider categories, elapsed time, estimated vs confirmed usage, limit, last verification date and known exclusions. Unknown fees show "Not available". Session diagnostic timeline shows phase, connection state, error codes, latency summaries and cleanup outcome. No sensitive content or credential values. Export redacted support bundle only after user preview and explicit action.

## 13. Accessibility and responsive behavior

Use system text scaling, semantic labels, tab order and focus restoration; Escape stops modal/preview where appropriate; do not hijack existing global shortcuts. Make stop/takeover keyboard-reachable in every active phase. Status conveyed by text/icon, not color alone. VoiceOver announces significant state changes without reading every partial transcript. Respect reduced motion; offer text-only practice and captions. Test narrow window, large text, dark/light mode, fullscreen/spaces, multiple displays and keyboard-only flow.

## 14. UI acceptance and copy

Every screen must have: loading, empty, ready, disabled, permission denied, provider error, offline, stop/cancel and no-data states as applicable. Error copy states what happened, what remains safe, what action is available. Example: "Cloud processing is off. Bluey has stopped the voice session. You can continue with text practice." Do not use misleading "Connected" when only token validation succeeded or "Deleted" when a remote deletion request is pending.

Use mock transport fixtures for every phase and error. No full native build required for basic UI snapshots. Validate existing design docs and accessibility tests before choosing window dimensions, navigation visuals and hotkeys.
