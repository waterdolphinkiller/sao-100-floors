// ai_assisted: true · human_reviewed: false
// 對話用的文字工具：挑語言、分頁、念完一句要多久。沒有畫面，Node 也能跑。

/** 'zh-Hant'、'zh'、'zh-TW' 都算中文。看不懂的語言用中文。 */
export const localeOf = (tag) => (/^en/i.test(tag) ? 'en' : /^ja/i.test(tag) ? 'ja' : 'zh');

/**
 * 一段文字可以是 '字串'、['中文', 'English'] 或 { zh, en, ja }（也收 S07 的 'zh-Hant'）。
 * 缺這個語言時依序用英文（只限日文）、中文、任何有的版本，不會出現 undefined。
 */
export function textIn(value, locale = 'zh') {
  if (value == null) return '';
  if (typeof value !== 'object') return String(value);
  const lang = localeOf(locale);
  const all = Array.isArray(value) ? { zh: value[0], en: value[1], ja: value[2] } : { ...value, zh: value.zh ?? value['zh-Hant'] };
  return String(all[lang] || (lang === 'ja' && all.en) || all.zh || all.en || Object.values(all).find(Boolean) || '');
}

const ENDS = /[。！？!?…]+[」』”’）)]*|\.+[”’)]*(?=\s|$)/g;
const QUOTES = [['「', '」'], ['“', '”']];

/** 把一段話切成一頁一頁：先分段，再在句尾切，每頁盡量不超過 max 字。沒有句尾可切時整段保留，由樣式捲動。 */
export function pagesOf(text, max = 64) {
  const pages = [];
  for (const paragraph of String(text ?? '').split(/\n+/).map((s) => s.trim()).filter(Boolean)) {
    if (paragraph.length <= max) { pages.push(paragraph); continue; }
    const parts = [];
    let from = 0;
    for (const m of paragraph.matchAll(ENDS)) {
      parts.push(paragraph.slice(from, m.index + m[0].length));
      from = m.index + m[0].length;
    }
    if (from < paragraph.length) parts.push(paragraph.slice(from));
    let page = '';
    for (const part of parts) {
      if (page && (page + part).trim().length > max) { pages.push(page.trim()); page = ''; }
      page += part;
    }
    if (page.trim()) pages.push(page.trim());
  }
  return pages;
}

/** 一句引言被切成好幾頁時，每一頁都補上自己的引號。 */
export function keepQuotes(pages) {
  let within = '';
  return pages.map((page) => {
    let s = within + page;
    for (const [open, close] of QUOTES) {
      if (within && within !== open) continue;
      const cut = s.lastIndexOf(open) > s.lastIndexOf(close);
      within = cut ? open : '';
      if (cut) { s += close; break; }
    }
    return s;
  });
}

/** 每頁的字數上限。英文字母窄，放得下比較多。 */
export const pageLimit = (locale) => (localeOf(locale) === 'en' ? 140 : 60);

/** 路過時的一句話要停多久（毫秒）：注意到它的時間加上讀完的時間。 */
export const readingTime = (text, locale = 'zh') => Math.min(8000, 1800 + String(text).length * (localeOf(locale) === 'en' ? 48 : 120));
