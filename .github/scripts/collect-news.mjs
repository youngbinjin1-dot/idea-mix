// 한국경제 RSS를 모아 _site/news.json을 만든다. 앱은 이 파일에서 근거 기사를 검색한다(RAG).
// - 브라우저는 한국경제 RSS를 직접 읽을 수 없어(CORS) 배포 때 Actions가 대신 모은다.
// - 이전 배포본의 news.json을 이어 받아 최근 30일 기사를 쌓는다. 새 기사만 원문 페이지의 요약(meta description)을 읽는다.
// - 제목, 요약 문구, 원문 링크만 저장한다. 본문은 저장하지 않는다.
import {mkdirSync, writeFileSync} from 'node:fs';

const FEEDS = {society: '사회', economy: '경제', it: 'IT', life: '생활'};
const SITE = (process.env.SITE_URL || '').replace(/\/$/, '');
const KEEP_DAYS = 30, MAX_ITEMS = 2000, NEW_LIMIT = 250;
const UA = 'Mozilla/5.0 (compatible; IdeaMixNewsBot/1.0; +https://github.com/youngbinjin1-dot/idea-mix)';

function clean(v = '') {
  const named = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', middot: '·'};
  return v.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, code) => {
      if (code[0] !== '#') return named[code.toLowerCase()] ?? m;
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    })
    .replace(/&(hellip|middot);/g, (_, c) => named[c])
    .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
async function get(url, ms = 8000) {
  const r = await fetch(url, {headers: {'User-Agent': UA}, signal: AbortSignal.timeout(ms)});
  if (!r.ok) throw Error(`${r.status} ${url}`);
  return r.text();
}
function parseFeed(xml, category) {
  return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].flatMap(([, item]) => {
    const tag = t => clean(item.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i'))?.[1]);
    let url;
    try { url = new URL(tag('link')); } catch { return []; }
    const id = url.pathname.match(/^\/article\/([\w-]+)\/?$/)?.[1];
    const title = tag('title');
    if (!id || url.hostname !== 'www.hankyung.com' || !title) return [];
    const date = new Date(tag('pubDate'));
    return [{id, t: title.slice(0, 160), s: '', u: `https://www.hankyung.com/article/${id}`, c: category,
      d: isNaN(date) ? new Date().toISOString() : date.toISOString()}];
  });
}
// 원문 요약은 "제목, 부제…" 형태라 앞의 제목과 끝의 "OOO 기자, 분류"를 걷어 낸다.
const SKIP = /["'“”‘’\s]/;
function trimSummary(sum, title) {
  // 비교할 때 따옴표·공백과 제목 앞 [속보]·[포토] 같은 머리표는 무시한다.
  const want = title.replace(/^(\[[^\]]{1,8}\]\s*)+/, '').replace(/["'“”‘’\s]/g, '');
  let out = sum, seen = '';
  for (let k = 0; k < sum.length && want; k++) {
    if (!SKIP.test(sum[k])) seen += sum[k];
    if (seen === want) { out = sum.slice(k + 1).replace(/^[\s,.:…·-]+/, ''); break; }
    if (!want.startsWith(seen)) break;
  }
  return out.replace(/,?\s*[가-힣]{2,4}\s*(기자|특파원|객원기자)(,\s*[가-힣A-Z·/]{1,10})?\s*$/, '').trim();
}
async function summaryOf(url, title) {
  const html = await get(url, 8000);
  const meta = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1]
    || html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/i)?.[1] || '';
  return trimSummary(clean(meta), title).slice(0, 220);
}
async function pool(list, n, fn) {
  let k = 0;
  await Promise.all(Array.from({length: n}, async () => { while (k < list.length) { const i = k++; await fn(list[i]); } }));
}

const previous = new Map();
if (SITE) {
  try {
    const old = JSON.parse(await get(`${SITE}/news.json?t=${Date.now()}`, 10000));
    for (const it of old.items || []) if (it && it.id && it.u) previous.set(it.id, it);
  } catch (e) { console.log('이전 news.json 없음:', e.message); }
}

const fresh = [];
for (const [cat, label] of Object.entries(FEEDS)) {
  try { const items = parseFeed(await get(`https://www.hankyung.com/feed/${cat}`), label); fresh.push(...items); console.log(`${label} RSS ${items.length}건`); }
  catch (e) { console.log(`::warning::${label} RSS 실패: ${e.message}`); }
}

const merged = new Map(previous);
const toSummarize = [];
for (const it of fresh) {
  const old = merged.get(it.id);
  if (old) { if (!old.c.includes(it.c)) old.c = `${old.c},${it.c}`; continue; }
  merged.set(it.id, it);
  toSummarize.push(it);
}
let ok = 0;
await pool(toSummarize.slice(0, NEW_LIMIT), 6, async it => {
  try { it.s = await summaryOf(it.u, it.t); ok++; } catch { /* 요약 없이 제목만 쓴다 */ }
});

const cutoff = Date.now() - KEEP_DAYS * 864e5;
const items = [...merged.values()].filter(it => new Date(it.d).getTime() >= cutoff)
  .sort((a, b) => b.d.localeCompare(a.d)).slice(0, MAX_ITEMS);

if (!items.length) { console.log('::warning::수집한 기사가 없어 news.json을 만들지 않습니다.'); process.exit(0); }
mkdirSync('_site', {recursive: true});
writeFileSync('_site/news.json', JSON.stringify({source: '한국경제 hankyung.com RSS', updatedAt: new Date().toISOString(), items}));
console.log(`news.json: 총 ${items.length}건 (이전 ${previous.size}, 새 기사 ${toSummarize.length}, 요약 ${ok})`);
