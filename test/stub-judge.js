// Vervangt de LLM-judge in de stub-runs en keurt altijd goed: de slechte antwoorden moeten door de
// code-assertions alleen gevangen worden. Zegt dus niets over hoe de echte judge oordeelt.

class StubJudge {
  id() {
    return 'stub-judge';
  }

  async callApi() {
    return { output: JSON.stringify({ pass: true, score: 1, reason: 'stub-judge keurt altijd goed' }) };
  }
}

module.exports = StubJudge;
