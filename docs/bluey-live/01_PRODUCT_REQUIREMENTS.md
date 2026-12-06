# 01 — Product requirements

## Product thesis

Bluey already captures permitted screen/audio context, transcribes and detects questions, builds a context snapshot, and prepares a text answer. Live adds a voice and visual interaction surface while keeping the user in control. A live session is explicit, scoped and reversible. The default on upgrade remains Copilot; nothing starts broadcasting by itself.

## Users and scenarios

| Scenario | Desired result |
| --- | --- |
| Private interview rehearsal | A realistic role-play with a simulated interviewer and profile-grounded example answers; coaching afterwards. |
| Accessible communication | A user approves a prepared utterance and an identified assistive voice reads it in an agreed setting. |
| Authorized AI meeting representative | Other participants know an AI is contributing; it answers questions from an approved project or personal knowledge base and hands off when uncertain. |
| Digital presenter | A clearly identified virtual presenter explains material, answers audience questions, and uses consented/licensed voice and visual assets. |
| Sales/customer support training | Practice objections, discovery and handoffs in a simulation; evaluate transcript and feedback. |

Out of scope: secretly replacing a candidate in a real hiring interview, exam, identity/liveness verification or other assessment; impersonating a person without consent; representing synthetic speech or video as a live human; bypassing meeting restrictions, monitoring or disclosure. For an actual interview, retain preparation and written assistance only where the interviewer permits it.

## Modes

- Copilot: unchanged written suggestions; existing keyboard shortcuts, structured outputs and modes.
- Voice preview: private playback, input selection, live transcript, voice settings and simulated dialogue; no external publication.
- Voice agent: explicitly identified AI representative in a consented external session. Default manual approval; authorized autonomous contributions are optional and policy-scoped.
- Avatar agent: voice agent with disclosed stock, fictional or consent-verified digital representation. Independent camera and microphone controls.
- Simulation: private practice with interviewer, customer, teammate or presenter roles; configurable scenario, difficulty, feedback and evaluation; no external publication.

Mode change requires a fresh output authorization whenever destination, participants, identity or data scope changes. A room invitation alone is not consent.

## Feature inventory and priorities

P0 is required for the first safe voice release. P1 expands the authorized visual experience. P2 is later exploration.

| ID | Priority | Capability and success condition |
| --- | --- | --- |
| LIVE-01 | P0 | Start, pause, resume, stop; visible status; external output defaults off. |
| LIVE-02 | P0 | Streaming speech input/output, language selection, partial/final transcript and cancellation. |
| LIVE-03 | P0 | Context-aware answers from approved documents, resume, notes, screen snippets and current session memory; no invented profile claims. |
| LIVE-04 | P0 | Manual approval/edit, decline, replay privately, and human takeover; stale approvals cannot send. |
| LIVE-05 | P0 | Turn detection, interruption, backchannel handling, and no self-triggered speech loops. |
| LIVE-06 | P0 | Stock voice selection, rate and tone settings where supported, pronunciation glossary, multilingual operation. |
| LIVE-07 | P0 | Session history, timeline, transcript export, deletion, privacy notices and visible health. |
| LIVE-08 | P0 | Provider credentials, explicit cloud opt-in, cost estimates, limits and fail-closed disconnects. |
| LIVE-09 | P0 | Private mock interview and meeting simulation; rubric feedback from actual transcript rather than fabricated achievements. |
| LIVE-10 | P1 | Avatar catalog, preview, profile selection, video quality, expressions/listening state, background/framing where supported. |
| LIVE-11 | P1 | Audio-driven animation and synchronized voice/video from one authorized source; graceful voice-only fallback with approval. |
| LIVE-12 | P1 | Native virtual microphone and camera, clearly named and identified; explicit install/enable, mute, preview and removal. |
| LIVE-13 | P1 | Optional decorative branding, mandatory external AI disclosure, accessible indicators. |
| LIVE-14 | P1 | Agent Studio: versioned agent instructions, context collections, permissions, response style and profiles. |
| LIVE-15 | P1 | Knowledge Base: approved source import, provenance, indexing, search, edit and deletion. |
| LIVE-16 | P1 | Quality dashboard: turn latency, audio/video sync, connection quality, dropped media and interruptions. |
| LIVE-17 | P1 | Consent-verified custom voice/likeness, provider asset lifecycle, revocation and preview; gate separately from stock assets. |
| LIVE-18 | P2 | Additional avatar/voice providers, optional local rendering research, configurable fictional character behavior and presentation integrations. |

## Functional behavior

When a session is configured, Bluey validates provider readiness, permissions, privacy mode, selected knowledge sources and any external participation authorization. The user sees a preview. In private simulation, the user can hear generated examples, including first-person scripts. In external participation, Bluey identifies its role and scopes all answers to the authorized purpose. Manual approval locks the exact utterance to be spoken, not merely the topic. A new turn invalidates an earlier pending response. Stop or human takeover cancels all pending media and requires explicit re-arm before any further external publication.

## Non-functional goals

- Preserve existing text path, UI responsiveness, local-only settings, and raw-audio-never-stored policy.
- Explicit, understandable state transitions and errors; never switch provider, enable camera, change identity or resume external output silently.
- macOS 14+ on supported Intel and Apple Silicon configurations; actual compatibility is a release criterion, not presumed.
- Separate transient media from durable transcript and metadata; minimal default data retention.
- Measurable performance targets, configurable budgets and accessibility with keyboard, reduced motion and VoiceOver.
- No mandatory Bluey-operated subscription introduced by the feature specification.

## Definition of done

Each capability needs a reviewed product contract, typed interface, mock fixtures, failure and cancellation coverage, privacy review and documented acceptance tests. No experimental output capability enabled by default. See [testing and roadmap](09_TESTING_AND_ROADMAP.md).
