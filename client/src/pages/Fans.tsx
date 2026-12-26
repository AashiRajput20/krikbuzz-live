import { type FormEvent, useState } from 'react';
import { EmptyState } from '../components/ui';

type Props = { empty: boolean; notify: (text: string) => void };
const card = 'rounded-2xl bg-turf p-5';
const input = 'min-w-0 flex-1 rounded-lg border border-white/20 bg-pitch p-3';
const button = 'rounded-lg bg-lime px-5 py-3 font-semibold text-pitch disabled:opacity-50';


export function Ask({ notify }: Props) {
  const [question, setQuestion] = useState('');
  return (
    <section className={card}>
      <h1 className="text-2xl font-bold">Ask the Match</h1>
      <p className="text-mist">Questions about the score, wickets and overs.</p>
      <div className="my-4 flex flex-wrap gap-2">
        {['Who is the top scorer?', 'What is the current run rate?', 'Who bowled the last delivery?'].map((q) => (
          <button key={q} type="button" onClick={() => setQuestion(q)} className="rounded-full border border-white/20 px-3 py-2 text-sm">{q}</button>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); notify('No answer yet. Ask the Match arrives in Phase 8.'); }}>
        <input aria-label="Your question" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} required className={input} />
        <button className={button}>Ask</button>
      </form>
    </section>
  );
}