import { useEffect, useState } from 'react';
import { api, type Ball, type Chat } from './api';

// Enough to cover a whole match cycle, so the score can be counted here.
const KEEP = 300;

function savedBalls(): Ball[] {
  try {
    return JSON.parse(localStorage.getItem('balls') ?? '[]');
  } catch {
    return [];
  }
}

export function useLive() {
  const [balls, setBalls] = useState<Ball[]>(savedBalls);
  const [chat, setChat] = useState<Chat[]>([]);
  const [status, setStatus] = useState<'loading' | 'live' | 'reconnecting' | 'error'>('loading');

  // Changed: save the balls, so the score is there when offline.
  useEffect(() => {
    try {
      if (balls.length) localStorage.setItem('balls', JSON.stringify(balls));
    } catch {
      // Storage is full or blocked. The live feed still works.
    }
  }, [balls]);

  useEffect(() => {
    let ws: WebSocket | undefined;
    let timer = 0;
    let stopped = false;
    let last: number | null = null;

    const addChat = (items: Chat[]) =>
      setChat((old) => {
        const byId = new Map([...old, ...items].map((m) => [m.id, m]));
        return [...byId.values()].sort((a, b) => a.id - b.id).slice(-50);
      });

    const retry = () => {
      if (!stopped) timer = window.setTimeout(connect, 1000 + Math.random() * 3000);
    };

    async function connect() {
      try {
        if (last === null) {
          const card = await api<{ lastSeq: number }>('/matches/demo/scorecard');
          // Changed: continue from the last saved ball, so none appear twice.
          last = Math.max(savedBalls().at(-1)?.seq ?? 0, card.lastSeq - KEEP);
        }
      } catch {
        setStatus('error');
        return retry();
      }
      if (stopped) return;
      const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${scheme}://${location.host}/ws?matchId=demo&since=${last}`);
      ws.onopen = () => {
        setStatus('live');
        api<{ messages: Chat[] }>('/matches/demo/chat').then((d) => addChat(d.messages)).catch(() => {});
      };
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'ball' && msg.seq > last!) {
          last = msg.seq;
          setBalls((old) => [...old, msg as Ball].slice(-KEEP));
        } else if (msg.type === 'commentary') {
          setBalls((old) => old.map((b) => (b.seq === msg.seq ? { ...b, commentary: msg.text } : b)));
        } else if (msg.type === 'chat') addChat([msg]);
      };
      ws.onclose = () => {
        if (stopped) return;
        setStatus('reconnecting');
        retry();
      };
    }

    void connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, []);

  return { balls, chat, status };
}