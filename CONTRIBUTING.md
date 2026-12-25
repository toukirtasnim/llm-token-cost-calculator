# Contributing

Thanks for helping keep the prices honest.

## Updating prices

All prices live in one file: [`pricing.js`](pricing.js). Edit that file,
update `verifiedDate`, then update the README price table and worked
example, the verified date in `index.html`, and the test spot-checks to
match. Cite the official provider page you
checked in your pull request. Prices must come from the provider's own
pricing page — not a blog, aggregator, or another calculator.

## Running the tests

No dependencies and no install step. You need Node.js 18 or newer:

```bash
node --test
```

All tests must pass. If you change a price, update the spot-check test
in `tests/calculator.test.js` to match the new verified figure.

## Adding a model

Add one entry to `models` in `pricing.js` (input, cachedInput, output
in USD per 1M tokens; add a `tier` object if the provider charges
different rates past an input-token threshold), then run the tests.
The UI picks it up automatically.

## Reporting a wrong price

Open a bug report with the model, the price shown, the correct price,
and a link to the official page showing it.
