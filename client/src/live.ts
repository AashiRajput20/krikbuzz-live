import { useEffect, useState } from 'react';
import type { Match } from './data';
import { formatOvers } from './score';

export type BallEvent = {
  type: 'ball'; seq: number; inningsNumber: number; overNumber: number; ballNumber: number;
  strikerId: string; nonStrikerId: string; bowlerId: string;
  strikerName: string; nonStrikerName: string; bowlerName: string;
  runsOffBat: number; extraType: string; extraRuns: number; isLegal: boolean;
  wicketType: string | null; dismissedId: string | null;
  battingTeam: { name: string; code: string }; commentary: string; maxOvers: number; target: number | null;
};

const total = (b: BallEvent) => b.runsOffBat + b.extraRuns;
const sum = (balls: BallEvent[], value: (b: BallEvent) => number) => balls.reduce((n, b) => n + value(b), 0);

/** Builds the scoreboard from the current innings. */
export function toMatch(events: BallEvent[]): Match {
  const last = events[events.length - 1];
  const legal = events.filter((b) => b.isLegal).length;

  // Who is at each end after the latest ball
  let ends = [{ id: last.strikerId, name: last.strikerName }, { id: last.nonStrikerId, name: last.nonStrikerName }];
  const penalty = last.extraType === 'WIDE' || last.extraType === 'NO_BALL' ? 1 : 0;
  const swaps = ((total(last) - penalty) % 2) + (last.isLegal && legal % 6 === 0 ? 1 : 0);
  if (swaps % 2 === 1) ends = [ends[1], ends[0]];

  const batters = ends.map(({ id, name }, i) => {
    const faced = events.filter((b) => b.strikerId === id);
    const out = events.some((b) => b.dismissedId === id);
    return {
      role: i === 0 ? 'Striker' : 'Non-striker',
      name: out ? 'New batter' : name,
      runs: out ? 0 : sum(faced, (b) => b.runsOffBat),
      balls: out ? 0 : faced.filter((b) => b.extraType !== 'WIDE').length,
    };
  });

  const bowled = events.filter((b) => b.bowlerId === last.bowlerId);
  const conceded = sum(bowled, (b) => (b.extraType === 'BYE' || b.extraType === 'LEG_BYE' ? 0 : total(b)));
  const taken = bowled.filter((b) => b.wicketType && b.wicketType !== 'RUN_OUT').length;
  const stand = events.slice(events.map((b) => !!b.wicketType).lastIndexOf(true) + 1);

  return {
    status: `Innings ${last.inningsNumber}`,
    batting: { ...last.battingTeam, runs: sum(events, total), wickets: events.filter((b) => b.wicketType).length, legalBalls: legal },
    maxBalls: last.maxOvers * 6,
    target: last.target,
    batters,
    bowler: { name: last.bowlerName, figures: `${taken}/${conceded}`, overs: formatOvers(bowled.filter((b) => b.isLegal).length) },
    partnership: { runs: sum(stand, total), balls: stand.filter((b) => b.isLegal).length },
    balls: [...events].reverse().map((b) => ({
      seq: b.seq,
      over: `${b.overNumber}.${b.ballNumber}`,
      result: b.wicketType ? 'W' : b.extraType === 'WIDE' ? 'Wd' : b.extraType === 'NO_BALL' ? 'Nb' : String(total(b)),
      text: b.commentary,
    })),
  };
}

export type Status = 'connecting' | 'live' | 'reconnecting';

export function useLiveMatch(attempt: number) {
  const [events, setEvents] = useState<BallEvent[]>([]);
  const [status, setStatus] = useState<Status>('connecting');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let socket: WebSocket;
    let timer: number;
    let lastSeq: number | null = null;
    let delay = 500;
    let stopped = false;

    function connect() {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
      const since = lastSeq === null ? '' : `&since=${lastSeq}`;
      socket = new WebSocket(`${protocol}://${location.host}/ws?matchId=demo${since}`);
      socket.onopen = () => {
        delay = 500;
        setStatus('live');
      };
      socket.onmessage = ({ data }) => {
        const message = JSON.parse(data);
        if (message.type === 'ready') return setReady(true);
        const ball = message as BallEvent;
        if (lastSeq !== null && ball.seq <= lastSeq) return; // duplicate
        lastSeq = ball.seq;
        setEvents((old) => (old[0]?.inningsNumber === ball.inningsNumber ? [...old, ball] : [ball]));
      };
      socket.onclose = () => {
        if (stopped) return;
        setStatus('reconnecting');
        timer = window.setTimeout(connect, delay + Math.random() * 300);
        delay = Math.min(delay * 2, 10_000);
      };
    }

    setStatus('connecting');
    setEvents([]);
    setReady(false);
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socket.close();
    };
  }, [attempt]);

  return { match: events.length ? toMatch(events) : null, status, ready };
}