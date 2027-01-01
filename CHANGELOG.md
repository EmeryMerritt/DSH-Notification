# Changelog

## 1.1.0 — 2027-01-01

- **DSH Desktop 0.4.0-rc.2 compatibility**: widened `engines.dsh` from
  `^0.3.0-rc.4` to `>=0.3.0-rc.4 <1.0.0-0`, covering DSH 0.3.0-rc.4 and all
  later 0.x releases/pre-releases while leaving the unverified 1.0+ line out.
- Verified against the installed DSH 0.4.0-rc.2 runtime: `session/event`
  (`turn/end.completed`), `approval/request`, `user-questions/request`,
  `webServer.register`, and the sidebar/main/plugin-row Client slots remain
  compatible; no runtime API migration was required.
- Audited the installed DSH upgrade guides from 0.3.0-rc.4 through
  0.4.0-alpha.3: the only relevant Cordis change (listener options must be an
  `EventOptions` object) was already satisfied; unrelated guides do not touch
  this plugin's surfaces.
- Version markers, build verification, tests, package metadata, README,
  release notes and tarball updated to 1.1.0. Existing settings and audio
  references remain in the same data directory and format.

## 1.0.0 — 2026-12-22

- Initial public-ready release for DSH Desktop 0.3.0-rc.4.
- Host observers for real `turn/end` completions, `approval/request`, and
  `user-questions/request` (confirmation notifications outrank completions).
- Native Windows Toast notifications via a persistent WinRT worker and a
  plugin-owned AppUserModelID, with Chinese title/body and custom character icon.
- Three sound modes: Windows default, user-referenced local MP3/WAV, and mute.
  Custom playback uses a hidden WPF player with volume control, preview, and
  automatic fallback to the Windows default when the reference is invalid or
  cannot be decoded.
- No bundled or downloaded audio; no crawling, cracking, or third-party assets.
- Native-styled settings panel at `DSH Notification` in the left sidebar and in
  the plugin's own configuration page.
- Atomic local settings persistence, corrupt-file recovery, duplicate guards,
  optional Windows notification permission reporting, and explicit test button.
- Character artwork replaced with the supplied blue-haired whale-maid PNG;
  distribution sizes generated without changing the character image.
