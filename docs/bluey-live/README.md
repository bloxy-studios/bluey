# Bluey Live — feature specification

Status: proposed, documentation only. Baseline: main at 5ba5527f43bcc4dd37fcef5ada4d78e6ed855523. No feature is implemented by these documents.

Bluey Live expands Bluey from a text copilot into a real-time conversational system with a spoken interface and an optional, clearly identified digital avatar. It reuses the existing context engine, native capture and session model rather than replacing them. The initial targets are private rehearsals, accessibility, authorized AI participation in meetings, and disclosed presentations.

## Read in order

| Document | Purpose |
| --- | --- |
| [01_PRODUCT_REQUIREMENTS.md](01_PRODUCT_REQUIREMENTS.md) | Goals, use cases, modes, features, exclusions, acceptance criteria |
| [02_SYSTEM_ARCHITECTURE.md](02_SYSTEM_ARCHITECTURE.md) | Existing code integration, component boundaries, session contracts |
| [03_VOICE_AND_LIVEKIT.md](03_VOICE_AND_LIVEKIT.md) | Voice runtime, providers, turn handling, approval and reliability |
| [04_CONTEXT_AND_PERSONA.md](04_CONTEXT_AND_PERSONA.md) | Profile grounding, first-person practice, truthful identity, prompt and evaluation contract |
| [05_AVATAR_STUDIO.md](05_AVATAR_STUDIO.md) | Avatar profiles, provider adapters, rendering, consent and audiovisual output |
| [06_MACOS_VIRTUAL_DEVICES.md](06_MACOS_VIRTUAL_DEVICES.md) | Native camera/microphone research and authorized output requirements |
| [07_UX_AND_SETTINGS.md](07_UX_AND_SETTINGS.md) | Control center, workflows, settings, studio, accessibility |
| [08_SECURITY_PRIVACY_AND_TRUST.md](08_SECURITY_PRIVACY_AND_TRUST.md) | Threat model, consent, credential isolation and data lifecycle |
| [09_TESTING_AND_ROADMAP.md](09_TESTING_AND_ROADMAP.md) | Acceptance tests, milestones, release gates and unresolved decisions |

## Core decisions

- Preserve existing Copilot, modes, transcription providers, local sessions and privacy settings.
- Add a separate Live session lifecycle and opt-in media output; text suggestions never imply permission to speak or publish.
- Prioritize a voice-only private preview, then authorized spoken contributions, then avatar rendering and platform integration. Ship native virtual devices only after consent/disclosure, signing and compatibility gates pass.
- Use LiveKit as a candidate media transport and agent runtime, not as the sole source of context or durable application state. Evaluate its inference path versus bring-your-own-provider billing.
- Start with stock or appropriately licensed avatars, then evaluate consent-verified personal likenesses and voice profiles. No local generative video model in the initial release.
- Separate an optional decorative Bluey logo from required AI identity disclosure in external AI-generated sessions. A branding toggle must never silently suppress material identity information. The agent can sound natural without claiming to be the person whose profile it has.
- First-person language is supported for scripts, clearly marked role-play and approved attributed quotes, grounded in verified facts. In external conversations, the autonomous agent identifies itself accurately, including when asked, and does not stand in for a human in a real assessment.

## Existing references

[Architecture](../ARCHITECTURE.md) · [Audio](../AUDIO_ARCHITECTURE.md) · [AI](../AI_ARCHITECTURE.md) · [Modes](../MODE_SYSTEM.md) · [Security](../SECURITY.md) · [Permissions](../MACOS_PERMISSIONS.md) · [Helper protocol](../HELPER_PROTOCOL.md) · [Testing](../TESTING.md) · [Releasing](../RELEASING.md)

All file paths, interfaces, model choices and budgets in this folder are proposals unless explicitly described as existing. Do not treat sample interfaces as shipped contracts. No API key, customer resume, private media, or user identity belongs in this public documentation.
