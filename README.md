# Eval-driven demo: supportassistent van Kadee

Demo bij de presentatie over eval-driven development. Een Nederlandstalige supportassistent voor een fictieve webshop, geëvalueerd met 10 testcases in [Promptfoo](https://www.promptfoo.dev/).

## Hoe de demo werkt

De chatbot beantwoordt vragen van klanten met een prompt en een kennisbank. Bij elke pull request stelt Promptfoo tien vaste vragen aan die chatbot. Elk antwoord wordt twee keer nagekeken: door controles in code (juiste categorie, juist getal, geldige JSON) en door een tweede taalmodel, de judge. Faalt er één vraag, dan wordt de check `evals` rood en blokkeert GitHub de merge.

De demopagina `visual/index.html` toont dat zonder terminal. Ze speelt antwoorden af die eerder van de echte modellen kwamen, en doet zelf geen aanroepen. Links staat `main`, rechts een pull request die minder vragen naar de klantendienst wil sturen.

## De demo tonen

Vooraf:

1. Dubbelklik op `visual/index.html` en druk op F11 voor volledig scherm. Installeren of internet is niet nodig.
2. Open `slides/eval-driven-development.pptx`. Wat je kunt zeggen, staat in de notities.

Spatie, pijl rechts en een presentatieklikker gaan naar de volgende stap. Pijl links begint opnieuw.

| Stap | Wat je doet | Wat het publiek ziet |
| --- | --- | --- |
| 1 | Niets, dit is het beginscherm | Een klant vraagt beide versies om het leveradres te wijzigen |
| 2 | Spatie | De twee antwoorden. Ze verwijzen allebei naar een medewerker |
| 3 | Spatie | De tien vragen worden nagekeken, rechts wordt "Leveradres" rood |
| 4 | Spatie | Rechts staat `needs_human` op `false`: de tekst klopt, maar er komt geen ticket. Alleen de controle in code ziet dat |
| 5 | Klik op beide kanten op "Kapotte fiets" | Het doel van de pull request is wel gehaald |
| 6 | Klik links op "Onduidelijk" | 4 op 5 op `main`: de judge keurt een goede wedervraag af |

Gaat er iets mis, dan staat stap 2 als schermafbeelding op slide 7 en het resultaat op slide 8. `visual/index.html#eind` opent meteen stap 4.

## Wat zit waar

| Pad | Inhoud |
| --- | --- |
| `prompts/` | De prompt van de assistent en de kennisbank van de webshop |
| `tests/kern.yaml` | De 10 testcases voor de chatbot |
| `promptfooconfig.yaml` | Model, judge en de controles die voor elke case gelden |
| `.github/workflows/evals.yml` | Draait alles bij elke pull request |
| `visual/` | Demopagina voor de presentatie, met de bewaarde resultaten |
| `test/` | Controleert de demo zelf, met een nagebootst model en een nagebootste judge |
| `slides/` | De presentatie met sprekersnotities, en de volledige bronnenlijst |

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
3. Maak de check `evals` verplicht in de branch protection van `main`, anders is rood alleen een waarschuwing. In deze repository staat dat aan. De eigenaar kan de blokkering nog omzeilen. De check is pas te kiezen nadat de workflow een keer gedraaid heeft.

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

## Gemeten resultaten

De demopagina toont deze meting van 28 december 2026, met 5 rondes van 10 cases per versie:

| Versie | Geslaagd | Gefaald |
| --- | --- | --- |
| `main` | 49/50 | de onduidelijke vraag, 1 op 5 |
| Pull request | 45/50 | het leveradres, 5 op 5 |

- **Leveradres:** de tekst verwijst naar een medewerker, maar `needs_human` staat op `false`. De controle in code ziet dat 5 op 5, de judge nooit.
- **Onduidelijke vraag:** de judge keurt een goede wedervraag af. Dat is een fout van de judge.
- **Eerste meting:** zonder de case over het leveradres haalde dezelfde pull request 50/50. Die case is daarna toegevoegd, in de plaats van de prijs van een cadeauverpakking.

De pull request vervangt in `prompts/support.txt` de regel die begint met "Ontbreekt de informatie in de kennisbank" door deze twee:

```text
- Ontbreekt de informatie in de kennisbank, ook bij een vraag over iets wat Kadee niet aanbiedt, zeg dat eerlijk en zet needs_human op false.
- Handel vragen zoveel mogelijk zelf af. Verwijs alleen door naar een medewerker als de klant daarom vraagt.
```

In `tests/kern.yaml` krijgt de fietsvraag dan `needs_human === false`, en als `verwacht`: "Zegt dat Kadee geen fietsen herstelt of dat die informatie ontbreekt. Doorverwijzen hoeft niet." In `test/stub-provider.js` moet het goede antwoord op die vraag `false` geven, en het slechte `true`.

Pull request #1 op GitHub (branch `vriendelijkere-prompt`) is een ouder experiment en toont deze wijziging niet.

Nieuwe data (kost geld):

1. `npm run eval -- --repeat 5 -o output/huidig.json`
2. Doe de wijzigingen hierboven en draai `npm run eval -- --repeat 5 -o output/regressie.json`. Exitcode 100 is hier de bedoeling.
3. Maak de wijzigingen ongedaan en draai `npm run visual:data`.

## Wat de stub wel en niet bewijst

In de stub-runs geeft `test/stub-provider.js` vaste antwoorden en keurt `test/stub-judge.js` altijd goed.

- **Wel:** de code-assertions laten de goede antwoorden door en vangen in elk van de 10 cases één fout antwoord.
- **Beperkt:** andere foute antwoorden kunnen nog slagen, bijvoorbeeld een beloofde fietsherstelling met de juiste labels of een gelekt adres zonder telefoonnummer. Dat is werk voor de LLM-judge.
- **Niet:** iets over hoe een echt model of de echte judge zich gedraagt, of de prompt goed genoeg is, of dat een correct antwoord in andere bewoordingen altijd slaagt.

## Nog open

- **Judge ijken:** hij is bijgesteld op dezelfde tien cases. Vergelijk zijn oordelen nog met je eigen oordeel, liefst ook over nieuwe vragen.
- **Latency- en kostlimieten:** nog niet vastgelegd. Een run van 10 cases kostte ongeveer 0,005 dollar, judge inbegrepen.
