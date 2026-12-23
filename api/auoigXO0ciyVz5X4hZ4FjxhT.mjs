// Jarvis spoken brief as MP3, made with Google Cloud Text-to-Speech.
// Reads today's brief text from /b/<token>.txt and turns it into speech.
// Needs the GOOGLE_TTS_API_KEY environment variable in Vercel (never commit the key).
// Optional: TTS_VOICE to try another voice (default en-GB-Chirp3-HD-Charon).

const TOKEN = 'auoigXO0ciyVz5X4hZ4FjxhT';
const FALLBACK_VOICE = 'en-GB-Neural2-B';

export default async function handler(req, res) {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) {
    res.status(500).setHeader('Content-Type', 'text/plain');
    res.send('Missing GOOGLE_TTS_API_KEY');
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

  const voices = [process.env.TTS_VOICE || 'en-GB-Chirp3-HD-Charon', FALLBACK_VOICE];
  let lastError = '';
  for (const name of voices) {
    const g = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode: 'en-GB', name },
        audioConfig: { audioEncoding: 'MP3', speakingRate: 0.95 },
      }),
    });
    if (g.ok) {
      const { audioContent } = await g.json();
      const audio = Buffer.from(audioContent, 'base64');
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Disposition', 'inline; filename="jarvis-brief.mp3"');
      // Cached on Vercel's CDN until the next deploy, so each day's brief is only made once.
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=86400');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('X-Jarvis-Voice', name);
      res.status(200).send(audio);
      return;
    }
    lastError = `${name}: ${g.status} ${(await g.text()).slice(0, 300)}`;
  }
  res.status(502).setHeader('Content-Type', 'text/plain');
  res.send(`Text-to-Speech failed. ${lastError}`);
}
