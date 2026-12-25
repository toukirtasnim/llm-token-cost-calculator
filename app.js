"use strict";
/*
 * app.js — pure calculation functions (exported for Node tests) plus
 * browser wiring, guarded so requiring this file in Node is safe.
 */
const PRICING_DATA =
  typeof module !== "undefined" && module.exports
    ? require("./pricing.js")
    : window.PRICING;

const DEFAULTS = {
  inputTokens: 2000,
  outputTokens: 500,
  requestsPerDay: 1000,
  cachedPercent: 0,
  discountPercent: 0,
};

const LIMITS = {
  inputTokens: { min: 0, max: 10000000, label: "Input tokens per request" },
  outputTokens: { min: 0, max: 10000000, label: "Output tokens per request" },
  requestsPerDay: { min: 0, max: 100000000, label: "Requests per day" },
  cachedPercent: { min: 0, max: 100, label: "Cached input %" },
  discountPercent: { min: 0, max: 100, label: "Custom discount %" },
};

/** Clamp one raw value; returns { value, warning|null }. Never NaN. */
function clampField(key, raw) {
  const { min, max, label } = LIMITS[key];
  const trimmed = typeof raw === "string" ? raw.trim() : raw;
  const n = typeof trimmed === "number" ? trimmed : Number(trimmed);
  if (trimmed === "" || raw === null || raw === undefined || !Number.isFinite(n)) {
    return { value: DEFAULTS[key], warning: `${label}: not a number, using ${DEFAULTS[key]}.` };
  }
  if (n < min) return { value: min, warning: `${label}: clamped to minimum ${min}.` };
  if (n > max) return { value: max, warning: `${label}: clamped to maximum ${max.toLocaleString("en-US")}.` };
  return { value: n, warning: null };
}

/** Validate a full input object. Returns { values, warnings }. */
function validateInputs(raw) {
  const values = {};
  const warnings = [];
  for (const key of Object.keys(DEFAULTS)) {
    const r = clampField(key, raw ? raw[key] : undefined);
    values[key] = r.value;
    if (r.warning) warnings.push(r.warning);
  }
  return { values, warnings };
}

/**
 * Effective rates for a model at a given input size.
 * Tier rates apply only when inputTokens strictly exceeds the
 * threshold (100k for Claude Haiku 5.5, 272k for OpenAI models).
 */
function effectiveRates(model, inputTokens) {
  if (model.tier && inputTokens > model.tier.thresholdInputTokens) {
    return {
      input: model.tier.input,
      cachedInput: model.tier.cachedInput,
      output: model.tier.output,
      tierActive: true,
      tierLabel: model.tier.label,
    };
  }
  return {
    input: model.input,
    cachedInput: model.cachedInput,
    output: model.output,
    tierActive: false,
    tierLabel: null,
  };
}

/** Cost breakdown for one model. Month = 30 days. */
function calculateModel(model, v) {
  const rates = effectiveRates(model, v.inputTokens);
  const cachedTokens = (v.inputTokens * v.cachedPercent) / 100;
  const freshTokens = v.inputTokens - cachedTokens;
  const grossPerRequest =
    (freshTokens * rates.input +
      cachedTokens * rates.cachedInput +
      v.outputTokens * rates.output) /
    1000000;
  const perRequest = grossPerRequest * (1 - v.discountPercent / 100);
  const perDay = perRequest * v.requestsPerDay;
  const perMonth = perDay * 30;
  return {
    id: model.id,
    provider: model.provider,
    model: model.model,
    rates,
    tierActive: rates.tierActive,
    tierLabel: rates.tierLabel,
    perRequest,
    perDay,
    perMonth,
  };
}

/**
 * Full comparison: every model, cheapest monthly first, with savings
 * versus the most expensive model. Returns { values, warnings, rows }.
 */
function calculateAll(rawInputs, pricing) {
  const data = pricing || PRICING_DATA;
  const { values, warnings } = validateInputs(rawInputs);
  const rows = data.models.map((m) => calculateModel(m, values));
  rows.sort((a, b) => a.perMonth - b.perMonth || a.perRequest - b.perRequest);
  const maxMonthly = rows.length ? rows[rows.length - 1].perMonth : 0;
  for (const row of rows) {
    row.savingsVsMostExpensive = maxMonthly - row.perMonth;
    row.savingsPercent =
      maxMonthly > 0 ? (row.savingsVsMostExpensive / maxMonthly) * 100 : 0;
    row.isCheapest = rows.length > 0 && row.perMonth === rows[0].perMonth;
  }
  return { values, warnings, rows };
}

/** "$0.0021" style: small amounts keep enough decimals to be readable. */
function formatMoney(n) {
  if (!Number.isFinite(n)) return "$0.00";
  if (n === 0) return "$0.00";
  const abs = Math.abs(n);
  if (abs < 0.01) {
    // 6 decimals, trimmed, but always at least 4 decimal places.
    let s = n.toFixed(6);
    s = s.replace(/0+$/, "");
    const decimals = (s.split(".")[1] || "").length;
    if (decimals < 4) s = n.toFixed(4);
    return "$" + s;
  }
  if (abs < 1) return "$" + n.toFixed(4);
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Per-day amounts: 4 decimals under $10 so rows multiply to monthly. */
function formatDay(n) {
  if (!Number.isFinite(n) || n === 0) return "$0.00";
  if (Math.abs(n) < 0.00005) return formatMoney(n);
  if (Math.abs(n) < 10) return "$" + n.toFixed(4);
  return formatMonthly(n);
}

/** Rough English token estimate: about 4 characters per token. */
function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(String(text).length / 4);
}

/** Staleness warning text, or null while prices are fresh. */
function stalenessWarning(today, verifiedDate) {
  const day = 24 * 60 * 60 * 1000;
  const verified = new Date(verifiedDate + "T00:00:00Z");
  const geminiStep = new Date("2027-01-01T00:00:00Z");
  if (today >= geminiStep && verified < geminiStep) {
    return `Prices last verified ${verifiedDate} — Gemini 3.8 Flash prices doubled on 2027-01-01, so confirm on the official pricing pages before budgeting.`;
  }
  if (today - verified > 60 * day) {
    return `Prices last verified ${verifiedDate} — confirm on the official pricing pages before budgeting.`;
  }
  return null;
}

/** Headline sentence, tie-aware and safe at $0. */
function buildHeadline(rows) {
  if (!rows.length) return "";
  const priciest = rows[rows.length - 1];
  if (priciest.perMonth === 0) return "All models: $0.00/month at this workload.";
  const cheapest = rows.filter((r) => r.isCheapest);
  const names = cheapest.map((r) => `${r.provider} ${r.model}`).join(" and ");
  const verb = cheapest.length > 1 ? "tie" : "is cheapest";
  const priciestNames = rows.filter((r) => r.perMonth === priciest.perMonth)
    .map((r) => `${r.provider} ${r.model}`).join(" and ");
  return `${names} ${verb} at ${formatMonthly(cheapest[0].perMonth)}/month — ` +
    `${formatMonthly(cheapest[0].savingsVsMostExpensive)} less than ${priciestNames} ` +
    `(${formatMonthly(priciest.perMonth)}/month).`;
}

/** Monthly amounts: 2 decimals with thousands separators. */
function formatMonthly(n) {
  if (!Number.isFinite(n)) return "$0.00";
  if (n !== 0 && Math.abs(n) < 0.01) return formatMoney(n);
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const PARAM_KEYS = {
  inputTokens: "in",
  outputTokens: "out",
  requestsPerDay: "req",
  cachedPercent: "cached",
  discountPercent: "discount",
};

/** Encode validated state as a query string (no leading "?"). */
function encodeState(values) {
  const { values: v } = validateInputs(values);
  const params = new URLSearchParams();
  for (const [key, param] of Object.entries(PARAM_KEYS)) {
    params.set(param, String(v[key]));
  }
  return params.toString();
}

/** Decode a query string ("?in=..." or "in=...") into validated values. */
function decodeState(search) {
  const params = new URLSearchParams(
    typeof search === "string" ? search.replace(/^\?/, "") : ""
  );
  const raw = {};
  for (const [key, param] of Object.entries(PARAM_KEYS)) {
    raw[key] = params.has(param) ? params.get(param) : DEFAULTS[key];
  }
  return validateInputs(raw);
}

/** Plain-text summary suitable for pasting into a doc or chat. */
function buildSummary(result) {
  const v = result.values;
  const lines = [
    `LLM token cost estimate (${v.inputTokens} input + ${v.outputTokens} output tokens/request, ` +
      `${v.requestsPerDay} requests/day, ${v.cachedPercent}% cached input, ${v.discountPercent}% discount)`,
    `Prices verified ${PRICING_DATA.verifiedDate}; month = 30 days.`,
  ];
  for (const row of result.rows) {
    lines.push(
      `${row.provider} ${row.model}: ${formatMoney(row.perRequest)}/request, ` +
        `${formatDay(row.perDay)}/day, ${formatMonthly(row.perMonth)}/month` +
        (row.isCheapest ? " (cheapest)" : "")
    );
  }
  return lines.join("\n");
}

const api = {
  DEFAULTS,
  LIMITS,
  clampField,
  validateInputs,
  effectiveRates,
  calculateModel,
  calculateAll,
  formatMoney,
  formatDay,
  formatMonthly,
  estimateTokens,
  stalenessWarning,
  buildHeadline,
  encodeState,
  decodeState,
  buildSummary,
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = api;
}

/* ---------------- Browser wiring (skipped under Node) ---------------- */
if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const fields = ["inputTokens", "outputTokens", "requestsPerDay", "cachedPercent", "discountPercent"];

  function readForm() {
    const raw = {};
    for (const f of fields) raw[f] = $(f).value;
    return raw;
  }

  function render() {
    const result = calculateAll(readForm());
    const warn = $("warnings");
    warn.textContent = result.warnings.join(" ");
    warn.hidden = result.warnings.length === 0;

    const tbody = $("results-body");
    tbody.textContent = "";
    for (const row of result.rows) {
      const tr = document.createElement("tr");
      if (row.isCheapest) tr.className = "cheapest";
      const cells = [
        row.provider,
        row.model + (row.isCheapest ? " ★ cheapest" : ""),
        formatMoney(row.perRequest),
        formatDay(row.perDay),
        formatMonthly(row.perMonth),
        row.savingsVsMostExpensive > 0
          ? `${formatMonthly(row.savingsVsMostExpensive)} (${row.savingsPercent.toFixed(1)}%)`
          : "—",
      ];
      cells.forEach((text, i) => {
        const td = document.createElement("td");
        td.textContent = text;
        if (i >= 2) td.className = "num";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }

    const tierNotes = [...new Set(result.rows.filter((r) => r.tierActive).map((r) => r.tierLabel))];
    const tierEl = $("tier-notes");
    tierEl.textContent = tierNotes.join(" ");
    tierEl.hidden = tierNotes.length === 0;

    $("headline").textContent = buildHeadline(result.rows);

    // Keep the URL shareable without reloading.
    const qs = encodeState(result.values);
    try {
      history.replaceState(null, "", `${location.pathname}?${qs}`);
    } catch {
      // file:// in some browsers: URL state unavailable, tool still works.
    }
    return result;
  }

  function flash(id, message) {
    const el = $(id);
    const original = el.textContent;
    el.textContent = message;
    setTimeout(() => { el.textContent = original; }, 2000);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const decoded = decodeState(location.search);
    for (const f of fields) $(f).value = decoded.values[f];
    for (const f of fields) $(f).addEventListener("input", render);

    const stale = stalenessWarning(new Date(), PRICING_DATA.verifiedDate);
    const staleEl = $("staleness");
    staleEl.textContent = stale || "";
    staleEl.hidden = !stale;

    const sample = $("sample-text");
    const estimateEl = $("estimate");
    sample.addEventListener("input", () => {
      const n = estimateTokens(sample.value);
      estimateEl.textContent = sample.value
        ? `Rough estimate: ~${n.toLocaleString("en-US")} tokens (about 4 characters per token, English). Not an exact tokenizer count.`
        : "";
    });
    $("use-estimate").addEventListener("click", () => {
      if (!sample.value.trim()) {
        estimateEl.textContent = "Paste some sample text first — nothing to estimate yet.";
        return;
      }
      $("inputTokens").value = estimateTokens(sample.value);
      render();
    });

    $("copy-link").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        flash("copy-link", "Link copied ✓");
      } catch {
        flash("copy-link", "Copy failed — copy the address bar URL");
      }
    });
    $("copy-summary").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(buildSummary(calculateAll(readForm())));
        flash("copy-summary", "Summary copied ✓");
      } catch {
        flash("copy-summary", "Copy failed");
      }
    });
    render();
    if (decoded.warnings.length) {
      const warn = $("warnings");
      warn.textContent = decoded.warnings.join(" ");
      warn.hidden = false;
    }
  });
}
