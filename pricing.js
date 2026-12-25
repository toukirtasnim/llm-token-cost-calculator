"use strict";
/*
 * pricing.js — single source of truth for model prices.
 *
 * Prices are USD per 1,000,000 tokens, verified 2026-12-18 against the
 * official provider pages listed in SOURCES below. To update prices,
 * edit this file only — the UI and tests read from here; update the
 * README price table to match.
 *
 * Notes:
 * - Anthropic cache-write pricing (1.25x for 5-minute TTL, 2x for
 *   1-hour TTL) is not modelled; only cached-input reads are.
 * - Google Gemini cache storage (per hour) is excluded.
 * - Google output prices include thinking tokens.
 * - Gemini 3.8 Flash prices double on 2027-01-01 (to 1.50 / 0.15 /
 *   7.50); the current prices below are what the calculator uses.
 */
const PRICING = {
  verifiedDate: "2026-12-18",
  currency: "USD",
  unit: "per 1M tokens",
  sources: [
    {
      provider: "Anthropic",
      url: "https://platform.claude.com/docs/en/about-claude/pricing",
    },
    {
      provider: "OpenAI",
      url: "https://developers.openai.com/api/docs/pricing",
    },
    {
      provider: "Google",
      url: "https://aistudio.google.com/docs/pricing",
    },
  ],
  models: [
    // Anthropic — input / cached input / output
    { id: "claude-fable-5-2", provider: "Anthropic", model: "Claude Fable 5.2", input: 8, cachedInput: 0.2, output: 40 },
    { id: "claude-opus-5-5", provider: "Anthropic", model: "Claude Opus 5.5", input: 4, cachedInput: 0.2, output: 20 },
    { id: "claude-sonnet-5-5", provider: "Anthropic", model: "Claude Sonnet 5.5", input: 2, cachedInput: 0.1, output: 10 },
    {
      id: "claude-haiku-5-5",
      provider: "Anthropic",
      model: "Claude Haiku 5.5",
      input: 0.1,
      cachedInput: 0.01,
      output: 0.5,
      tier: {
        thresholdInputTokens: 100000,
        label: "Prompt over 100k tokens: higher Haiku rates apply",
        input: 0.5,
        cachedInput: 0.05,
        output: 2.5,
      },
    },
    // OpenAI — short-context rates; long-context rates apply when a
    // request's input exceeds 272k tokens.
    {
      id: "gpt-6-3-astra", provider: "OpenAI", model: "GPT-6.3 Astra", input: 8, cachedInput: 0.4, output: 40,
      tier: { thresholdInputTokens: 272000, label: "Long context (over 272k input tokens): long-context rates apply", input: 16, cachedInput: 0.8, output: 60 },
    },
    {
      id: "gpt-6-2-sol", provider: "OpenAI", model: "GPT-6.2 Sol", input: 2, cachedInput: 0.1, output: 10,
      tier: { thresholdInputTokens: 272000, label: "Long context (over 272k input tokens): long-context rates apply", input: 4, cachedInput: 0.2, output: 15 },
    },
    {
      id: "gpt-6-1-terra", provider: "OpenAI", model: "GPT-6.1 Terra", input: 1, cachedInput: 0.05, output: 5,
      tier: { thresholdInputTokens: 272000, label: "Long context (over 272k input tokens): long-context rates apply", input: 2, cachedInput: 0.1, output: 7.5 },
    },
    {
      id: "gpt-6-luna", provider: "OpenAI", model: "GPT-6 Luna", input: 0.1, cachedInput: 0.01, output: 0.5,
      tier: { thresholdInputTokens: 272000, label: "Long context (over 272k input tokens): long-context rates apply", input: 0.2, cachedInput: 0.02, output: 0.75 },
    },
    // Google — Paid Standard; output includes thinking tokens.
    { id: "gemini-4-carbon", provider: "Google", model: "Gemini 4 Carbon", input: 4, cachedInput: 0.2, output: 20 },
    { id: "gemini-4-neon", provider: "Google", model: "Gemini 4 Neon", input: 3, cachedInput: 0.15, output: 15 },
    { id: "gemini-4-hydrogen", provider: "Google", model: "Gemini 4 Hydrogen", input: 1.5, cachedInput: 0.075, output: 7.5 },
    { id: "gemini-3-8-flash", provider: "Google", model: "Gemini 3.8 Flash", input: 0.75, cachedInput: 0.075, output: 3.75 },
    { id: "gemini-3-5-flash-lite", provider: "Google", model: "Gemini 3.5 Flash-Lite", input: 0.3, cachedInput: 0.03, output: 2.5 },
  ],
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = PRICING;
}
if (typeof window !== "undefined") {
  window.PRICING = PRICING;
}
