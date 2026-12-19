# Changelog

## Unreleased

- README: Python (`fetchlayer-python`) and Rust (`fetchlayer-rust`) in Related SDKs.
- README: centered hero and badge rows; bundle-size badge removed.

## 0.1.2 (2026-12-19)

- **Fix:** retries now follow the API's `retryable` flag only. A 429 without the flag is no longer retried, and `quota_exceeded` (429, `retryable: false`) is never retried.
- README: live badges (platforms, requests today, MCP tools), and `@fetchlayer/tiktok` in Related SDKs.

## 0.1.1 (2026-12-19)

- README: Related SDKs lists only public repos, adds Go (`fetchlayer-go`), and adds the hero banner.

## 0.1.0 (2026-12-19)

- First release: one typed, zero-dependency client for all 41 FetchLayer platforms (305 endpoints), with typed errors, retries, async-iterator pagination, `timeoutMs` pass-through and AI tool definitions.
