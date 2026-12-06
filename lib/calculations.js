export function americanToDecimal(odds) {
  if (!Number.isInteger(odds) || (odds > -100 && odds < 100)) {
    throw new Error('American odds must be an integer of +100 or greater, or -100 or less.');
  }
  return odds > 0 ? 1 + odds / 100 : 1 + 100 / -odds;
}

export function evaluate(probability, decimalOdds, stake) {
  if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
    throw new Error('Probability must be between 0 and 100%.');
  }
  if (!Number.isFinite(decimalOdds) || decimalOdds <= 1) {
    throw new Error('Decimal odds must be greater than 1.');
  }
  if (!Number.isFinite(stake) || stake <= 0) {
    throw new Error('Stake must be greater than zero.');
  }
  const roi = probability * decimalOdds - 1;
  return { roi, profit: stake * roi, breakEven: 1 / decimalOdds };
}

export function parlayProbability(probabilities) {
  if (!Array.isArray(probabilities) || probabilities.length < 2) {
    throw new Error('A parlay needs at least two legs.');
  }
  if (probabilities.some(probability => !Number.isFinite(probability) || probability < 0 || probability > 1)) {
    throw new Error('Each win probability must be between 0 and 100%.');
  }
  return probabilities.reduce((combined, probability) => combined * probability, 1);
}

export function validBooks(event) {
  if (!event || !Array.isArray(event.bookmakers) || !event.home_team || !event.away_team || event.home_team === event.away_team) return [];
  return event.bookmakers.flatMap(book => {
    const market = book.markets?.find(item => item.key === 'h2h');
    const outcomes = market?.outcomes;
    if (!Array.isArray(outcomes) || outcomes.length !== 2) return [];
    const home = outcomes.find(item => item.name === event.home_team);
    const away = outcomes.find(item => item.name === event.away_team);
    if (!home || !away || !Number.isFinite(home.price) || home.price <= 1 || !Number.isFinite(away.price) || away.price <= 1) return [];
    const homeImplied = 1 / home.price;
    const awayImplied = 1 / away.price;
    return [{
      key: book.key, title: book.title, updated: market.last_update || book.last_update,
      odds: { [event.home_team]: home.price, [event.away_team]: away.price },
      probabilities: {
        [event.home_team]: homeImplied / (homeImplied + awayImplied),
        [event.away_team]: awayImplied / (homeImplied + awayImplied)
      }
    }];
  });
}

export function consensus(books, team, excludedKey) {
  const references = books.filter(book => book.key !== excludedKey && Number.isFinite(book.probabilities[team]));
  if (references.length < 2) return null;
  return {
    probability: references.reduce((sum, book) => sum + book.probabilities[team], 0) / references.length,
    count: references.length,
    references
  };
}
