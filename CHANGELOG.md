# Changelog

## v1.0.0 — 2026-12-18

- First release.
- 13 models across Anthropic, OpenAI and Google, prices verified
  2026-12-18 against the official provider pricing pages.
- Per-request, per-day and per-month (30 days) estimates, cheapest
  first, with savings versus the most expensive model.
- Cached-input percentage and custom discount percentage inputs.
- Tier-aware pricing: Claude Haiku 5.5 rates above 100k input tokens,
  OpenAI long-context rates above 272k input tokens.
- Shareable URL state, copy-link and copy-summary buttons.
- Rough paste-text token estimator (about 4 characters per token)
  and a staleness warning when verified prices age past 60 days.
- Zero dependencies; works from `file://`, GitHub Pages, or any
  static host. Node test suite (`node --test`).
