// Bewijst dat de eval beide kanten op werkt: goede antwoorden slagen, slechte worden elk gevangen.
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.join(__dirname, '..');
const promptfooBin = path.join(projectRoot, 'node_modules', '.bin', 'promptfoo');
const CASE_COUNT = 10;
const FAILED_TESTS_EXIT_CODE = 100; // 1 betekent dat promptfoo zelf crashte

function runEval(stubMode) {
  // Elke run krijgt een eigen state-map: ze draaien tegelijk en mogen niet dezelfde database delen.
  const stateDir = path.join(projectRoot, '.promptfoo', `gate-${stubMode}`);
  const outputFile = path.join(stateDir, 'results.json');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.rmSync(outputFile, { force: true });

  const env = {
    ...process.env,
    STUB_MODE: stubMode,
    PROMPTFOO_CONFIG_DIR: stateDir,
    PROMPTFOO_DISABLE_TELEMETRY: '1',
    PROMPTFOO_DISABLE_UPDATE: '1',
    // Deze variabelen veranderen de exitcode en zouden de controle vertekenen.
    PROMPTFOO_FAILED_TEST_EXIT_CODE: '',
    PROMPTFOO_PASS_RATE_THRESHOLD: '',
  };
  const args = ['eval', '--no-cache', '--no-share', '-o', outputFile];

  return new Promise((resolve) => {
    execFile(promptfooBin, args, { cwd: projectRoot, env }, (error, stdout, stderr) => {
      resolve({ exitCode: error ? error.code : 0, outputFile, log: stdout + stderr });
    });
  });
}

function checkRun({ exitCode, outputFile, log }, expected) {
  assert.equal(exitCode, expected.exitCode, `onverwachte exitcode ${exitCode}\n${log}`);
  const { stats, results } = JSON.parse(fs.readFileSync(outputFile, 'utf8')).results;
  const counts = { successes: stats.successes, failures: stats.failures, errors: stats.errors };
  assert.deepEqual(counts, expected.counts, `onverwachte aantallen\n${log}`);
  // Een infrastructuurfout (bv. onbekende vraag in de stub) telt niet als gevangen case.
  const providerErrors = results.filter((result) => result.response?.error || !result.response?.output);
  assert.equal(providerErrors.length, 0, `providerfout\n${log}`);
  return `exit ${exitCode}, ${counts.successes} geslaagd, ${counts.failures} gefaald, ${counts.errors} fouten`;
}

async function main() {
  const [good, bad] = await Promise.all([runEval('goed'), runEval('slecht')]);
  const goodSummary = checkRun(good, {
    exitCode: 0,
    counts: { successes: CASE_COUNT, failures: 0, errors: 0 },
  });
  console.log(`goed:   ${goodSummary}`);
  const badSummary = checkRun(bad, {
    exitCode: FAILED_TESTS_EXIT_CODE,
    counts: { successes: 0, failures: CASE_COUNT, errors: 0 },
  });
  console.log(`slecht: ${badSummary}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
