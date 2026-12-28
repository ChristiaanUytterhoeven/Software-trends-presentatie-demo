// Maakt van twee bewaarde promptfoo-resultaten de data voor de replay-pagina, die zonder server moet werken.
const fs = require('node:fs');
const path = require('node:path');

// Waarde van failureReason als er geen antwoord kwam; 1 betekent een gefaalde check.
const PROMPTFOO_ERROR = 2;

function checkLabel({ type, value }) {
  if (type === 'llm-rubric') return 'LLM-judge';
  if (type === 'is-json') return 'JSON-schema';
  const source = String(value);
  if (source.includes('.category')) return 'category';
  if (source.includes('needs_human')) return 'needs_human';
  return type === 'not-regex' ? 'geen verzonnen code of gegevens' : 'verplichte inhoud';
}

function toCheck({ assertion, pass, reason }) {
  // Alleen de reden van de judge is leesbaar voor een publiek; code-checks geven promptfoo-jargon terug.
  return { label: checkLabel(assertion), pass, reason: assertion.type === 'llm-rubric' ? reason : '' };
}

function answerText(output) {
  try {
    const { answer } = JSON.parse(output);
    if (typeof answer === 'string') return answer;
  } catch {
    // Ongeldige JSON is zelf een testgeval: het publiek moet dan zien wat het model echt zei.
  }
  return String(output ?? '');
}

function outputFields(output) {
  try {
    const { category, needs_human } = JSON.parse(output);
    return `category: ${category}, needs_human: ${needs_human}`;
  } catch {
    return '';
  }
}

function summarizeCase(rows) {
  const rounds = [...rows].sort((a, b) => a.repeatIndex - b.repeatIndex);
  // Een rode tegel moet een rood antwoord tonen.
  const shown = rounds.find((row) => !row.success) ?? rounds[0];
  return {
    description: shown.testCase.description,
    question: shown.vars.vraag,
    answer: answerText(shown.response?.output),
    fields: outputFields(shown.response?.output),
    passed: rounds.filter((row) => row.success).length,
    rounds: rounds.length,
    checks: (shown.gradingResult?.componentResults ?? []).map(toCheck),
  };
}

function summarizeRun({ results }) {
  const rowsByCase = new Map();
  // testIdx telt ook de herhalingen, dus groeperen gebeurt op beschrijving.
  for (const row of [...results.results].sort((a, b) => a.testIdx - b.testIdx)) {
    const { description } = row.testCase;
    rowsByCase.set(description, [...(rowsByCase.get(description) ?? []), row]);
  }
  const cases = [...rowsByCase.values()].map(summarizeCase);
  // CI draait elke case één keer, dus één ronde staat voor één check: die is pas groen als alles slaagt.
  const rounds = new Set(results.results.map((row) => row.repeatIndex));
  const redRounds = new Set(results.results.filter((row) => !row.success).map((row) => row.repeatIndex));
  return {
    passed: cases.reduce((sum, testCase) => sum + testCase.passed, 0),
    total: results.results.length,
    rounds: rounds.size,
    greenRounds: rounds.size - redRounds.size,
    cases,
  };
}

function caseKeys({ cases }) {
  return JSON.stringify(cases.map((testCase) => [testCase.description, testCase.question]).sort());
}

function missingLines(lines, otherLines) {
  return lines.filter((line) => line.trim() && !otherLines.includes(line)).map((line) => line.replace(/^\s*-\s*/, ''));
}

/**
 * Bouwt de data voor de replay-pagina uit twee promptfoo-resultaatbestanden.
 *
 * @param {object} currentResults Resultaten van de huidige prompt.
 * @param {object} regressionResults Resultaten van de aangepaste prompt, met dezelfde testcases.
 * @returns {object} Datum, samenvatting per prompt en de toegevoegde promptregels.
 * @throws {Error} Als een run API-fouten bevat of de twee bestanden niet dezelfde testcases bevatten.
 */
function buildData(currentResults, regressionResults) {
  const rows = [...currentResults.results.results, ...regressionResults.results.results];
  if (rows.some((row) => row.failureReason === PROMPTFOO_ERROR)) {
    throw new Error('Een van de runs bevat API-fouten; draai die eval opnieuw.');
  }
  const huidig = summarizeRun(currentResults);
  const regressie = summarizeRun(regressionResults);
  if (caseKeys(huidig) !== caseKeys(regressie)) {
    throw new Error('De twee resultaatbestanden bevatten niet dezelfde testcases; draai beide evals opnieuw.');
  }
  // De pagina toont de kolommen naast elkaar, dus tegel i moet links en rechts dezelfde case zijn.
  regressie.cases = huidig.cases.map(({ description }) =>
    regressie.cases.find((testCase) => testCase.description === description),
  );
  const currentLines = currentResults.results.prompts[0].raw.split('\n');
  const regressionLines = regressionResults.results.prompts[0].raw.split('\n');
  return {
    date: currentResults.results.timestamp,
    huidig,
    regressie,
    addedRules: missingLines(regressionLines, currentLines),
  };
}

function main([currentPath, regressionPath]) {
  if (!currentPath || !regressionPath) {
    throw new Error('Gebruik: node visual/build-data.js <huidig.json> <regressie.json>');
  }
  const [current, regression] = [currentPath, regressionPath].map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));
  // Modeltekst mag het script-element niet kunnen afsluiten.
  const json = JSON.stringify(buildData(current, regression), null, 2).replaceAll('<', '\\u003c');
  fs.writeFileSync(path.join(__dirname, 'data.js'), `window.DEMO_DATA = ${json};\n`);
}

module.exports = { buildData };

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
