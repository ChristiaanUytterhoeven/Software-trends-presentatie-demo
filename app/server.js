// Kleine webshop rond dezelfde prompt en hetzelfde model als de evals, om te tonen wat er getest wordt.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const PORT = 3000;
const MAX_QUESTION_LENGTH = 500;
const MAX_BODY_BYTES = 4000;
const MODEL_TIMEOUT_MS = 15000;
const VERSION_BRANCHES = { main: 'main', pr: 'minder-doorverwijzen' };

// Zelfde instellingen als in promptfooconfig.yaml; test/check-app.js bewaakt dat het model gelijk blijft.
const MODEL_SETTINGS = {
  model: 'deepseek/deepseek-v4.1-flash-1214',
  temperature: 0,
  max_tokens: 500,
  reasoning: { effort: 'none' },
};

/**
 * Leest de prompt uit git, zodat het niet uitmaakt welke branch er uitgecheckt is.
 *
 * @param {string} branch
 * @returns {string} De prompt met de kennisbank ingevuld.
 */
function loadPrompt(branch) {
  const readFromBranch = (file) =>
    execFileSync('git', ['show', `${branch}:./${file}`], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  const knowledgeBase = readFromBranch('prompts/knowledge-base.txt').trim();
  return readFromBranch('prompts/support.txt').replace('{{knowledgeBase}}', () => knowledgeBase);
}

async function askModel(prompt) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ...MODEL_SETTINGS, messages: [{ role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`OpenRouter gaf status ${response.status}`);
  const { choices } = await response.json();
  return choices[0].message.content;
}

async function readJsonBody(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY_BYTES) throw new Error('Bericht te lang');
  }
  return JSON.parse(body);
}

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

async function handleChat(request, response, dependencies) {
  // Een andere website kan dit type niet sturen zonder toestemming, en dus ook geen betaalde vragen stellen.
  if (request.headers['content-type'] !== 'application/json') {
    return sendJson(response, 415, { error: 'Alleen JSON' });
  }
  let input;
  try {
    input = await readJsonBody(request);
  } catch {
    return sendJson(response, 400, { error: 'Ongeldig bericht' });
  }
  const { version, question } = input ?? {};
  const validQuestion = typeof question === 'string' && question.trim() && question.length <= MAX_QUESTION_LENGTH;
  if (!Object.hasOwn(VERSION_BRANCHES, version) || !validQuestion) {
    return sendJson(response, 400, { error: 'Ongeldige versie of vraag' });
  }

  try {
    const prompt = dependencies.loadPrompt(VERSION_BRANCHES[version]).replace('{{vraag}}', () => question.trim());
    const { answer, category, needs_human } = JSON.parse(await dependencies.askModel(prompt));
    if (typeof answer !== 'string' || typeof needs_human !== 'boolean') throw new Error('Onverwacht antwoord van het model');
    return sendJson(response, 200, { answer, category, needs_human });
  } catch (error) {
    console.error(error.message);
    return sendJson(response, 502, { error: 'De assistent is even niet bereikbaar.' });
  }
}

/**
 * Maakt de webserver van de demo.
 *
 * @param {{ loadPrompt: Function, askModel: Function }} [dependencies] Vervangbaar, zodat de test geen echt model nodig heeft.
 * @returns {http.Server}
 */
function createServer(dependencies = { loadPrompt, askModel }) {
  const page = fs.readFileSync(path.join(__dirname, 'index.html'));
  return http.createServer((request, response) => {
    if (request.method === 'POST' && request.url === '/api/chat') return handleChat(request, response, dependencies);
    if (request.method === 'GET' && request.url === '/') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return response.end(page);
    }
    response.writeHead(404);
    return response.end();
  });
}

module.exports = { createServer, loadPrompt, MODEL_SETTINGS };

if (require.main === module) {
  // Een ontbrekende sleutel of branch moet nu opvallen, niet pas bij de eerste vraag voor de klas.
  if (!process.env.OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY ontbreekt in .env');
  Object.values(VERSION_BRANCHES).forEach(loadPrompt);
  // Alleen op deze laptop bereikbaar: elke vraag kost geld.
  createServer().listen(PORT, '127.0.0.1', () => console.log(`Kadee draait op http://localhost:${PORT}`));
}
