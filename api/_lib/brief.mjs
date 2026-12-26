// Shared: read today's brief from Vercel Global Config, or make a short stand-in line.
// The daily routine writes {"date":"YYYY-MM-DD","text":"..."} to item "brief" in store "jarvis-brief".
// Needs the store's connection string in GLOBAL_CONFIG or EDGE_CONFIG (added by Vercel when
// the store is connected to this project under Storage).
import { createHash } from 'node:crypto';

const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
  'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth',
  'nineteenth', 'twentieth', 'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth',
  'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];

export function todayInSA(now = new Date()) {
  const tz = 'Africa/Johannesburg';
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now).map((x) => [x.type, x.value])
  );
  const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'long' }).format(now);
  const month = new Intl.DateTimeFormat('en-GB', { timeZone: tz, month: 'long' }).format(now);
  return { iso: `${p.year}-${p.month}-${p.day}`, weekday, day: Number(p.day), month };
}

function standIn(t) {
  const opening = `Good morning, sir. It's ${t.weekday}, the ${ORD[t.day]} of ${t.month}.`;
  if (t.weekday === 'Saturday' || t.weekday === 'Sunday') {
    return `${opening} It's the weekend, so there's no full brief today. Enjoy a slower start, and I'll be back with your day on Monday morning.`;
  }
  return `${opening} Today's brief hasn't come through yet, so please check your calendar in the app. I'll look into what held it up.`;
}

function itemUrl() {
  const conn = process.env.GLOBAL_CONFIG || process.env.EDGE_CONFIG;
  if (!conn) return null;
  const u = new URL(conn);
  const id = u.pathname.replace(/^\//, '');
  return `${u.origin}/${id}/item/brief?token=${u.searchParams.get('token')}`;
}

export async function getBrief() {
  const t = todayInSA();
  let stored = null;
  const url = itemUrl();
  if (url) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (r.ok) stored = await r.json();
    } catch (e) { /* fall through to the stand-in line */ }
  }
  const fresh = stored && stored.date === t.iso && typeof stored.text === 'string' && stored.text.trim();
  const text = fresh ? stored.text.trim().slice(0, 4500) : standIn(t);
  const hash = createHash('sha256').update(text).digest('hex').slice(0, 16);
  return { text, hash, fresh: Boolean(fresh), today: t.iso, storedDate: stored?.date ?? null, connected: Boolean(url) };
}
