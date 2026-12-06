import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const sports = new Set(['americanfootball_nfl', 'basketball_nba', 'baseball_mlb', 'icehockey_nhl']);
const files = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['public/style.css', 'text/css; charset=utf-8'],
  '/calculations.js': ['lib/calculations.js', 'text/javascript; charset=utf-8']
};

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(data));
}

export function createServer({ apiKey = process.env.ODDS_API_KEY, fetchImpl = fetch } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
    if (url.pathname === '/api/odds') {
      // Avoid cross-site requests consuming the owner's API quota.
      if (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(req.headers['sec-fetch-site'])) {
        return json(res, 403, { error: 'Cross-site requests are not allowed.' });
      }
      const sport = url.searchParams.get('sport');
      if (!sports.has(sport)) return json(res, 400, { error: 'Choose a supported league.' });
      if (!apiKey) return json(res, 503, { error: 'Set ODDS_API_KEY on the server to load odds.' });
      const upstream = new URL(`https://api.the-odds-api.com/v4/sports/${sport}/odds`);
      upstream.search = new URLSearchParams({ apiKey, regions: 'us', markets: 'h2h', oddsFormat: 'decimal', dateFormat: 'iso' });
      try {
        const response = await fetchImpl(upstream, { signal: AbortSignal.timeout(10000) });
        if (!response.ok) return json(res, 502, { error: `Odds provider returned HTTP ${response.status}. Check your key, quota, and league availability.` });
        const events = await response.json();
        if (!Array.isArray(events)) return json(res, 502, { error: 'Odds provider returned an unexpected response.' });
        return json(res, 200, { events, remaining: response.headers.get('x-requests-remaining'), fetchedAt: new Date().toISOString() });
      } catch {
        return json(res, 502, { error: 'Could not reach the odds provider or read its response.' });
      }
    }
    const file = files[url.pathname];
    if (!file) return json(res, 404, { error: 'Not found.' });
    try {
      const content = await readFile(path.join(root, file[0]));
      res.writeHead(200, { 'Content-Type': file[1], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
      res.end(content);
    } catch {
      json(res, 500, { error: 'Could not load application file.' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}`));
}
