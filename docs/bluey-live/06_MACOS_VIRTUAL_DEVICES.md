# 06 — macOS virtual media devices

## Product intent

For authorized presentations, accessibility and disclosed virtual agents, offer system-recognized devices such as "Bluey AI Virtual Camera" and "Bluey AI Virtual Microphone". Device names and externally presented identity must be truthful. Native publishing is optional and separately gated; private previews do not require device installation. No integration intended to evade a meeting application's checks, identity verification, interview monitoring or system permissions.

## Platform feasibility

Apple's [Core Media I/O camera extension guide](https://developer.apple.com/documentation/coremediaio/creating-a-camera-extension-with-core-media-i-o) documents modern camera extensions on macOS 12.3+. Bluey's stated minimum is macOS 14. Apple also documents [Audio Server Driver Plug-ins](https://developer.apple.com/documentation/coreaudio/creating-an-audio-server-driver-plug-in) for virtual audio devices and a [driver-extension sample](https://developer.apple.com/documentation/coreaudio/building-an-audio-server-plug-in-and-driver-extension). These establish platform feasibility, not Bluey's compatibility or entitlement eligibility.

Evaluate modern supported approaches only. Do not require users to disable SIP, library validation, sandboxing or system integrity protections. Do not load legacy camera code into third-party applications. Review the existing Tauri bundle, Xcode signing, deployment target, app group and installer/notarization strategy before writing extensions. Signing credentials and entitlements are unresolved.

## Native subsystem requirements

| Capability | Requirement |
| --- | --- |
| Install | Separate explicit user action, documented OS prompts, accurate installed/version state, cancellation and removal. |
| Discover | Stable, clearly labeled device identities; no device impersonation or automatic system default changes. |
| Preview | Private audio/video test before any external activation; verify whether the OS supports the selected format. |
| Output | Accept only authorized, identified media from current session; no covert audio/video replacement. |
| Controls | Mic/camera independent, mute/stop immediate, human takeover, reconnect muted. |
| Privacy | No persistent media files; no media or credentials in extension logs. |
| Compatibility | Test genuine supported Intel and Apple Silicon macOS installations, multiple consumers, standard device settings and restart/update. |
| Failure | Idle/disconnected slate or no frames as appropriate, silence for inactive audio, never recycle prior live content. |

The extension should not contain an LLM, a provider SDK or a durable credential. Keep its responsibility limited to authorized media delivery and lifecycle, with a minimal reviewed app-to-extension interface. The app owns consent and disclosure; any uncertainty or loss of session ownership closes publication.

## Verification checklist

- Clean install, OS approval denied, granted, revoked and uninstall.
- Signed universal builds or separate architectures, notarization and updater behavior.
- Supported formats, multiple readers, sleep/wake, sample clock drift, hardware changes, crash and disconnect.
- Camera never presents a stale face when stopped; microphone never plays prior content on resume.
- Permission denial results in an actionable message, not silent fallback to an unsupported mechanism.
- AI disclosure survives all approved external output paths. No release if the destination cannot support clear disclosure/authorized use.
- Existing Bluey capture, audio, HUD and application update functionality remain unaffected.

## Implementation gate

Native work is deliberately deferred until the private voice/stock-avatar preview, policy review and supported-platform experiments have passed. Produce an ADR documenting the selected platform approach and the observed Intel/Apple Silicon results. Test in an isolated environment before packaging the production installer. No native implementation or compatibility claim is made in this documentation.
