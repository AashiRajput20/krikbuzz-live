/** Returns the model's JSON reply, or 'blocked' when Gemini refuses the input. Throws if unavailable. */
export async function askGemini(system: string, input: string, fetcher: typeof fetch = fetch): Promise<unknown> {
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const res = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: input }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data: any = await res.json();
  if (data.promptFeedback?.blockReason) return 'blocked';
  return JSON.parse(data.candidates[0].content.parts.map((p: { text?: string }) => p.text ?? '').join(''));
}