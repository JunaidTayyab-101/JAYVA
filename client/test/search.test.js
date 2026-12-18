import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesSearch, searchProducts } from '../src/lib/search.js';

const headphones = { slug: 'aurora', name: 'Aurora Wireless Headphones', brand: 'Soundcore', category: 'electronics', description: 'Noise cancelling' };
const yoga = { slug: 'zen', name: 'ZenFlow Yoga Mat', category: 'sports' };

test('matches synonyms and supports a single typo in a product name', () => {
  assert.equal(matchesSearch(headphones, 'bluetooth earbuds'), true);
  assert.equal(matchesSearch(headphones, 'aurorra headphons'), true);
  assert.equal(matchesSearch(headphones, 'xyz yoga'), false);
  assert.equal(matchesSearch(headphones, 'zzz'), false);
});

test('ranks an exact name ahead of a description match', () => {
  const generic = { ...yoga, description: 'Designed for customers who also buy Aurora headphones' };
  assert.deepEqual(searchProducts([generic, headphones], 'aurora headphones').map(p => p.slug), ['aurora', 'zen']);
});
