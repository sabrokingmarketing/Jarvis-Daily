// Plain text of today's brief, for the Siri "Speak Text" Shortcut.
import { getBrief } from '../_lib/brief.mjs';

export default async function handler(req, res) {
  const b = await getBrief();
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Jarvis-Brief', `${b.fresh ? 'fresh' : 'stand-in'} today=${b.today} stored=${b.storedDate} connected=${b.connected}`);
  res.status(200).send(b.text);
}
