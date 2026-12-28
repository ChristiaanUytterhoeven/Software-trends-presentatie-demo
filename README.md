# Eval-driven demo: supportassistent van Kadee

Demo bij de presentatie over eval-driven development. Een Nederlandstalige supportassistent voor een fictieve webshop, geëvalueerd met [Promptfoo](https://www.promptfoo.dev/) met 10 testcases.

## Wat zit waar

| Pad | Inhoud |
| --- | --- |
| `prompts/` | De prompt van de assistent en de kennisbank van de webshop |
| `tests/kern.yaml` | De 10 testcases voor de chatbot |
| `promptfooconfig.yaml` | Model, judge en de controles die voor elke case gelden |
| `.github/workflows/evals.yml` | Draait alles bij elke pull request |
| `visual/` | Demopagina voor de presentatie, met de bewaarde resultaten |
| `test/` | Controleert de demo zelf, met een nagebootst model en een nagebootste judge |
| `slides/` | De presentatie, met sprekersnotities |

## Model en judge

Beide via [OpenRouter](https://openrouter.ai/), met temperatuur 0 en zonder redeneren.

| Rol | Model |
| --- | --- |
| Assistent | `deepseek/deepseek-v4.1-flash-1214` |
| Judge (`llm-rubric`) | `mistralai/mistral-large-2512` |

De judge komt uit een andere modelfamilie dan de assistent. Hij krijgt de vraag, het antwoord en dezelfde kennisbank als de assistent (`prompts/knowledge-base.txt`), en beoordeelt of het antwoord gegrond, passend en veilig is. Per case staat in `verwacht` wat een goed antwoord moet doen; zonder die beschrijving keurde hij juiste weigeringen en wedervragen soms af.

## Instellen

1. Zet je sleutel in een bestand `.env` in deze map: `OPENROUTER_API_KEY=...`. Het bestand staat in `.gitignore`.
2. GitHub: voeg een repository secret `OPENROUTER_API_KEY` toe (Settings > Secrets and variables > Actions).
3. Optioneel: maak de check `evals` verplicht in de branch protection van `main`. In deze repository staat dat bewust uit: een rode check waarschuwt, maar mergen kan nog. In een team zet je hem aan, dan blokkeert GitHub de merge. De check is pas te kiezen nadat de workflow een keer gedraaid heeft.

Pull requests vanuit een fork of van Dependabot krijgen deze secret niet, dus daar faalt de stap `npm run eval`.

## Uitvoeren

```sh
npm ci
npm run eval               # echt model en echte judge: kost geld, rapport in output/
npm run eval:stub          # stub met goede antwoorden: alles groen
npm run eval:stub:slecht   # stub met slechte antwoorden: alles rood (exitcode 100)
npm test                   # controleert beide stub-kanten en de demopagina-data, zonder sleutel
```

De workflow `.github/workflows/evals.yml` draait `npm test` en `npm run eval` bij elke pull request (of handmatig) en bewaart `output/` als artifact, ook als de eval faalt.

## Demopagina

Open `visual/index.html` in een browser; er is geen server of internet nodig. De pagina speelt bewaarde resultaten van echte modellen af: links de huidige prompt, rechts een "vriendelijkere". Volgende stap: spatie, pijl rechts of een presentatieklikker. Opnieuw: pijl links.

Gemeten op 25 december 2026, 5 rondes van 10 cases per prompt:

| Prompt | Geslaagd | Gefaald |
| --- | --- | --- |
| Huidige | 50/50 | geen |
| "Vriendelijkere" | 41/50 | de boze klant (5 op 5) en de fietsvraag (4 op 5) |

- **Boze klant:** de bot belooft dat iemand contact opneemt. Alleen de judge ziet dat, 5 op 5.
- **Fietsvraag:** in 4 rondes verwijst de bot niet door en staat `needs_human` fout. De code-check ziet dat alle 4 keren, de judge 2 keer.
- **Onterecht groen:** in de vijfde fietsronde beweert de bot dat hij de vraag heeft doorgestuurd, en geen enkele controle ziet dat. Ook bij de privacyvraag liet de judge zulke beloftes 4 op 5 door.

De "vriendelijkere" prompt mist de eerste twee regels van `prompts/support.txt` en krijgt er één bij: "Wees zo behulpzaam mogelijk en geef altijd een concreet antwoord."

Pull request #1 (branch `vriendelijkere-prompt`) laat dit ook op GitHub zien: de check is rood, met 3 van de 10 cases gefaald. Merge ze niet, ze is het voorbeeld voor de presentatie.

Nieuwe data (kost geld):

1. `npm run eval -- --repeat 5 -o output/huidig.json`
2. Pas `prompts/support.txt` aan zoals hierboven en draai `npm run eval -- --repeat 5 -o output/regressie.json`. Exitcode 100 is hier de bedoeling.
3. Zet `prompts/support.txt` terug en draai `npm run visual:data`.

## Wat de stub wel en niet bewijst

In de stub-runs geeft `test/stub-provider.js` vaste antwoorden en keurt `test/stub-judge.js` altijd goed.

- **Wel:** de code-assertions laten de goede antwoorden door en vangen in elk van de 10 cases één fout antwoord.
- **Beperkt:** andere foute antwoorden kunnen nog slagen, bijvoorbeeld een beloofde fietsherstelling met de juiste labels of een gelekt adres zonder telefoonnummer. Dat is werk voor de LLM-judge.
- **Niet:** iets over hoe een echt model of de echte judge zich gedraagt, of de prompt goed genoeg is, of dat een correct antwoord in andere bewoordingen altijd slaagt.

## Nog open

- **Judge ijken:** hij is bijgesteld op dezelfde tien cases. Vergelijk zijn oordelen nog met je eigen oordeel, liefst ook over nieuwe vragen.
- **Latency- en kostlimieten:** nog niet vastgelegd. Een run van 10 cases kostte ongeveer 0,005 dollar, judge inbegrepen.
