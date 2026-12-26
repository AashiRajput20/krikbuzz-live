// k6 load test: k6 run -e VUS=500 load/ws.js
import ws from 'k6/ws';
import { check } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const delay = new Trend('ball_delay_ms', true);
const balls = new Counter('balls_received');
const gaps = new Counter('sequence_gaps');
const vus = Number(__ENV.VUS || 50);
const url = __ENV.URL || 'ws://localhost:4000/ws?matchId=demo';

export const options = {
  scenarios: { fans: { executor: 'per-vu-iterations', vus, iterations: 1, maxDuration: '3m' } },
  thresholds: { ball_delay_ms: ['p(95)<1000'], sequence_gaps: ['count<1'], checks: ['rate>0.99'] },
};

export default function () {
  const res = ws.connect(url, {}, (socket) => {
    let last = 0;
    let live = false;
    socket.on('message', (data) => {
      const m = JSON.parse(data);
      if (m.type === 'ready') live = true;
      if (m.type !== 'ball') return;
      if (last && m.seq !== last + 1) gaps.add(1);
      last = m.seq;
      // Delay from the database write to arrival. Replayed balls do not count.
      if (live) {
        balls.add(1);
        delay.add(Date.now() - new Date(m.createdAt).getTime());
      }
    });
    socket.setTimeout(() => socket.close(), 45000);
  });
  check(res, { connected: (r) => r && r.status === 101 });
}