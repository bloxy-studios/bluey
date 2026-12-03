# 07 — UX, settings and Agent Studio

## Navigation and interaction

Retain the floating HUD as the default text experience. Add an explicit Live control center rather than crowding the HUD. Reuse Bluey's existing UI primitives, spacing, accessibility and theme described in [Design](../DESIGN.md). The Live window can be closed without ambiguity: if a permitted session continues, show a persistent visible tray/status indicator and controls; otherwise stop and confirm teardown. Never obscure active media publication.

## Control center layout

Header: session mode, selected profile, readiness and clear state (Standby, Listening, Thinking, Awaiting approval, Speaking, Paused, Disconnected, Ended).

Preview: avatar or audio visualization, explicit private/external status, AI identity label for external sessions, mic and camera state, connection quality and estimated session usage.

Controls: start private preview; request authorized participation; pause/resume; mute; camera off; approve/reject current exact utterance; edit; replay privately; take over; end. Stop and takeover are always reachable. Show a short reason when disabled. No start with missing consent or privacy settings.

Transcript: distinct input, AI response and user-approved text labels; partial/final indication; evidence drawer and uncertainty flags. If retaining transcript is disabled, do not imply recoverability.

## Settings

| Group | Setting | Default / behavior |
| --- | --- | --- |
| General | Startup mode | Copilot, no automatic Live session. |
| General | Response authority | Private preview; manual approval for authorized external contributions. |
| Voice | Provider/model/voice/language | Configurable only among verified available options; stock voice. |
| Voice | Rate, style, pronunciation | Provider capability-based; preview before applying. |
| Voice | Turn detection / interruptions | Conservative defaults; show unsupported options honestly. |
| Context | Active profile, source collection, screen scope | User-selected; current session only. |
| Avatar | Provider/avatar/background/framing/quality | No avatar by default; preview required. |
| Appearance | Show Bluey logo | Optional on/off decorative branding. |
| Trust | AI identity disclosure | Always enabled for external synthetic participation; informational/read-only, with consent workflow. |
| Audio/video | Input/output device selectors | Explicit selection, independent mute and video stop; never silently change system defaults. |
| Devices | Install/remove native devices | Off/not installed initially; signed install and OS consent. |
| Privacy | Cloud AI, retention and capture scope | Existing preferences apply; raw media never retained locally. |
| Cost | Session duration/usage limit, estimate, provider billing | Warn before starting and pause/stop when a configured limit is reached. |
| Diagnostics | Connection health, latency, dropouts, provider status | Local aggregate telemetry by default; redacted support export. |
| Accessibility | Keyboard, VoiceOver, reduced motion, captions | Respect system settings; do not rely on color alone. |

If the user turns off the decorative logo, the synthetic identity indicator remains intact in external contexts. Private simulations do not need external-broadcast labeling because no external publication is possible; their in-app state still says Simulation or AI preview.

## Agent Studio

Proposed tabs: Agents, Knowledge, Voices, Avatars, Sessions, Usage and Privacy. An agent profile contains name, purpose, mode, approved context sources, response preferences, supported languages, provider references and allowed session role. Version settings; show a diff and run a private test before activation. Custom prompts may shape tone and purpose but cannot grant output authority or override truthfulness. Clone a profile without copying credentials or third-party likeness rights. Deletion revokes unused references and asks for confirmation before deleting shared assets.

Knowledge screen: select/import using existing document pipeline, see provenance, flag conflicts, review facts, mark source scope, delete and rebuild indexes. Voice Studio: supported stock voice list and playback; consent verification for personal voices. Avatar Studio: licensed catalog, consent state, private preview, quality and removal. Session screen: transcript, approved utterances, feedback, summary/action items, aggregate metrics and export subject to retention.

## UX acceptance

Keyboard-only path to stop and take over; clear disclosure and state to sighted and screen-reader users; no external output from a simulation; stale approvals visibly expire; configuration change requiring new consent explains why; costs and provider errors actionable. Use mock transport for UI work and no actual media on developer previews.
