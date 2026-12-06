import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.js';

async function withServer(options, fn) {
  const server = createServer(options);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test('serves app and rejects missing keys and invalid leagues', async () => {
  await withServer({ apiKey: '' }, async base => {
    assert.equal((await fetch(base)).status, 200);
    assert.equal((await fetch(`${base}/api/odds?sport=bad`)).status, 400);
    const response = await fetch(`${base}/api/odds?sport=basketball_nba`);
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /ODDS_API_KEY/);
    assert.equal((await fetch(`${base}/api/odds?sport=basketball_nba`, { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  });
});
test('requests one US moneyline market without exposing the key', async () => {
  let requested;
  await withServer({
    apiKey: 'secret',
    fetchImpl: async url => {
      requested = url;
      return new Response(JSON.stringify([{ id: 'game' }]), { headers: { 'x-requests-remaining': '42' } });
    }
  }, async base => {
    const response = await fetch(`${base}/api/odds?sport=basketball_nba`);
    const text = await response.text();
    assert.equal(response.status, 200);
    assert.equal(JSON.parse(text).remaining, '42');
    assert.ok(!text.includes('secret'));
    assert.equal(requested.pathname, '/v4/sports/basketball_nba/odds');
    assert.equal(requested.searchParams.get('markets'), 'h2h');
    assert.equal(requested.searchParams.get('regions'), 'us');
    assert.equal(requested.searchParams.get('oddsFormat'), 'decimal');
  });
});
test('surfaces provider errors without leaking upstream details', async () => {
  await withServer({ apiKey: 'secret', fetchImpl: async () => new Response('secret', { status: 401 }) }, async base => {
    const response = await fetch(`${base}/api/odds?sport=icehockey_nhl`);
    assert.equal(response.status, 502);
    assert.ok(!(await response.text()).includes('secret'));
  });
});
