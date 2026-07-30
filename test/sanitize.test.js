'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  escapeHtml,
  cleanText,
  cleanTagName,
} = require('../src/utils/sanitize');

describe('sanitize', () => {
  it('escapes HTML', () => {
    assert.equal(
      escapeHtml(`<script>alert("x")</script>`),
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });

  it('cleans text bounds and whitespace', () => {
    assert.equal(cleanText('  hello   world  '), 'hello world');
    assert.equal(cleanText('abcdef', { maxLength: 3 }), 'abc');
  });

  it('normalizes tag names', () => {
    assert.equal(cleanTagName('  Hello World! '), 'hello world');
    assert.equal(cleanTagName('!!!'), null);
  });
});
