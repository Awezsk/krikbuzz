import { useEffect, useState } from 'react';
import { api } from './api';

type Data = { innings: number; summary: string; highlights: string[] };

export function Summary({ refresh }: { refresh: string }) {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    api<{ summary: Data | null }>('/matches/demo/summary')
      .then((d) => setData(d.summary))
      .catch(() => {});
  }, [refresh]);

  if (!data) return null;
  return (
    <details open>
      <summary>Innings {data.innings} summary</summary>
      <p>{data.summary}</p>
      <ul>{data.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
    </details>
  );
}