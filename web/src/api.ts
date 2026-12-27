export type Ball = {
  seq: number; cycle: number; innings: number; over_no: number; ball_no: number;
  batter: string; bowler: string; runs_bat: number; extras: number;
  extra_type: 'wide' | 'noball' | null; wicket: boolean; commentary: string | null;
};
export type Chat = { id: number; name: string; text: string };
export type Session = { token: string; user: { id: number; name: string } };

export async function api<T>(path: string, body?: object, token?: string): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) window.dispatchEvent(new Event('logout'));
  if (!res.ok) throw new Error(data.error ?? 'Cannot reach the server. Try again.');
  return data as T;
}