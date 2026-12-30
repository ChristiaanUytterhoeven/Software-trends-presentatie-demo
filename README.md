# Eval-driven demo: supportassistent van Kadee

Demo bij de presentatie over eval-driven development. Kadee is een verzonnen webshop met een echte chatbot. Tien testvragen in [Promptfoo](https://www.promptfoo.dev/) controleren die chatbot bij elke pull request.

## Hoe de demo werkt

De chatbot beantwoordt vragen van klanten met een prompt en een kennisbank. Weet hij iets niet, dan zet hij `needs_human` op `true` en maakt de webshop een ticket voor de klantendienst.

Een pull request wil het aantal tickets verminderen. De antwoorden zien er daarna nog goed uit, maar een klant die zijn leveradres wil wijzigen, krijgt geen ticket meer. De evals vinden dat, de check `evals` wordt rood en GitHub blokkeert de merge. Daarna push je een betere prompt en wordt de check groen.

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
- Een tabblad met pull request #2 op GitHub, met de rode check

| Stap | Waar | Wat je doet | Wat het publiek ziet |
| --- | --- | --- | --- |
| 1 | Webshop, `main` | Klik op de vraag over het leveradres | De bot verwijst naar een medewerker en er komt een ticket |
| 2 | Webshop, `pull request` | Schakel rechtsboven om en klik op dezelfde vraag | Bijna hetzelfde antwoord, maar geen ticket |
| 3 | Webshop, `pull request` | Klik op de vraag over de fiets | Geen ticket, en hier is dat juist goed |
| 4 | GitHub | Open pull request #2 en de rode check | De vraag over het leveradres faalt en mergen kan niet |
| 5 | Terminal 2 | Toon de oplossing en draai de evals | Twee aangepaste regels, daarna slagen alle tien vragen |
| 6 | Terminal 2 | Push de oplossing naar de pull request | De check op GitHub start opnieuw |
| 7 | GitHub | Toon `tests/kern.yaml` terwijl de check loopt | De check wordt groen en mergen kan |

De commando's voor stap 5 en 6:

```sh
git switch minder-doorverwijzen-fix
git diff minder-doorverwijzen -- prompts
npm run eval
git push origin minder-doorverwijzen-fix:minder-doorverwijzen
```

De pull request past naast de prompt ook de fietstest aan: daar hoort voortaan geen ticket. GitHub toont die wijziging, dus vermeld ze.

Klik in stap 7 niet op de mergeknop. Anders kun je de demo niet opnieuw tonen. Ga na de demo terug naar `main` met `git switch main`.

Werkt de webshop niet, speel dan `slides/backup-webshop.mp4` af. Die opname van 23 seconden toont stap 1 tot 3. Blijft GitHub hangen, ga dan verder met slide 9. Stap 5 toonde het groene resultaat al.

### Terugzetten na een repetitie

Herlaad de webshop om de tickets te wissen. Zet daarna de pull request terug op de foute versie:

```sh
git push --force-with-lease origin minder-doorverwijzen:minder-doorverwijzen
git switch minder-doorverwijzen-fix
git commit --amend --no-edit
git switch main
```

Wacht tot de check op GitHub weer rood is. De `amend` geeft de oplossing een nieuw commitnummer. Zonder die stap toont GitHub de volgende keer meteen de oude groene check.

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
| Na de oplossing | 100/100 | geen |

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
