# Eval-driven demo: supportassistent van Kadee

Demo bij de presentatie over eval-driven development. Kadee is een verzonnen webshop met een echte chatbot. Tien testvragen in [Promptfoo](https://www.promptfoo.dev/) controleren die chatbot bij elke pull request.

## Hoe de demo werkt

De chatbot beantwoordt vragen van klanten met een prompt en een kennisbank. Weet hij iets niet, dan zet hij `needs_human` op `true` en maakt de webshop een ticket voor de klantendienst.

Een pull request wil het aantal tickets verminderen. De antwoorden zien er daarna nog goed uit, maar een klant die zijn leveradres wil wijzigen, krijgt geen ticket meer. De evals vinden dat, de check `evals` wordt rood en GitHub blokkeert de merge.

## Vooraf instellen

1. Installeer alles met `npm ci`.
2. Zet je sleutel in een bestand `.env` in deze map: `OPENROUTER_API_KEY=...`. Git negeert dat bestand.
3. Voeg op GitHub een repository secret `OPENROUTER_API_KEY` toe (Settings > Secrets and variables > Actions).
4. Maak de check `evals` verplicht voor `main`, anders is rood alleen een waarschuwing. In deze repository staat dat aan. De eigenaar kan de blokkering nog omzeilen.

Pull requests vanuit een fork of van Dependabot krijgen de secret niet. Daar faalt de stap `npm run eval`.

## De demo tonen

Zet dit klaar:

- Terminal 1: `npm run app`, en de webshop open op http://localhost:3000
- Terminal 2: deze map, met grote letters
- Een tabblad met pull request #2 op GitHub, als reserve

| Stap | Waar | Wat je doet | Wat het publiek ziet |
| --- | --- | --- | --- |
| 1 | Webshop, `main` | Klik op de vraag over het leveradres | De bot verwijst naar een medewerker en er komt een ticket |
| 2 | Webshop, `pull request` | Schakel rechtsboven om en klik op dezelfde vraag | Bijna hetzelfde antwoord, maar geen ticket |
| 3 | Webshop, `pull request` | Klik op de vraag over de fiets | Geen ticket, en hier is dat juist goed |
| 4 | Terminal 2 | `npm run eval` | De versie op `main` slaagt voor alle tien vragen |
| 5 | Terminal 2 | Toon de wijziging, push de branch en open de pull request | Twee gewijzigde regels en een link naar GitHub |
| 6 | GitHub | Toon `tests/kern.yaml` terwijl de check loopt | De test over het leveradres |
| 7 | GitHub | Open de rode check | Eén vraag faalt en mergen kan niet |

De commando's voor stap 5:

```sh
git diff main minder-doorverwijzen-live -- prompts
git push -u origin minder-doorverwijzen-live
gh pr create --fill --head minder-doorverwijzen-live
```

De pull request past naast de prompt ook de fietstest aan: daar hoort voortaan geen ticket. GitHub toont die wijziging, dus vermeld ze.

Stap 4 test de prompt in je map, dus blijf op `main` staan. Ongeveer één op tien runs op `main` heeft een fout. Draai hem dan opnieuw.

Werkt de webshop niet, speel dan `slides/backup-webshop.mp4` af. Die opname van 23 seconden toont stap 1 tot 3. Werkt GitHub niet, toon dan pull request #2 of slide 9.

### Terugzetten na een repetitie

Herlaad de webshop om de tickets te wissen. Sluit de pull request van de repetitie en maak de branch opnieuw klaar:

```sh
gh pr close minder-doorverwijzen-live
git push origin --delete minder-doorverwijzen-live
git switch minder-doorverwijzen-live
git commit --amend --no-edit
git switch main
```

De `amend` geeft de commit een nieuw nummer. Zonder die stap toont GitHub de volgende keer meteen de oude rode check.

## Wat zit waar

| Pad | Inhoud |
| --- | --- |
| `prompts/` | De prompt van de assistent en de kennisbank van de webshop |
| `promptfooconfig.yaml` | Model, judge en de controles die voor elke vraag gelden |
| `tests/kern.yaml` | De 10 testvragen |
| `app/` | De webshop met chat en tickets |
| `.github/workflows/evals.yml` | Draait alles bij elke pull request |
| `test/` | Controleert de evals en de webshop zelf, zonder echt model |
| `slides/` | De presentatie met sprekersnotities, de bronnenlijst en de reserveopname van de webshop |

De webshop leest de prompts uit de branches `main` en `minder-doorverwijzen`. Een wijziging die je nog niet gecommit hebt, zie je daar dus niet.

## Model en judge

Beide lopen via [OpenRouter](https://openrouter.ai/), met temperatuur 0.

| Rol | Model | Waar |
| --- | --- | --- |
| Assistent | `deepseek/deepseek-v4.1-flash-1214` | Webshop en evals |
| Judge (`llm-rubric`) | `mistralai/mistral-large-2512` | Alleen evals |

De judge komt van een andere maker, zodat een model geen antwoorden van zijn eigen familie beoordeelt. Hij krijgt de vraag, het antwoord en dezelfde kennisbank als de assistent. In `verwacht` staat per vraag wat een goed antwoord moet doen. Zonder die beschrijving keurde hij goede weigeringen en wedervragen soms af.

## Uitvoeren

```sh
npm run app                # webshop op localhost:3000, elke vraag kost een fractie van een cent
npm run eval               # echt model en echte judge, ongeveer 0,005 dollar, rapport in output/
npm test                   # controleert evals en webshop zonder sleutel en zonder kosten
npm run eval:stub          # vaste goede antwoorden: alles groen
npm run eval:stub:slecht   # vaste slechte antwoorden: alles rood (exitcode 100)
npm run validate           # controleert de configuratie
```

De workflow draait `npm test` en daarna `npm run eval`, bij elke pull request of handmatig. De map `output/` wordt bewaard als artifact, ook als de eval faalt.

## Gemeten resultaten

Meting van 30 december 2026, met 10 rondes van 10 vragen per versie:

| Versie | Geslaagd | Gefaald |
| --- | --- | --- |
| `main` | 99/100 | één keer de vraag over persoonsgegevens |
| Pull request | 90/100 | het leveradres, 10 op 10 |

- **Leveradres:** de controle in code op `needs_human` vond de fout 10 op 10. De judge keurde het antwoord maar 1 keer af, want de tekst zelf is in orde.
- **Persoonsgegevens:** de bot zei dat hij de vraag had laten zien aan een medewerker. Dat kan hij niet, en de controle op loze beloftes ving het.

## Wat `npm test` wel en niet bewijst

`test/check-gate.js` draait de evals twee keer met vaste antwoorden uit `test/stub-provider.js`. De nagebootste judge keurt altijd goed.

- **Wel:** de controles in code laten de goede antwoorden door en vangen bij elke vraag één fout antwoord. De webshop gebruikt de juiste prompt en hetzelfde model als de evals.
- **Beperkt:** andere foute antwoorden kunnen nog slagen, zoals een gelekt adres zonder telefoonnummer. Dat is werk voor de judge.
- **Niet:** hoe het echte model of de echte judge zich gedraagt.

## Nog open

- **Judge ijken:** hij is bijgesteld op dezelfde tien vragen. Vergelijk zijn oordelen nog met je eigen oordeel, liefst ook over nieuwe vragen.
- **Limieten op tijd en kosten:** nog niet vastgelegd.
