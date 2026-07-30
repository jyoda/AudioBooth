'use strict';

/**
 * Simple keyword extractor for auto-tagging.
 * Swap this file (or add a new extractor) without touching route code.
 *
 * Strategy: tokenize transcript, drop stopwords/short tokens,
 * rank by frequency, return top N.
 */

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when',
  'at', 'by', 'for', 'with', 'about', 'against', 'between', 'into',
  'through', 'during', 'before', 'after', 'above', 'below', 'to',
  'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under',
  'again', 'further', 'once', 'here', 'there', 'all', 'any', 'both',
  'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor',
  'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can',
  'will', 'just', 'don', 'should', 'now', 'i', 'me', 'my', 'we',
  'our', 'you', 'your', 'he', 'him', 'his', 'she', 'her', 'it', 'its',
  'they', 'them', 'their', 'what', 'which', 'who', 'whom', 'this',
  'that', 'these', 'those', 'am', 'is', 'are', 'was', 'were', 'be',
  'been', 'being', 'have', 'has', 'had', 'having', 'do', 'does',
  'did', 'doing', 'would', 'could', 'ought', 'im', 'ive', 'youre',
  ' hes', 'shes', 'its', 'were', 'theyre', 'thats', 'whats', 'uh',
  'um', 'ah', 'oh', 'yeah', 'yes', 'no', 'ok', 'okay', 'like', 'also',
  'really', 'thing', 'things', 'something', 'anything', 'everything',
  'going', 'gonna', 'want', 'know', 'think', 'get', 'got', 'one',
  'two', 'three', 'well', 'right', 'kind', 'sort', 'much', 'many',
]);

function extractKeywords(text, { limit = 8 } = {}) {
  if (!text || typeof text !== 'string') return [];

  const counts = new Map();
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    if (token.length < 3) continue;
    if (STOPWORDS.has(token)) continue;
    if (/^\d+$/.test(token)) continue;
    counts.set(token, (counts.get(token) || 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

module.exports = { extractKeywords, STOPWORDS };
