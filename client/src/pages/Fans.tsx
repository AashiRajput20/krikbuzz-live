import { type FormEvent, useState } from 'react';
import { EmptyState } from '../components/ui';

type Props = { empty: boolean; notify: (text: string) => void };
const card = 'rounded-2xl bg-turf p-5';
const input = 'min-w-0 flex-1 rounded-lg border border-white/20 bg-pitch p-3';
const button = 'rounded-lg bg-lime px-5 py-3 font-semibold text-pitch disabled:opacity-50';

export function Predict({ notify }: Props) {
  const [choice, setChoice] = useState('');
  return (
    <form className={card} onSubmit={(e) => { e.preventDefault(); notify('Not saved. Predictions arrive in Phase 6.'); }}>
      <h1 className="text-2xl font-bold">Predict over 16</h1>
      <p className="text-mist">Correct earns 10 points, one bucket away earns 3.</p>
      <fieldset className="my-4 grid grid-cols-3 gap-2">
        <legend className="mb-2">How many runs will it bring?</legend>
        {['0-5', '6-10', '11+'].map((b) => (
          <label key={b} className="cursor-pointer rounded-xl border border-white/20 py-5 text-center text-xl font-bold has-checked:border-lime has-checked:bg-lime has-checked:text-pitch has-focus-visible:outline-2">
            <input type="radio" name="bucket" value={b} checked={choice === b} onChange={() => setChoice(b)} className="sr-only" />
            {b}
          </label>
        ))}
      </fieldset>
      <button className={button} disabled={!choice}>Lock prediction</button>
    </form>
  );
}

export function Leaderboard({ empty }: Props) {
  if (empty) return <EmptyState text="No points yet. Make a prediction to join the board." />;
  const rows = [['Sample Fan A', 46], ['Sample Fan B', 33], ['Sample Fan C', 26]];
  return (
    <section className={card}>
      <h1 className="mb-3 text-2xl font-bold">Leaderboard</h1>
      <table className="w-full text-left">
        <thead className="text-mist"><tr><th className="py-2">Rank</th><th>Fan</th><th className="text-right">Points</th></tr></thead>
        <tbody>
          {rows.map(([name, points], i) => (
            <tr key={name} className="border-t border-white/10"><td className="py-3">{i + 1}</td><td>{name}</td><td className="text-right font-bold">{points}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Chat({ empty, notify }: Props) {
  const [text, setText] = useState('');
  function send(e: FormEvent) {
    e.preventDefault();
    notify('Not sent. Chat arrives in Phase 7.');
  }
  return (
    <section className={card}>
      <h1 className="mb-3 text-2xl font-bold">Fan chat</h1>
      {empty ? <EmptyState text="No messages yet. Start the conversation." /> : (
        <ul className="space-y-3">
          <li><strong>Sample Fan A</strong> <span className="text-sm text-mist">7:42 pm</span><p>What a six!</p></li>
          <li><strong>Sample Fan B</strong> <span className="text-sm text-mist">7:43 pm</span><p>This chase is on.</p></li>
        </ul>
      )}
      <form onSubmit={send} className="mt-4 flex gap-2">
        <input aria-label="Message" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} required placeholder="Say something" className={input} />
        <button className={button}>Send</button>
      </form>
      <p className="mt-1 text-right text-sm text-mist">{text.length}/500</p>
    </section>
  );
}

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