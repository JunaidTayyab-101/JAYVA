function normalize(value) {
  return String(value ?? '').toLowerCase()
    .replace(/\b(ear[ -]?phones?|ear[ -]?buds?|earpods?|headphones?)\b/g, 'earbuds')
    .replace(/\b(bluetooth|wireless|tws)\b/g, 'wireless')
    .replace(/\b(sneakers?|shoes?|trainers?)\b/g, 'shoes')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function oneEdit(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) [a, b] = [b, a];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function searchScore(product, tokens) {
  const rawTitle = [product.name, product.brand, product.category].join(' ');
  const title = normalize(rawTitle);
  const names = title.split(' ');
  const typoCandidates = [...names, ...rawTitle.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []];
  const details = normalize([product.description, ...Object.values(product.specs || {})].join(' '));
  let score = 0;
  for (const token of tokens) {
    if (names.includes(token)) score += 5;
    else if (names.some(name => name.startsWith(token))) score += 4;
    else if (details.includes(token)) score += 2;
    else if (token.length >= 5 && typoCandidates.some(name => name.length >= 4 && oneEdit(token, name))) score += 1;
    else return -1;
  }
  return score;
}

function queryTokens(query) {
  return normalize(query).slice(0, 120).split(' ').filter(Boolean).slice(0, 10);
}

export function matchesSearch(product, query) {
  return searchScore(product, queryTokens(query)) >= 0;
}

export function searchProducts(products, query) {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return [];
  return products.map(product => ({ product, score: searchScore(product, tokens) }))
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score)
    .map(({ product }) => product);
}
