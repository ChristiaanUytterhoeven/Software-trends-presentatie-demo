# Eval-driven demo

Dutch (Flemish) support assistant for a fictional webshop, evaluated with Promptfoo. User-facing text is Dutch, code identifiers are English.

## Commands

- Install: `npm ci`
- All tests: `npm test` (runs the eval against good and bad stub answers)
- One test case: `npm run eval -- --filter-pattern "Retourtermijn"`
- Run: `npm run eval` (bad answers: `npm run eval:slecht`), validate config: `npm run validate`

## Secrets

`.env` files are never read or committed.
