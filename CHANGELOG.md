# Changelog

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
