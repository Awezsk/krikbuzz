import 'dotenv/config';

const BASE_URL = process.env.LLM_BASE_URL ?? 'https://api.groq.com/openai/v1';
const MODEL = process.env.LLM_MODEL ?? 'openai/gpt-oss-20b';

export async function askLlm(
  system: string,
  user: string,
  timeoutMs = 3000,
  maxTokens = 500
): Promise<string> {
  if (!process.env.LLM_API_KEY) throw new Error('LLM_API_KEY is not set');
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      reasoning_effort: 'low',
      max_completion_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`LLM request failed with status ${res.status}`);
  const data = (await res.json()) as any;
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('LLM returned no text');
  return text;
}