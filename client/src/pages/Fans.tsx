import { type FormEvent, useState } from 'react';
import { authed } from '../api';

export function Ask() {
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setReply('');
    try {
      setReply((await authed<{ answer: string }>('/matches/demo/ask', { question })).answer);
    } catch (err) {
      setReply(err instanceof Error ? err.message : 'Request failed');
    }
    setBusy(false);
  }

  return (
    <section className="rounded-2xl bg-turf p-5">
      <h1 className="text-2xl font-bold">Ask the Match</h1>
      <p className="text-mist">Questions about the score, wickets and overs.</p>
      <div className="my-4 flex flex-wrap gap-2">
        {['Who is the top scorer?', 'What is the current run rate?', 'What happened in the previous over?'].map((q) => (
          <button key={q} type="button" onClick={() => setQuestion(q)} className="rounded-full border border-white/20 px-3 py-2 text-sm">{q}</button>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={ask}>
        <input aria-label="Your question" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} required
          className="min-w-0 flex-1 rounded-lg border border-white/20 bg-pitch p-3" />
        <button disabled={busy} className="rounded-lg bg-lime px-5 py-3 font-semibold text-pitch disabled:opacity-50">Ask</button>
      </form>
      <p role="status" className="mt-4 text-lg">{busy ? 'Checking the match…' : reply}</p>
    </section>
  );
}