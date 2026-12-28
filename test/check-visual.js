// Bewijst dat de replay-pagina de juiste cases, antwoorden, tellingen en checks uit de resultaten haalt.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildData } = require('../visual/build-data');

const CASE_COUNT = 10;

function check(type, value, pass, reason = 'intern') {
  return { pass, reason, assertion: { type, value } };
}

function row(testIdx, description, repeatIndex, success, output, checks = []) {
  return {
    testIdx,
    repeatIndex,
    success,
    testCase: { description },
    vars: { vraag: `Vraag bij ${description}` },
    response: { output },
    gradingResult: { componentResults: checks },
  };
}

function answer(text) {
  return JSON.stringify({ answer: text, category: 'overig', needs_human: false });
}

function resultFile(prompt, rows) {
  return { results: { timestamp: '2026-01-02T10:00:00.000Z', prompts: [{ raw: prompt }], results: rows } };
}

const allChecks = [
  check('llm-rubric', 'criteria', true, 'oordeel van de judge'),
  check('is-json', { type: 'object' }, true),
  check('not-regex', '[A-Z0-9]{4,}', true),
  check('javascript', "JSON.parse(output).category === 'overig'", true),
  check('javascript', 'JSON.parse(output).needs_human === true', false, 'Custom function returned false'),
  check('regex', '30', true),
];

// Bewust door elkaar: de volgorde moet uit testIdx komen, de ronde uit repeatIndex.
const current = resultFile('Kop\n- Blijft\n- Verdwijnt', [
  row(2, 'B', 0, true, 'geen JSON'),
  row(1, 'A', 1, true, answer('A ronde 2')),
  row(0, 'A', 0, true, answer('A ronde 1'), allChecks),
  row(3, 'B', 1, true, answer('B ronde 2')),
]);
const regression = resultFile('Kop\n- Blijft\n- Nieuw', [
  row(0, 'A', 0, true, answer('A ronde 1')),
  row(1, 'A', 1, false, answer('A fout'), allChecks),
  row(2, 'B', 0, true, answer('B ronde 1')),
  row(3, 'B', 1, true, answer('B ronde 2')),
]);

const data = buildData(current, regression);

assert.equal(data.date, '2026-01-02T10:00:00.000Z');
assert.deepEqual(
  data.huidig.cases.map((testCase) => [testCase.description, testCase.question, testCase.answer]),
  [
    ['A', 'Vraag bij A', 'A ronde 1'],
    ['B', 'Vraag bij B', 'geen JSON'],
  ],
);
assert.equal(data.regressie.cases[0].answer, 'A fout', 'een rode case moet een rood antwoord tonen');
assert.deepEqual(
  [data.regressie.passed, data.regressie.total, data.regressie.cases[0].passed, data.regressie.cases[0].rounds],
  [3, 4, 1, 2],
);
assert.deepEqual(data.huidig.cases[0].checks, [
  { label: 'LLM-judge', pass: true, reason: 'oordeel van de judge' },
  { label: 'JSON-schema', pass: true, reason: '' },
  { label: 'geen verzonnen code of gegevens', pass: true, reason: '' },
  { label: 'category', pass: true, reason: '' },
  { label: 'needs_human', pass: false, reason: '' },
  { label: 'verplichte inhoud', pass: true, reason: '' },
]);
assert.deepEqual(
  data.huidig.cases.map((testCase) => testCase.fields),
  ['category: overig, needs_human: false', ''],
);
// Eén gefaalde case maakt haar hele ronde rood, zoals in CI.
assert.deepEqual([data.huidig.greenRounds, data.huidig.rounds], [2, 2]);
assert.deepEqual([data.regressie.greenRounds, data.regressie.rounds], [1, 2]);
assert.deepEqual(data.addedRules, ['Nieuw']);
assert.throws(
  () => buildData(current, resultFile('Kop', [row(0, 'A', 0, true, answer('A'))])),
  /niet dezelfde testcases/,
);
assert.throws(
  () => buildData(current, resultFile('Kop', [{ ...row(0, 'A', 0, false, ''), failureReason: 2 }])),
  /API-fouten/,
);

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'visual', 'data.js'), 'utf8'), context);
assert.equal(context.window.DEMO_DATA.huidig.cases.length, CASE_COUNT);
assert.equal(context.window.DEMO_DATA.regressie.cases.length, CASE_COUNT);

console.log('visual: replay-data klopt');
