# Eval-driven demo

Dutch (Flemish) support assistant for a fictional webshop, evaluated with Promptfoo. User-facing text is Dutch, code identifiers are English.

## Commands

- Install: `npm ci`
- All tests: `npm test` (stub model and stub judge, good and bad answers, plus the demo page data; offline, no key)
- One test case: `npm run eval:stub -- --filter-pattern "Retourtermijn"`
- Run with stubs: `npm run eval:stub` (bad answers: `npm run eval:stub:slecht`), validate config: `npm run validate`
- Run for real: `npm run eval` (costs money, needs `OPENROUTER_API_KEY`, writes `output/`)
- Rebuild the demo page data: `npm run visual:data` (needs `output/huidig.json` and `output/regressie.json`, see README)

## Secrets

`.env` files are never read or committed.
