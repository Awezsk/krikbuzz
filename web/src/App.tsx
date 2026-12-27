import { useEffect, useState } from 'react';
import type { Ball, Session } from './api';
import { Ask, ChatPanel, Feed, Predict } from './Panels';
import { useLive } from './useLive';
import { Summary } from './Summary';

const TEAMS = ['Mumbai Mavericks', 'Chennai Chargers'];
const TABS = ['Feed', 'Predict', 'Chat', 'Ask'] as const;

function score(balls: Ball[]) {
  const runs = balls.reduce((n, b) => n + b.runs_bat + b.extras, 0);
  const wickets = balls.filter((b) => b.wicket).length;
  const legal = balls.filter((b) => !b.extra_type).length;
  return {
    runs, wickets,
    overs: `${Math.floor(legal / 6)}.${legal % 6}`,
    rate: legal ? ((runs * 6) / legal).toFixed(2) : '0.00',
  };
}

function stored(): Session | null {
  try {
    return JSON.parse(localStorage.getItem('session') ?? 'null');
  } catch {
    return null;
  }
}

export default function App() {
  const { balls, chat, status } = useLive();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Feed');
  const [session, setSession] = useState(stored);

  const onLogin = (s: Session) => {
    localStorage.setItem('session', JSON.stringify(s));
    setSession(s);
  };
  const logout = () => {
    localStorage.removeItem('session');
    setSession(null);
  };
  useEffect(() => {
    window.addEventListener('logout', logout);
    return () => window.removeEventListener('logout', logout);
  }, []);

  const last = balls.at(-1);
  const cycle = balls.filter((b) => b.cycle === last?.cycle);
  const innings = last?.innings ?? 1;
  const card = score(cycle.filter((b) => b.innings === innings));
  const target = innings === 2 ? score(cycle.filter((b) => b.innings === 1)).runs + 1 : null;
  const thisOver = cycle.filter((b) => b.innings === innings && b.over_no === last?.over_no);

  return (
    <main>
      <header>
        <div className="top">
          <h1>Krikbuzz Live</h1>
          {session && <button className="link" onClick={logout}>Log out {session.user.name}</button>}
        </div>
        <p role="status" className="status">
          {status === 'live' ? 'Live' : status === 'loading' ? 'Loading the match…'
            : status === 'error' ? balls.length ? 'Offline. Showing the last saved score.' : 'Cannot reach the server. Retrying…' : 'Reconnecting…'}
        </p>
        <div aria-live="polite" aria-atomic="true">
          <p>{TEAMS[innings - 1]}</p>
          <p className="score">{card.runs}/{card.wickets}</p>
          <p>{card.overs} overs, run rate {card.rate}{target ? `, target ${target}` : ''}</p>
        </div>
        <div className="over" aria-label="This over">
          {thisOver.map((b) => (
            <span key={b.seq} className={b.wicket ? 'out' : ''}>
              {b.wicket ? 'W' : b.runs_bat + b.extras}
            </span>
          ))}
        </div>
      </header>

      <nav aria-label="Match sections">
        {TABS.map((t) => (
          <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>

      <section>
        {tab === 'Feed' && (
          <>
            <Summary refresh={`${last?.cycle}-${innings}-${last?.over_no}`} />
            <Feed balls={balls} />
          </>
        )}
        {tab === 'Predict' && (
          <Predict overKey={`${last?.cycle}-${innings}-${last?.over_no}`} session={session} onLogin={onLogin} />
        )}
        {tab === 'Chat' && <ChatPanel chat={chat} session={session} onLogin={onLogin} />}
        {tab === 'Ask' && <Ask session={session} onLogin={onLogin} />}
      </section>
    </main>
  );
}