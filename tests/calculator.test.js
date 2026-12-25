"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const PRICING = require("../pricing.js");
const app = require("../app.js");

const byId = (id) => PRICING.models.find((m) => m.id === id);
const near = (actual, expected, eps = 1e-12) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} !~= ${expected}`);

test("exact math: default workload on Claude Sonnet 5.5", () => {
  // 2000 in @ $2/1M + 500 out @ $10/1M = 0.004 + 0.005 = $0.009/request
  const row = app.calculateModel(byId("claude-sonnet-5-5"), app.DEFAULTS);
  near(row.perRequest, 0.009);
  near(row.perDay, 9);
  near(row.perMonth, 270);
});

test("exact math: cheapest default is Claude Haiku 5.5 / GPT-6 Luna tie at $0.00045", () => {
  const { rows } = app.calculateAll(app.DEFAULTS);
  near(rows[0].perRequest, 0.00045);
  near(rows[0].perDay, 0.45);
  near(rows[0].perMonth, 13.5);
  assert.equal(rows[0].isCheapest, true);
});

test("cached %: 50% cached input uses cached rate for half the input", () => {
  // Sonnet: 1000 fresh @2 + 1000 cached @0.10 + 500 out @10, per 1M
  const v = { ...app.DEFAULTS, cachedPercent: 50 };
  const row = app.calculateModel(byId("claude-sonnet-5-5"), v);
  near(row.perRequest, (1000 * 2 + 1000 * 0.1 + 500 * 10) / 1e6);
  near(row.perRequest, 0.0071);
});

test("cached 100% prices all input at cached rate", () => {
  const v = { ...app.DEFAULTS, cachedPercent: 100 };
  const row = app.calculateModel(byId("claude-sonnet-5-5"), v);
  near(row.perRequest, (2000 * 0.1 + 500 * 10) / 1e6);
});

test("custom discount scales every figure", () => {
  const v = { ...app.DEFAULTS, discountPercent: 20 };
  const row = app.calculateModel(byId("claude-sonnet-5-5"), v);
  near(row.perRequest, 0.009 * 0.8);
  near(row.perMonth, 270 * 0.8);
});

test("100% discount is free; 0 requests is free", () => {
  near(app.calculateModel(byId("gpt-6-3-astra"), { ...app.DEFAULTS, discountPercent: 100 }).perMonth, 0);
  near(app.calculateModel(byId("gpt-6-3-astra"), { ...app.DEFAULTS, requestsPerDay: 0 }).perMonth, 0);
});

test("Haiku tier boundary: 100000 uses low rates, 100001 uses high rates", () => {
  const haiku = byId("claude-haiku-5-5");
  const at = app.effectiveRates(haiku, 100000);
  assert.equal(at.tierActive, false);
  assert.equal(at.input, 0.1);
  const over = app.effectiveRates(haiku, 100001);
  assert.equal(over.tierActive, true);
  assert.equal(over.input, 0.5);
  assert.equal(over.cachedInput, 0.05);
  assert.equal(over.output, 2.5);
});

test("OpenAI tier boundary: 272000 short, 272001 long-context", () => {
  for (const id of ["gpt-6-3-astra", "gpt-6-2-sol", "gpt-6-1-terra", "gpt-6-luna"]) {
    const m = byId(id);
    assert.equal(app.effectiveRates(m, 272000).tierActive, false, id);
    const over = app.effectiveRates(m, 272001);
    assert.equal(over.tierActive, true, id);
    assert.equal(over.input, m.tier.input, id);
    assert.equal(over.output, m.tier.output, id);
  }
});

test("tier note surfaces in calculateAll when active", () => {
  const { rows } = app.calculateAll({ ...app.DEFAULTS, inputTokens: 300000 });
  const astra = rows.find((r) => r.id === "gpt-6-3-astra");
  assert.equal(astra.tierActive, true);
  assert.match(astra.tierLabel, /272k/);
  const haiku = rows.find((r) => r.id === "claude-haiku-5-5");
  assert.equal(haiku.tierActive, true);
  assert.match(haiku.tierLabel, /100k/);
  const sonnet = rows.find((r) => r.id === "claude-sonnet-5-5");
  assert.equal(sonnet.tierActive, false);
});

test("sorting: cheapest monthly first, savings vs most expensive", () => {
  const { rows } = app.calculateAll(app.DEFAULTS);
  for (let i = 1; i < rows.length; i++) {
    assert.ok(rows[i].perMonth >= rows[i - 1].perMonth);
  }
  const max = rows[rows.length - 1].perMonth;
  near(rows[0].savingsVsMostExpensive, max - rows[0].perMonth);
  assert.equal(rows[rows.length - 1].savingsVsMostExpensive, 0);
  assert.ok(rows[0].savingsPercent > 90);
});

test("formatting: small amounts keep decimals, monthly uses 2", () => {
  assert.equal(app.formatMoney(0), "$0.00");
  assert.equal(app.formatMoney(0.00045), "$0.00045");
  assert.equal(app.formatMoney(0.0021), "$0.0021");
  assert.equal(app.formatMoney(0.009), "$0.0090");
  assert.equal(app.formatMoney(0.45), "$0.4500");
  assert.equal(app.formatMoney(9), "$9.00");
  assert.equal(app.formatMoney(1234.5), "$1,234.50");
  assert.equal(app.formatMonthly(13.5), "$13.50");
  assert.equal(app.formatMonthly(1080), "$1,080.00");
  assert.equal(app.formatMoney(NaN), "$0.00");
  assert.equal(app.formatMonthly(Infinity), "$0.00");
});

test("validation: negative, NaN, empty and huge values clamp with warnings, never NaN", () => {
  const { values, warnings } = app.validateInputs({
    inputTokens: -5,
    outputTokens: "abc",
    requestsPerDay: 1e12,
    cachedPercent: 150,
    discountPercent: "",
  });
  assert.equal(values.inputTokens, 0);
  assert.equal(values.outputTokens, app.DEFAULTS.outputTokens);
  assert.equal(values.requestsPerDay, app.LIMITS.requestsPerDay.max);
  assert.equal(values.cachedPercent, 100);
  assert.equal(values.discountPercent, app.DEFAULTS.discountPercent);
  assert.equal(warnings.length, 5);
  const { rows } = app.calculateAll({
    inputTokens: NaN, outputTokens: -1, requestsPerDay: "x",
    cachedPercent: 999, discountPercent: -20,
  });
  for (const r of rows) {
    assert.ok(Number.isFinite(r.perRequest));
    assert.ok(Number.isFinite(r.perMonth));
  }
});

test("pricing integrity: 13 models, positive prices, cached < input, sources present", () => {
  assert.equal(PRICING.models.length, 13);
  assert.equal(PRICING.verifiedDate, "2026-12-18");
  assert.equal(PRICING.sources.length, 3);
  for (const s of PRICING.sources) assert.match(s.url, /^https:\/\//);
  const ids = new Set();
  for (const m of PRICING.models) {
    assert.ok(!ids.has(m.id), `duplicate ${m.id}`);
    ids.add(m.id);
    for (const k of ["input", "cachedInput", "output"]) {
      assert.ok(Number.isFinite(m[k]) && m[k] > 0, `${m.id}.${k}`);
    }
    assert.ok(m.cachedInput < m.input, m.id);
    if (m.tier) {
      assert.ok(m.tier.cachedInput < m.tier.input, m.id);
      assert.ok(m.tier.input > m.input, m.id);
    }
  }
  const providers = [...new Set(PRICING.models.map((m) => m.provider))].sort();
  assert.deepEqual(providers, ["Anthropic", "Google", "OpenAI"]);
});

test("verified prices spot-check (2026-12-18 official pages)", () => {
  assert.deepEqual(
    [byId("claude-fable-5-2").input, byId("claude-fable-5-2").cachedInput, byId("claude-fable-5-2").output],
    [8, 0.2, 40]
  );
  assert.deepEqual(
    [byId("gpt-6-3-astra").tier.input, byId("gpt-6-3-astra").tier.cachedInput, byId("gpt-6-3-astra").tier.output],
    [16, 0.8, 60]
  );
  assert.deepEqual(
    [byId("gemini-3-8-flash").input, byId("gemini-3-8-flash").cachedInput, byId("gemini-3-8-flash").output],
    [0.75, 0.075, 3.75]
  );
  assert.deepEqual(
    [byId("gemini-3-5-flash-lite").input, byId("gemini-3-5-flash-lite").cachedInput, byId("gemini-3-5-flash-lite").output],
    [0.3, 0.03, 2.5]
  );
});

test("URL state round-trip", () => {
  const state = { inputTokens: 5000, outputTokens: 800, requestsPerDay: 250, cachedPercent: 40, discountPercent: 10 };
  const qs = app.encodeState(state);
  assert.deepEqual(app.decodeState(qs).values, state);
  assert.deepEqual(app.decodeState("?" + qs).values, state);
  assert.deepEqual(app.decodeState("").values, app.DEFAULTS);
  assert.deepEqual(app.decodeState("").warnings, []);
  // Garbage in the URL falls back safely, with warnings to show.
  const decoded = app.decodeState("?in=-9&cached=500&req=abc");
  assert.equal(decoded.values.inputTokens, 0);
  assert.equal(decoded.values.cachedPercent, 100);
  assert.equal(decoded.values.requestsPerDay, app.DEFAULTS.requestsPerDay);
  assert.equal(decoded.warnings.length, 3);
});

test("summary contains cheapest, verified date and all models", () => {
  const summary = app.buildSummary(app.calculateAll(app.DEFAULTS));
  assert.match(summary, /2026-12-18/);
  assert.match(summary, /\(cheapest\)/);
  for (const m of PRICING.models) assert.ok(summary.includes(m.model), m.model);
});

test("tied cheapest: both highlighted, headline names the tie", () => {
  const { rows } = app.calculateAll(app.DEFAULTS);
  const cheapest = rows.filter((r) => r.isCheapest);
  assert.deepEqual(cheapest.map((r) => r.model), ["Claude Haiku 5.5", "GPT-6 Luna"]);
  assert.match(app.buildHeadline(rows), /Claude Haiku 5\.5 and OpenAI GPT-6 Luna tie at \$13\.50\/month/);
});

test("all-zero workload headline", () => {
  const { rows } = app.calculateAll({ ...app.DEFAULTS, discountPercent: 100 });
  assert.equal(app.buildHeadline(rows), "All models: $0.00/month at this workload.");
});

test("whitespace input is not-a-number, not zero", () => {
  const r = app.clampField("inputTokens", "   ");
  assert.equal(r.value, app.DEFAULTS.inputTokens);
  assert.match(r.warning, /not a number/);
});

test("per-day formatting keeps 4 decimals under $10", () => {
  assert.equal(app.formatDay(3.375), "$3.3750");
  assert.equal(app.formatDay(0.45), "$0.4500");
  assert.equal(app.formatDay(13.5), "$13.50");
  assert.equal(app.formatDay(0), "$0.00");
});

test("token estimator: rough 4 chars per token, rounds up", () => {
  assert.equal(app.estimateTokens(""), 0);
  assert.equal(app.estimateTokens("abcd"), 1);
  assert.equal(app.estimateTokens("abcde"), 2);
  assert.equal(app.estimateTokens("x".repeat(8000)), 2000);
});

test("staleness guard: fresh, aged, and Gemini step dates", () => {
  assert.equal(app.stalenessWarning(new Date("2026-12-18T00:00:00Z"), "2026-12-18"), null);
  assert.equal(app.stalenessWarning(new Date("2026-11-30T00:00:00Z"), "2026-10-01"), null);
  assert.match(app.stalenessWarning(new Date("2026-12-01T00:00:00Z"), "2026-10-01"), /last verified 2026-10-01/);
  assert.match(app.stalenessWarning(new Date("2027-01-01T00:00:00Z"), "2026-12-18"), /Gemini 3\.8 Flash prices doubled/);
  assert.equal(app.stalenessWarning(new Date("2027-02-02T00:00:00Z"), "2027-02-01"), null);
});
