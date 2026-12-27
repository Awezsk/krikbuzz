import { useEffect, useState } from 'react';
import { api, type Ball, type Chat, type Session } from './api';

type Auth = { session: Session | null; onLogin: (s: Session) => void };
const message = (e: unknown) => (e as Error).message;

function Login({ onLogin }: Pick<Auth, 'onLogin'>) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.currentTarget));
      setBusy(true);
      setError('');
      try {
        onLogin(await api<Session>(`/auth/${signup ? 'signup' : 'login'}`, body));
      } catch (err) {
        setError(message(err));
      }
      setBusy(false);
    }}>
      <h2>{signup ? 'Create an account' : 'Log in to join in'}</h2>
      {signup && <label>Name<input name="name" required maxLength={40} autoComplete="name" /></label>}
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password<input name="password" type="password" required minLength={8}
        autoComplete={signup ? 'new-password' : 'current-password'} /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}</button>
      <button type="button" className="link" onClick={() => setSignup(!signup)}>
        {signup ? 'I already have an account' : 'Create an account'}
      </button>
    </form>
  );
}

// One text box with a send button, used by chat and ask.
function Send({ label, button, onSend }: { label: string; button: string; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      setError('');
      try {
        await onSend(text.trim());
        setText('');
      } catch (err) {
        setError(message(err));
      }
      setBusy(false);
    }}>
      <div className="row">
        <input aria-label={label} placeholder={label} value={text} maxLength={200}
          onChange={(e) => setText(e.target.value)} />
        <button className="primary" disabled={busy || !text.trim()}>{button}</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}

export function Feed({ balls }: { balls: Ball[] }) {
  if (!balls.length) return <p>Waiting for the first ball.</p>;
  return (
    <ol className="feed">
      {balls.slice(-60).reverse().map((b) => {
        const mark = b.wicket ? 'W' : b.extra_type === 'wide' ? 'Wd'
          : b.extra_type === 'noball' ? 'Nb' : String(b.runs_bat);
        return (
          <li key={b.seq}>
            <span className={`dot ${b.wicket ? 'out' : b.runs_bat >= 4 ? 'big' : ''}`}>{mark}</span>
            <div>
              <strong>{b.over_no - 1}.{b.ball_no} {b.bowler} to {b.batter}</strong>
              <p>{b.commentary ?? 'Commentary coming…'}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

type Over = { innings: number; over: number };
type Row = { rank: number; userId: number; name: string; points: number };

export function Predict({ overKey, session, onLogin }: Auth & { overKey: string }) {
  const [open, setOpen] = useState<Over | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    api<Over>('/matches/demo/predictions/open').then(setOpen).catch((e) => setNote(message(e)));
    api<{ leaderboard: Row[] }>('/matches/demo/leaderboard')
      .then((d) => setRows(d.leaderboard)).catch((e) => setNote(message(e)));
  }, [overKey]);

  async function predict(bucket: string) {
    try {
      const { innings, over } = open!;
      await api('/matches/demo/predictions', { innings, over, bucket }, session!.token);
      setNote(`Saved: ${bucket} runs in over ${over}.`);
    } catch (e) {
      setNote(message(e));
    }
  }

  return (
    <>
      {!session ? <Login onLogin={onLogin} /> : !open ? <p>Loading the next over…</p> : (
        <>
          <h2>Runs in over {open.over}, innings {open.innings}?</h2>
          <div className="row">
            {['0-5', '6-10', '11+'].map((b) => (
              <button key={b} className="bucket" onClick={() => predict(b)}>{b}</button>
            ))}
          </div>
        </>
      )}
      <p role="status">{note}</p>
      <h2>Leaderboard</h2>
      {!rows ? <p>Loading…</p> : !rows.length ? <p>No points yet. Predict an over to get on the board.</p> : (
        <table><tbody>
          {rows.map((r) => <tr key={r.userId}><td>{r.rank}</td><td>{r.name}</td><td>{r.points} pts</td></tr>)}
        </tbody></table>
      )}
    </>
  );
}

export function ChatPanel({ chat, session, onLogin }: Auth & { chat: Chat[] }) {
  return (
    <>
      {session ? (
        <Send label="Message the fans" button="Send"
          onSend={(text) => api('/matches/demo/chat', { text }, session.token).then(() => {})} />
      ) : <Login onLogin={onLogin} />}
      {!chat.length && <p>No messages yet. Start the conversation.</p>}
      <ul className="chat">
        {[...chat].reverse().map((m) => <li key={m.id}><strong>{m.name}</strong> {m.text}</li>)}
      </ul>
    </>
  );
}

export function Ask({ session, onLogin }: Auth) {
  const [log, setLog] = useState<{ q: string; a: string }[]>([]);
  const [note, setNote] = useState('');
  if (!session) return <Login onLogin={onLogin} />;

  async function ask(question: string) {
    const { answer } = await api<{ answer: string }>('/matches/demo/ask', { question }, session!.token);
    setLog((old) => [{ q: question, a: answer }, ...old]);
  }

  // Voice input uses the browser's speech recognition, where it has one.
  const Speech = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
  function listen() {
    const speech = new Speech();
    speech.lang = 'en-IN';
    speech.onresult = (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      setNote('');
      ask(e.results[0][0].transcript).catch((err) => setNote(message(err)));
    };
    speech.onerror = () => setNote('Could not hear you. Allow the microphone and try again.');
    speech.start();
    setNote('Listening…');
  }

  return (
    <>
      <Send label="Who is the top scorer?" button="Ask" onSend={ask} />
      {Speech && <button type="button" className="bucket" onClick={listen}>🎤 Ask by voice</button>}
      <p role="status">{note}</p>
      <ul className="chat" aria-live="polite">
        {log.map((x, i) => <li key={log.length - i}><strong>{x.q}</strong><br />{x.a}</li>)}
      </ul>
    </>
  );
}