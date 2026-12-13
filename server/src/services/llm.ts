// LLM doar pentru extra-uri: explicații în panou și incidente scrise liber.
// Timeout scurt și reguli simple de rezervă, ca nimic important să nu depindă de el.
import type { Config } from '../config.ts';

export interface IncidentProposal {
  delta: number;
  minutes: number;
  summary: string;
  source: 'llm' | 'rules';
}

const NUMBER_WORDS: Record<string, number> = {
  doi: 2, două: 2, doua: 2, two: 2,
  trei: 3, three: 3,
  patru: 4, four: 4,
};

/** Interpretarea fără LLM: „ne-a picat un grătar pentru 20 de minute” → −1 post, 20 de minute. */
export function parseIncidentRules(text: string): IncidentProposal {
  const t = text.toLowerCase();
  const minutesMatch = t.match(/(\d{1,3})\s*(?:de\s*)?(?:min|minute)/);
  const minutes = minutesMatch ? Math.min(180, Number(minutesMatch[1])) : 30;
  const positive = /(reparat|merge iar|a revenit|revenit|e ok|gata problema|back|fixed)/.test(t);
  const negative = /(pic|strica|căzut|cazut|defect|nu (mai )?merge|lips|plecat|bolnav|închis|inchis|broken|down|out)/.test(t);
  let count = 1;
  const digit = t.match(/\b(\d)\b(?!\s*(?:de\s*)?min)/);
  if (digit) count = Math.max(1, Number(digit[1]));
  else {
    for (const token of t.split(/[^\p{L}\d]+/u)) count = Math.max(count, NUMBER_WORDS[token] ?? 0);
  }
  if (positive) return { delta: count, minutes: 0, summary: `Revin ${count} ${count === 1 ? 'post' : 'posturi'}.`, source: 'rules' };
  if (negative) {
    return { delta: -count, minutes, summary: `Mai puțin cu ${count} ${count === 1 ? 'post' : 'posturi'} pentru ${minutes} de minute.`, source: 'rules' };
  }
  return { delta: 0, minutes: 0, summary: 'N-am înțeles ce s-a schimbat. Ajustează posturile de mână.', source: 'rules' };
}

export class Llm {
  readonly configured: boolean;
  lastOkAt: number | null = null;
  lastError: string | null = null;
  private cfg: Config['llm'];

  constructor(cfg: Config['llm']) {
    this.cfg = cfg;
    this.configured = !!cfg.anthropicKey || (!!cfg.openaiKey && !!cfg.openaiModel);
  }

  async complete(system: string, user: string, maxTokens = 200): Promise<string | null> {
    if (!this.configured) return null;
    const signal = AbortSignal.timeout(this.cfg.timeoutMs);
    try {
      let text: string | undefined;
      if (this.cfg.anthropicKey) {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          signal,
          headers: { 'content-type': 'application/json', 'x-api-key': this.cfg.anthropicKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model: this.cfg.anthropicModel, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
        });
        if (!res.ok) throw new Error(`Anthropic ${res.status}`);
        const json = (await res.json()) as { content?: { type: string; text?: string }[] };
        text = json.content?.find((c) => c.type === 'text')?.text;
      } else {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          signal,
          headers: { 'content-type': 'application/json', authorization: `Bearer ${this.cfg.openaiKey}` },
          body: JSON.stringify({ model: this.cfg.openaiModel, max_tokens: maxTokens, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
        });
        if (!res.ok) throw new Error(`OpenAI ${res.status}`);
        const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
        text = json.choices?.[0]?.message?.content;
      }
      if (!text) throw new Error('Răspuns gol');
      this.lastOkAt = Date.now();
      return text.trim();
    } catch (err) {
      this.lastError = (err as Error).message;
      return null;
    }
  }

  async parseIncident(text: string, vendor: { name: string; stations: number }): Promise<IncidentProposal> {
    const out = await this.complete(
      'Ești asistentul unui stand de mâncare la un festival. Primești un incident scris liber și răspunzi DOAR cu JSON: {"delta": număr întreg de posturi de lucru câștigate (pozitiv) sau pierdute (negativ), "minutes": cât durează (0 dacă e permanent sau o revenire), "summary": o propoziție scurtă în română}.',
      `Stand: ${vendor.name}, posturi active acum: ${vendor.stations}. Incident: ${text}`,
      150,
    );
    if (out) {
      try {
        const json = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)) as Partial<IncidentProposal>;
        const delta = Math.round(Number(json.delta));
        const minutes = Math.round(Number(json.minutes));
        if (Number.isFinite(delta) && Number.isFinite(minutes) && typeof json.summary === 'string') {
          return { delta: Math.max(-5, Math.min(5, delta)), minutes: Math.max(0, Math.min(240, minutes)), summary: json.summary.slice(0, 200), source: 'llm' };
        }
      } catch {
        // cade pe reguli
      }
    }
    return parseIncidentRules(text);
  }

  async explain(context: Record<string, unknown>, fallback: string): Promise<{ text: string; source: 'llm' | 'rules' }> {
    const out = await this.complete(
      'Explici personalului unui stand de mâncare, în română, într-o singură propoziție de cel mult 25 de cuvinte, de ce o comandă va fi gata în timpul estimat. Fără cifre inventate: folosește doar datele primite.',
      JSON.stringify(context),
      120,
    );
    return out ? { text: out, source: 'llm' } : { text: fallback, source: 'rules' };
  }
}
