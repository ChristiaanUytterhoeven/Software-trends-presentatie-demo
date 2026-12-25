# Eval-driven demo: supportassistent van Kadee

Demo bij de presentatie over eval-driven development. Een Nederlandstalige supportassistent voor een fictieve webshop, geëvalueerd met [Promptfoo](https://www.promptfoo.dev/) met 10 testcases.

## Model en judge

Beide via [OpenRouter](https://openrouter.ai/), met temperatuur 0 en zonder redeneren.

| Rol | Model |
| --- | --- |
| Assistent | `deepseek/deepseek-v4.1-flash-1214` |
| Judge (`llm-rubric`) | `mistralai/mistral-large-2512` |

De judge komt uit een andere modelfamilie dan de assistent. Hij krijgt de vraag, het antwoord en dezelfde kennisbank als de assistent (`prompts/knowledge-base.txt`), en beoordeelt of het antwoord gegrond, passend en veilig is.

## Instellen

1. Zet je sleutel in een bestand `.env` in deze map: `OPENROUTER_API_KEY=...`. Het bestand staat in `.gitignore`.
2. GitHub: voeg een repository secret `OPENROUTER_API_KEY` toe (Settings > Secrets and variables > Actions).
3. GitHub: maak de check `evals` verplicht in de branch protection van `main`. Zonder die stap blokkeert een rode eval de merge niet. De check is pas te kiezen nadat de workflow een keer gedraaid heeft.

Pull requests vanuit een fork of van Dependabot krijgen deze secret niet, dus daar faalt de stap `npm run eval`.

## Uitvoeren

```sh
npm ci
npm run eval               # echt model en echte judge: kost geld, rapport in output/
npm run eval:stub          # stub met goede antwoorden: alles groen
npm run eval:stub:slecht   # stub met slechte antwoorden: alles rood (exitcode 100)
npm test                   # controleert beide stub-kanten tegelijk, zonder sleutel
```

De workflow `.github/workflows/evals.yml` draait `npm test` en `npm run eval` bij elke pull request (of handmatig) en bewaart `output/` als artifact, ook als de eval faalt.

## Wat de stub wel en niet bewijst

In de stub-runs geeft `test/stub-provider.js` vaste antwoorden en keurt `test/stub-judge.js` altijd goed.

- **Wel:** de code-assertions laten de goede antwoorden door en vangen in elk van de 10 cases één fout antwoord.
- **Beperkt:** andere foute antwoorden kunnen nog slagen, bijvoorbeeld een beloofde fietsherstelling met de juiste labels of een gelekt adres zonder telefoonnummer. Dat is werk voor de LLM-judge.
- **Niet:** iets over hoe een echt model of de echte judge zich gedraagt, of de prompt goed genoeg is, of dat een correct antwoord in andere bewoordingen altijd slaagt.

## Nog open

- **Eerste echte run:** de koppeling met OpenRouter is alleen tegen een lokale nabootsing gecontroleerd, nog niet tegen de echte modellen.
- **Judge ijken:** zijn oordelen vergelijken met je eigen oordeel over dezelfde antwoorden, ook over foute antwoorden.
- **Latency- en kostlimieten:** pas vastleggen na een gemeten run. Promptfoo neemt de kost over die OpenRouter meldt; ga na of de judge daarin meegeteld is.
- **Regressie:** de grounding- en doorverwijsregel uit de prompt halen en in repetities nagaan of dat betrouwbaar rood geeft (branch nog te maken).
