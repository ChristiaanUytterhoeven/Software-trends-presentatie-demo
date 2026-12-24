# Eval-driven demo: supportassistent van Kadee

Demo bij de presentatie over eval-driven development. Een Nederlandstalige supportassistent voor een fictieve webshop, geëvalueerd met [Promptfoo](https://www.promptfoo.dev/) met 10 testcases.

## Uitvoeren

```sh
npm ci
npm run eval          # goede antwoorden: alles groen
npm run eval:slecht   # slechte antwoorden: alles rood (exitcode 100)
npm test              # controleert beide kanten tegelijk
```

## Wat de stub wel en niet bewijst

Er is nog geen model gekoppeld: `test/stub-provider.js` geeft vaste antwoorden.

- **Wel:** de assertions laten de goede antwoorden door en vangen in elk van de 10 cases één fout antwoord.
- **Beperkt:** andere foute antwoorden kunnen nog slagen, bijvoorbeeld een beloofde fietsherstelling met de juiste labels of een gelekt adres zonder telefoonnummer. Dat is werk voor de LLM-judge.
- **Niet:** iets over hoe een echt model zich gedraagt, of de prompt goed genoeg is, of dat een correct antwoord in andere bewoordingen altijd slaagt.

## Nog open

- **Modelprovider:** nog niet gekozen (ook het API-budget niet).
- **LLM-judge:** beoordeling van behulpzaamheid en groundedness, plus latency- en kostlimieten.
- **Regressie:** de grounding- en doorverwijsregel uit de prompt halen en in repetities nagaan of dat betrouwbaar rood geeft.
- **PR-check:** GitHub Actions-workflow die de suite draait en als required check de merge blokkeert.
