import { americanToDecimal, evaluate, validBooks, consensus, parlayProbability } from '/calculations.js';

const $ = id => document.getElementById(id);
let events = [];
const pct = n => `${(n * 100).toFixed(2)}%`;
const dollars = n => `${n < 0 ? '-' : ''}$${Math.abs(n).toFixed(2)}`;
const american = decimal => {
  const value = decimal >= 2 ? (decimal - 1) * 100 : -100 / (decimal - 1);
  return `≈${value > 0 ? '+' : ''}${Math.round(value)}`;
};
const time = value => {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? date.toLocaleString() : 'unknown';
};
function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
function addOption(select, value, text) {
  const option = element('option', text);
  option.value = value;
  select.append(option);
}
function showResult(target, probability, odds, stake, description) {
  const result = evaluate(probability, odds, stake);
  target.replaceChildren(
    element('strong', result.roi > 0 ? 'Positive estimated EV' : result.roi < 0 ? 'Negative estimated EV' : 'Break-even estimated EV'),
    element('div', `Estimated ROI: ${pct(result.roi)} · Expected profit: ${dollars(result.profit)} on ${dollars(stake)}`),
    element('div', `Estimated win probability: ${pct(probability)} · Break-even probability: ${pct(result.breakEven)}`),
    element('div', description, 'muted')
  );
}
function renderGames() {
  const container = $('games');
  container.replaceChildren();
  for (const event of events) {
    const books = validBooks(event);
    const section = element('article', '', 'game');
    section.append(element('h3', `${event.away_team} at ${event.home_team}`), element('p', `Starts ${time(event.commence_time)} · ${books.length} complete books`, 'muted'));
    const tableWrap = element('div', '', 'table-wrap');
    const table = document.createElement('table');
    const head = document.createElement('tr');
    for (const title of ['Selection', 'Book', 'Odds', 'Est. win %', 'Est. ROI', 'References', 'Updated']) head.append(element('th', title));
    const thead = document.createElement('thead');
    thead.append(head);
    const body = document.createElement('tbody');
    let rows = 0;
    for (const book of books) for (const team of [event.away_team, event.home_team]) {
      const estimate = consensus(books, team, book.key);
      if (!estimate) continue;
      const result = evaluate(estimate.probability, book.odds[team], 100);
      const row = document.createElement('tr');
      for (const value of [team, book.title, american(book.odds[team]), pct(estimate.probability)]) row.append(element('td', value));
      row.append(element('td', pct(result.roi), result.roi > 0 ? 'positive' : 'negative'));
      const references = element('td', String(estimate.count));
      references.title = estimate.references.map(ref => `${ref.title}: ${time(ref.updated)}`).join('\n');
      row.append(references, element('td', time(book.updated)));
      body.append(row);
      rows++;
    }
    if (rows) {
      table.append(thead, body);
      tableWrap.append(table);
      section.append(tableWrap);
    } else section.append(element('p', 'Not enough complete books to estimate an offer (at least three required).', 'muted'));
    container.append(section);
  }
}
function selectEvent() {
  const event = events.find(item => item.id === $('event').value);
  $('team').replaceChildren();
  $('book').replaceChildren();
  $('custom-result').replaceChildren();
  if (!event) {
    addOption($('team'), '', 'Select a game');
    addOption($('book'), '', 'Select a game');
    return;
  }
  addOption($('team'), event.away_team, event.away_team);
  addOption($('team'), event.home_team, event.home_team);
  addOption($('book'), '', 'Select the offering book');
  for (const book of validBooks(event)) addOption($('book'), book.key, book.title);
  addOption($('book'), '__outside__', 'Outside reference books');
}
$('event').addEventListener('change', selectEvent);
for (const formId of ['custom-form', 'manual-form']) {
  const result = $(formId === 'custom-form' ? 'custom-result' : 'manual-result');
  $(formId).addEventListener('input', () => result.replaceChildren());
  $(formId).addEventListener('change', () => result.replaceChildren());
}
$('sport').addEventListener('change', () => {
  events = [];
  $('games').replaceChildren();
  $('event').replaceChildren();
  addOption($('event'), '', 'Load odds first');
  selectEvent();
  $('load-status').textContent = 'Load this league to see available games.';
});
$('load-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('load').disabled = true;
  $('sport').disabled = true;
  $('load-status').textContent = 'Loading odds…';
  events = [];
  $('games').replaceChildren();
  $('event').replaceChildren();
  addOption($('event'), '', 'Load odds first');
  selectEvent();
  try {
    const response = await fetch(`/api/odds?sport=${encodeURIComponent($('sport').value)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to load odds.');
    events = data.events.filter(event => Date.parse(event.commence_time) > Date.now() && event.home_team && event.away_team);
    $('event').replaceChildren();
    addOption($('event'), '', 'Select a game');
    for (const event of events) addOption($('event'), event.id, `${event.away_team} at ${event.home_team} — ${time(event.commence_time)}`);
    $('load-status').textContent = `${events.length} upcoming game(s) · Fetched ${time(data.fetchedAt)}${data.remaining !== null ? ` · ${data.remaining} credits remaining` : ''}`;
    renderGames();
  } catch (error) {
    $('load-status').textContent = error.message;
  } finally {
    $('load').disabled = false;
    $('sport').disabled = false;
  }
});
$('custom-form').addEventListener('submit', e => {
  e.preventDefault();
  try {
    const event = events.find(item => item.id === $('event').value);
    if (!event) throw new Error('Select a loaded game.');
    if (Date.parse(event.commence_time) <= Date.now()) throw new Error('This game has started; load upcoming odds again.');
    const estimate = consensus(validBooks(event), $('team').value, $('book').value);
    if (!estimate) throw new Error('At least two other complete reference books are required.');
    showResult($('custom-result'), estimate.probability, americanToDecimal(Number($('custom-odds').value)), Number($('custom-stake').value),
      `Reference books: ${estimate.references.map(book => `${book.title} (updated ${time(book.updated)})`).join(', ')}. Assumes a win/loss bet.`);
  } catch (error) {
    $('custom-result').replaceChildren(element('span', error.message, 'error'));
  }
});
$('manual-form').addEventListener('submit', e => {
  e.preventDefault();
  try {
    showResult($('manual-result'), Number($('probability').value) / 100, americanToDecimal(Number($('manual-odds').value)), Number($('manual-stake').value), 'Uses your probability estimate; assumes a win/loss bet.');
  } catch (error) {
    $('manual-result').replaceChildren(element('span', error.message, 'error'));
  }
});

function updateLegs() {
  const legs = [...$('parlay-legs').children];
  legs.forEach((leg, index) => {
    leg.querySelector('.leg-label').textContent = `Leg ${index + 1} win probability (%)`;
    const remove = leg.querySelector('button');
    remove.disabled = legs.length <= 2;
    remove.setAttribute('aria-label', `Remove leg ${index + 1}`);
  });
  $('parlay-result').replaceChildren();
}
function addLeg() {
  const leg = element('div', '', 'parlay-leg');
  const label = document.createElement('label');
  label.append(element('span', '', 'leg-label'));
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '0';
  input.max = '100';
  input.step = 'any';
  input.placeholder = 'e.g. 55';
  input.required = true;
  label.append(input);
  const remove = element('button', 'Remove', 'secondary');
  remove.type = 'button';
  remove.addEventListener('click', () => {
    leg.remove();
    updateLegs();
  });
  leg.append(label, remove);
  $('parlay-legs').append(leg);
  updateLegs();
}
$('add-leg').addEventListener('click', addLeg);
$('parlay-form').addEventListener('input', () => $('parlay-result').replaceChildren());
$('parlay-form').addEventListener('submit', e => {
  e.preventDefault();
  try {
    const probabilities = [...$('parlay-legs').querySelectorAll('input')].map(input => input.value === '' ? NaN : Number(input.value) / 100);
    const chance = parlayProbability(probabilities);
    const formatted = chance > 0 && chance < 0.0001 ? '<0.01%' : pct(chance);
    $('parlay-result').replaceChildren(
      element('strong', `Estimated chance all legs win: ${formatted}`),
      element('div', 'Based on your estimates and independent legs; correlated bets may differ substantially.', 'muted')
    );
  } catch (error) {
    $('parlay-result').replaceChildren(element('span', error.message, 'error'));
  }
});
addLeg();
addLeg();
