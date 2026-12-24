// Jarvis spoken brief as MP3, made with ElevenLabs text to speech.
// Reads today's brief text from /b/<token>.txt and turns it into speech.
// Needs ELEVENLABS_API_KEY in Vercel's environment variables (never commit the key).
// Optional: ELEVENLABS_VOICE_ID (another voice) and ELEVENLABS_MODEL (default eleven_v3).

const TOKEN = 'auoigXO0ciyVz5X4hZ4FjxhT';
const DEFAULT_VOICE = 'onwK4e9ZLuTAKqWW03F9'; // "Daniel", ElevenLabs' built-in deep British male voice
const FALLBACK_MODEL = 'eleven_multilingual_v2';

export default async function handler(req, res) {
  const key = process.env.ELEVENLABS_API_KEY || process.env.elevenlabsapi;
  if (!key) {
    res.status(500).setHeader('Content-Type', 'text/plain');
    res.send('Missing ELEVENLABS_API_KEY');
    return;
  }

  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const briefRes = await fetch(`https://${host}/b/${TOKEN}.txt`, { cache: 'no-store' });
  if (!briefRes.ok) {
    res.status(502).setHeader('Content-Type', 'text/plain');
    res.send('Could not read the brief text');
    return;
  }
  const text = (await briefRes.text()).trim().slice(0, 4500);

  const voices = [...new Set([process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE, DEFAULT_VOICE])];
  const models = [...new Set([process.env.ELEVENLABS_MODEL || 'eleven_v3', FALLBACK_MODEL])];

  let lastError = '';
  for (const voice of voices) {
    for (const model of models) {
      const r = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
          body: JSON.stringify({ text, model_id: model }),
        }
      );
      if (r.ok) {
        const audio = Buffer.from(await r.arrayBuffer());
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Disposition', 'inline; filename="jarvis-brief.mp3"');
        // Cached on Vercel's CDN for an hour (and cleared by each deploy), so replays cost nothing and a new day's text is always picked up.
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.setHeader('X-Jarvis-Voice', `${voice} ${model}`);
        res.status(200).send(audio);
        return;
      }
      lastError = `${voice}/${model}: ${r.status} ${(await r.text()).slice(0, 300)}`;
      // A bad key or no credit won't be fixed by trying another voice or model.
      if (r.status === 401 || r.status === 402) break;
    }
  }
  res.status(502).setHeader('Content-Type', 'text/plain');
  res.send(`ElevenLabs failed. ${lastError}`);
}
