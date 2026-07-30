'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  extractKeywords,
} = require('../src/modules/tagging/extractors/keywords');

describe('extractKeywords', () => {
  it('returns frequent meaningful words', () => {
    const text =
      'We discussed the garden project and the garden timeline. Garden soil needs water.';
    const tags = extractKeywords(text, { limit: 5 });
    assert.ok(tags.includes('garden'));
    assert.ok(!tags.includes('the'));
    assert.ok(!tags.includes('and'));
  });

  it('handles empty input', () => {
    assert.deepEqual(extractKeywords(''), []);
    assert.deepEqual(extractKeywords(null), []);
  });

  it('respects limit', () => {
    const text = 'alpha beta gamma delta epsilon zeta alpha beta gamma';
    const tags = extractKeywords(text, { limit: 2 });
    assert.equal(tags.length, 2);
  });
});
