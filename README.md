# LLM Token Cost Calculator

Compare Claude, GPT and Gemini API costs in seconds — per request, per day, and per month.
Enter your tokens and request volume; the cheapest model is highlighted, with savings versus the most expensive.
Free, zero-install, no sign-up, and nothing leaves your browser.

![LLM Token Cost Calculator — cheapest $13.50/month vs most expensive $1,080.00/month for the same workload](assets/hero.svg)

## Use it

- **In your browser:** [toukirtasnim.github.io/llm-token-cost-calculator](https://toukirtasnim.github.io/llm-token-cost-calculator/) — no install, works on mobile.
- **Locally, right now:** clone or download this repo and open `index.html` in any browser. It works from `file://` — there is no build step, no server, and no network call.

```bash
git clone https://github.com/toukirtasnim/llm-token-cost-calculator.git
cd llm-token-cost-calculator
# open index.html in your browser, or run the tests (Node 18+):
node --test
```

## Worked example

Default workload: **2,000 input tokens + 500 output tokens per request, 1,000 requests/day, 0% cached input, 0% discount** (month = 30 days). These are the exact figures the calculator produces:

| Provider | Model | Per request | Per day | Per month | Savings vs most expensive |
|---|---|---:|---:|---:|---:|
| Anthropic | Claude Haiku 5.5 | $0.00045 | $0.4500 | $13.50 | $1,066.50 (98.8%) |
| OpenAI | GPT-6 Luna | $0.00045 | $0.4500 | $13.50 | $1,066.50 (98.8%) |
| Google | Gemini 3.5 Flash-Lite | $0.00185 | $1.8500 | $55.50 | $1,024.50 (94.9%) |
| Google | Gemini 3.8 Flash | $0.003375 | $3.3750 | $101.25 | $978.75 (90.6%) |
| OpenAI | GPT-6.1 Terra | $0.0045 | $4.5000 | $135.00 | $945.00 (87.5%) |
| Google | Gemini 4 Hydrogen | $0.00675 | $6.7500 | $202.50 | $877.50 (81.3%) |
| Anthropic | Claude Sonnet 5.5 | $0.0090 | $9.0000 | $270.00 | $810.00 (75.0%) |
| OpenAI | GPT-6.2 Sol | $0.0090 | $9.0000 | $270.00 | $810.00 (75.0%) |
| Google | Gemini 4 Neon | $0.0135 | $13.50 | $405.00 | $675.00 (62.5%) |
| Anthropic | Claude Opus 5.5 | $0.0180 | $18.00 | $540.00 | $540.00 (50.0%) |
| Google | Gemini 4 Carbon | $0.0180 | $18.00 | $540.00 | $540.00 (50.0%) |
| Anthropic | Claude Fable 5.2 | $0.0360 | $36.00 | $1,080.00 | — |
| OpenAI | GPT-6.3 Astra | $0.0360 | $36.00 | $1,080.00 | — |

Same workload, 80× price spread. That gap is the whole point of checking before you build.

## Features

- **Rough token estimator** — paste sample text to estimate input tokens (about 4 characters per token, English). A starting point, not an exact tokenizer count.
- **Staleness guard** — if the verified prices age past 60 days (or pass the known 2027-01-01 Gemini price change), the tool warns you to confirm before budgeting.
- **13 models** across Anthropic, OpenAI and Google, sorted cheapest monthly first, cheapest highlighted.
- **Cached-input %** — model prompt caching: that share of input is billed at the cached rate.
- **Custom discount %** — apply your own negotiated rate (default 0%).
- **Tier-aware pricing** — Claude Haiku 5.5 higher rates above 100k input tokens; OpenAI long-context rates above 272k input tokens. A note appears when a tier is active.
- **Shareable links** — every input lives in the URL; copy the link and whoever opens it sees your exact scenario.
- **Copy summary** — one click puts a plain-text table on your clipboard for a doc, ticket or chat.
- **Safe inputs** — negative, empty or absurd values are clamped with an on-screen message; the table never shows `NaN`.
- **Private by design** — no trackers, no CDN, no fonts, no analytics. View source: three small files.

## Prices used

USD per 1M tokens, verified **2026-12-18** against the official provider pages:

- Anthropic — <https://platform.claude.com/docs/en/about-claude/pricing>
- OpenAI — <https://developers.openai.com/api/docs/pricing>
- Google — <https://aistudio.google.com/docs/pricing>

| Provider | Model | Input | Cached input | Output |
|---|---|---:|---:|---:|
| Anthropic | Claude Fable 5.2 | 8.00 | 0.20 | 40.00 |
| Anthropic | Claude Opus 5.5 | 4.00 | 0.20 | 20.00 |
| Anthropic | Claude Sonnet 5.5 | 2.00 | 0.10 | 10.00 |
| Anthropic | Claude Haiku 5.5 (prompt ≤100k) | 0.10 | 0.01 | 0.50 |
| Anthropic | Claude Haiku 5.5 (prompt >100k) | 0.50 | 0.05 | 2.50 |
| OpenAI | GPT-6.3 Astra (short / long context) | 8.00 / 16.00 | 0.40 / 0.80 | 40.00 / 60.00 |
| OpenAI | GPT-6.2 Sol (short / long context) | 2.00 / 4.00 | 0.10 / 0.20 | 10.00 / 15.00 |
| OpenAI | GPT-6.1 Terra (short / long context) | 1.00 / 2.00 | 0.05 / 0.10 | 5.00 / 7.50 |
| OpenAI | GPT-6 Luna (short / long context) | 0.10 / 0.20 | 0.01 / 0.02 | 0.50 / 0.75 |
| Google | Gemini 4 Carbon | 4.00 | 0.20 | 20.00 |
| Google | Gemini 4 Neon | 3.00 | 0.15 | 15.00 |
| Google | Gemini 4 Hydrogen | 1.50 | 0.075 | 7.50 |
| Google | Gemini 3.8 Flash | 0.75 | 0.075 | 3.75 |
| Google | Gemini 3.5 Flash-Lite | 0.30 | 0.03 | 2.50 |

Notes: OpenAI long-context rates apply when a request's input exceeds 272k tokens. Google prices are Paid Standard and output includes thinking tokens. Gemini 3.8 Flash prices double on 2027-01-01 (to 1.50 / 0.15 / 7.50); this calculator uses the current prices.

## How the math works

```text
per request = (fresh input × input rate
             + cached input × cached rate
             + output × output rate) / 1,000,000
             × (1 − discount %)
per day     = per request × requests/day
per month   = per day × 30
```

"Fresh input" is the input tokens not served from cache. Tier rates replace the base rates for the whole request once input tokens pass the tier threshold.

## FAQ

**Prices change. Can I trust these?**
Every price was checked against the provider's official page on the verified date shown above and in the tool's footer. Providers change prices without notice, so confirm on the official page before committing a budget. Found a change? Open an issue with the official link — see [CONTRIBUTING.md](CONTRIBUTING.md).

**What about batch discounts?**
Anthropic's Batch API is 50% off input and output. This calculator does not assume any provider batch programme — use the **Custom discount %** field (set it to 50) to model batch or any negotiated rate yourself.

**Are cache-write fees included?**
No. Anthropic charges cache writes at 1.25× (5-minute TTL) or 2× (1-hour TTL) the input rate.
Google charges Gemini cache storage per hour.

Both depend on how long your cache lives, so they are excluded; only cached-input reads are priced.
If you write cache rarely and read it often, the estimate is close.
If you rewrite constantly, add headroom.

**What about thinking / reasoning tokens?**
Google's output prices above already include thinking tokens. For any provider, count reasoning tokens in your **Output tokens / request** figure — they are billed as output.

**What does this tool NOT do?**
The paste-text estimator is rough (about 4 characters per token) — for exact counts, use your provider's tokenizer.

It does not model images/audio/video pricing, fine-tuning, embeddings, or per-tool-call fees.
It does not predict quality either.

Cheapest is not automatically best — it is the starting point for the conversation.

**Why is a month 30 days?**
A fixed, stated convention so monthly figures are comparable across scenarios. Multiply by 12 for a rough annual figure.

## Troubleshooting

- **The table is empty / nothing updates:** make sure JavaScript is enabled, and that `pricing.js` and `app.js` sit next to `index.html` (they load as plain script tags — no server needed).
- **A value got changed back:** out-of-range inputs are clamped and a message above the table explains what happened. Percentages are capped at 100.
- **Copy buttons do nothing:** some browsers block clipboard access on `file://`, and the address bar may not carry your scenario there either. Use the GitHub Pages version for shareable links.
- **Tests fail after a price edit:** update the spot-check expectations in `tests/calculator.test.js` to the new verified prices.

## Updating prices

Edit [`pricing.js`](pricing.js) — it is the single source of truth for the UI and the tests — then update the copies that cannot read it: the price table and worked example above, the verified date in `index.html`, and the spot-check expectations in the tests. Update `verifiedDate`, run `node --test`, and cite the official page in your pull request.

## More tools like this

- [claude-skill-budget-fit](https://github.com/toukirtasnim/claude-skill-budget-fit) — check whether a Claude skill fits your context budget.
- [claude-prompt-too-long](https://github.com/toukirtasnim/claude-prompt-too-long) — diagnose "prompt is too long" errors before they cost you a run.
- [ai-agent-register-template](https://github.com/toukirtasnim/ai-agent-register-template) — register and govern the AI agents in your organisation.
- [meeting-actions](https://github.com/toukirtasnim/meeting-actions) — turn meeting notes into owned, dated action items.

## License

[MIT](LICENSE) © Toukir Tasnim Chowdhury
