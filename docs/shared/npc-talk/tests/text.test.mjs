import assert from 'node:assert/strict';
import test from 'node:test';
import { keepQuotes, pageLimit, pagesOf, readingTime, textIn } from '../text.mjs';

test('text falls back to a language that exists and never shows undefined', () => {
  assert.equal(textIn('走慢一點。', 'en'), '走慢一點。');
  assert.equal(textIn(['你好', 'Hello'], 'en-GB'), 'Hello');
  assert.equal(textIn(['你好', 'Hello'], 'ja'), 'Hello');
  assert.equal(textIn(['你好'], 'en'), '你好');
  assert.equal(textIn({ 'zh-Hant': '你好', ja: 'やあ' }, 'ja'), 'やあ');
  assert.equal(textIn({ en: 'Hello' }, 'zh-TW'), 'Hello');
  for (const nothing of [null, undefined, [], {}, ['']]) assert.equal(textIn(nothing, 'en'), '');
  assert.equal(textIn(0), '0');
});

test('long speeches are cut between sentences and lose no character', () => {
  const zh = '一二三四五。六七八九十！「甲乙丙丁。」戊己';
  assert.deepEqual(pagesOf(zh, 8), ['一二三四五。', '六七八九十！', '「甲乙丙丁。」', '戊己']);
  assert.deepEqual(pagesOf('One is 3.5 m tall. Two is not.', 20), ['One is 3.5 m tall.', 'Two is not.']);
  assert.deepEqual(pagesOf('一二三四五六七八九十', 4), ['一二三四五六七八九十']);
  assert.deepEqual(pagesOf('第一段。\n\n第二段。'), ['第一段。', '第二段。']);
  assert.deepEqual(pagesOf(''), []);
  for (const max of [5, 20, 60]) assert.equal(pagesOf(zh, max).join(''), zh);
});

test('a quotation cut in two keeps its marks on both pages', () => {
  assert.deepEqual(keepQuotes(['「第一句。', '第二句。」']), ['「第一句。」', '「第二句。」']);
  assert.deepEqual(keepQuotes(['沒有引號。', '「一句。」']), ['沒有引號。', '「一句。」']);
});

test('English pages hold more letters and reading time stays within bounds', () => {
  assert.ok(pageLimit('en') > pageLimit('zh-Hant'));
  assert.ok(readingTime('短') >= 1800);
  assert.equal(readingTime('長'.repeat(500)), 8000);
});
