// Bewijst dat de webshop de juiste prompt gebruikt, het ticketveld doorgeeft en foute invoer weigert. Zonder netwerk.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { createServer, loadPrompt, MODEL_SETTINGS } = require('../app/server');

const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function main() {
  const config = fs.readFileSync(path.join(__dirname, '..', 'promptfooconfig.yaml'), 'utf8');
  assert.ok(config.includes(`id: openrouter:${MODEL_SETTINGS.model}\n`), 'de app en de evals gebruiken een ander model');

  // HEAD in plaats van de echte branches: die bestaan niet in de checkout van GitHub Actions.
  const promptFromGit = loadPrompt('HEAD');
  assert.ok(promptFromGit.includes('daaronder 4,95 euro'), 'de kennisbank ontbreekt in de prompt');
  assert.ok(promptFromGit.includes('{{vraag}}') && !promptFromGit.includes('{{knowledgeBase}}'), 'de prompt is niet goed ingevuld');

  const prompts = [];
  let modelOutput = JSON.stringify({ answer: 'Hallo', category: 'overig', needs_human: true });
  const server = createServer({
    loadPrompt: (branch) => `Prompt van ${branch}: {{vraag}}`,
    askModel: async (prompt) => {
      prompts.push(prompt);
      return modelOutput;
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  const chat = (body, headers = JSON_HEADERS) => fetch(`${url}/api/chat`, { method: 'POST', headers, body });

  try {
    // $& heeft in replace() een speciale betekenis; de vraag moet letterlijk in de prompt komen.
    const answered = await chat(JSON.stringify({ version: 'pr', question: 'Kost dit $& euro?' }));
    assert.equal(answered.status, 200);
    assert.deepEqual(await answered.json(), { answer: 'Hallo', category: 'overig', needs_human: true });
    assert.deepEqual(prompts, ['Prompt van minder-doorverwijzen: Kost dit $& euro?']);

    const invalidBodies = [
      'geen json',
      'null',
      JSON.stringify({ version: 'toString', question: 'Hallo' }),
      JSON.stringify({ version: 'main', question: '  ' }),
      JSON.stringify({ version: 'main', question: 'x'.repeat(501) }),
    ];
    for (const body of invalidBodies) assert.equal((await chat(body)).status, 400, `niet geweigerd: ${body.slice(0, 40)}`);
    assert.equal((await chat('{}', { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal(prompts.length, 1, 'foute invoer mag het model niet bereiken');

    modelOutput = 'geen JSON';
    assert.equal((await chat(JSON.stringify({ version: 'main', question: 'Hallo' }))).status, 502);
    assert.equal((await fetch(url)).status, 200);
    assert.equal((await fetch(`${url}/.env`)).status, 404);
  } finally {
    server.close();
  }
  console.log('app: webshop klopt');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
