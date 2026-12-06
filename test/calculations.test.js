import { test } from 'node:test';
import assert from 'node:assert/strict';
import { americanToDecimal, evaluate, validBooks, consensus, parlayProbability } from '../lib/calculations.js';

test('American odds, expected profit and ROI', () => {
  assert.equal(americanToDecimal(150), 2.5);
  assert.equal(americanToDecimal(-200), 1.5);
  assert.equal(americanToDecimal(100), 2);
  for (const odds of [0, -99, 99, 100.5, NaN]) assert.throws(() => americanToDecimal(odds));
  const result = evaluate(0.55, americanToDecimal(-110), 100);
  assert.ok(Math.abs(result.roi - 0.05) < 1e-12);
  assert.ok(Math.abs(result.profit - 5) < 1e-10);
  assert.ok(Math.abs(result.breakEven - 11 / 21) < 1e-12);
  assert.throws(() => evaluate(1.01, 2, 100));
  assert.throws(() => evaluate(0.5, 2, 0));
});

test('parlay chance multiplies independent leg probabilities', () => {
  assert.equal(parlayProbability([0.5, 0.5]), 0.25);
  assert.ok(Math.abs(parlayProbability([0.8, 0.6, 0.5]) - 0.24) < 1e-12);
  assert.equal(parlayProbability([0, 1]), 0);
  assert.equal(parlayProbability([1, 1]), 1);
});

test('parlay chance rejects missing and invalid leg probabilities', () => {
  for (const probabilities of [[], [0.5], [0.5, NaN], [0.5, -0.01], [0.5, 1.01], [0.5, Infinity]]) {
    assert.throws(() => parlayProbability(probabilities));
  }
});

const book = (key, home, away) => ({
  key, title: key, markets: [{ key: 'h2h', outcomes: [{ name: 'Home', price: home }, { name: 'Away', price: away }] }]
});
test('de-vig complete markets and exclude the offered book', () => {
  const event = { home_team: 'Home', away_team: 'Away', bookmakers: [book('a', 1.5, 3), book('b', 2, 2), book('c', 2, 2)] };
  const books = validBooks(event);
  assert.equal(books.length, 3);
  assert.ok(Math.abs(books[0].probabilities.Home - 2 / 3) < 1e-12);
  assert.equal(consensus(books, 'Home', 'a').probability, 0.5);
  assert.equal(consensus(books.slice(0, 2), 'Home', 'a'), null);
  assert.equal(consensus(books.slice(0, 2), 'Home', '__outside__').count, 2);
});
test('skip incomplete, invalid, and three-outcome markets', () => {
  const invalid = book('invalid', 1, 2);
  const draw = book('draw', 2, 2);
  draw.markets[0].outcomes.push({ name: 'Draw', price: 3 });
  const incomplete = book('missing', 2, 2);
  incomplete.markets[0].outcomes.pop();
  assert.deepEqual(validBooks({ home_team: 'Home', away_team: 'Away', bookmakers: [invalid, draw, incomplete] }), []);
});
