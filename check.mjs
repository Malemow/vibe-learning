#!/usr/bin/env node
// 檢查一個學習專案：先查 topic.json 和問答的格式，再用無頭 Chrome 開啟學習頁，寬屏、中等視窗、大屏、手機各一次。
// 用法：node check.mjs <專案目錄>      比如 node check.mjs ~/.vibe-learning/<專案>
// 頁面裡放進現有的問答，再加一條把 11 種圖都用上的樣例問答（回答和問題裡各帶一處標記、兩條備註），再試一遍：點備註、選中後標記和加備註、
// 展開成整頁、左邊的目錄、開啟地圖跳回來；點標記再取消、在問題裡標記、從地圖裡的標記節點跳到那處標記；
// 複述：白框右上角的圖示、複述頁（看不到原回答、圖能收進思維模型、能回到原回答）、複述合集、新開一頁複述再返回。
// 刪除備註：卡片上和備註頁頂上的「刪除」，點兩下才刪，連同下面掛著的備註一起刪。
// 跟著視窗大小變：沒有備註的頁問答在視窗正中，大窗口裡問答區等比放大，目錄不超出視窗。
// 整頁會不會被滾動、文字有沒有撐出框、圖有沒有比回答區還寬、每種圖有沒有畫出來、指令碼有沒有報錯。有問題時退出碼是 1。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { renderTopic, checkTopic, HERE } from './render.mjs';

const dir = path.resolve(process.argv[2] ?? '.');
const lint = checkTopic(dir);
for (const w of lint.warnings) console.warn('提醒：' + w);
if (lint.errors.length) {
  console.error('格式有問題：\n' + lint.errors.map((e) => '- ' + e).join('\n'));
  process.exit(1);
}
// 頁面從本機服務的 /_vendor/ 取開源庫；這裡用 file:// 開啟，換成 vendor/ 的檔案地址
const pageHtml = renderTopic(dir).replaceAll('"/_vendor/', '"' + pathToFileURL(path.join(HERE, 'vendor')).href + '/');
const chrome = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  // Windows：Chrome，沒有就用系統內建的 Edge（同樣是 Chromium）
  ...['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].filter((k) => process.env[k]).flatMap((k) => [
    process.env[k] + '\\Google\\Chrome\\Application\\chrome.exe',
    process.env[k] + '\\Microsoft\\Edge\\Application\\msedge.exe',
  ]),
].find((p) => fs.existsSync(p));
if (!chrome) {
  console.error('找不到 Chrome。裝好 Chrome，或者用環境變數 CHROME 指定路徑。');
  process.exit(1);
}

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const col = (name) => { try { return fs.readdirSync(path.join(dir, 'data', name)).filter((n) => n.endsWith('.json')).map((n) => readJson(path.join(dir, 'data', name, n))).filter(Boolean); } catch { return []; } };
const fixture = {
  id: 'zz-check', at: '9999-01-01T00:00:00Z', q: '（排版檢查用的樣例：11 種圖）',
  marks: [{ start: 0, end: 5, text: '一句話回答' }],
  qmarks: [{ start: 1, end: 5, text: '排版檢查' }],
  blocks: [
    { t: 'text', md: '一句話回答，帶 **加粗** 和 `程式碼`。' },
    // 自己畫的圖：帶箭頭 marker（id 會被改名）、一段混進來的指令碼和外部圖片（要被去掉）
    { t: 'view', kind: 'draw', title: '自己畫的圖', alt: '兩個框，一個箭頭', svg: '<svg viewBox="0 0 720 200" width="720" height="200"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--accent)"/></marker></defs><rect x="20" y="60" width="200" height="80" rx="10" style="fill:var(--accent-soft);stroke:var(--accent)"/><text x="120" y="106" text-anchor="middle" font-size="16">你的電腦</text><line x1="220" y1="100" x2="480" y2="100" style="stroke:var(--accent);stroke-width:2" marker-end="url(#arrow)"/><rect x="480" y="60" width="220" height="80" rx="10" style="fill:var(--sheet);stroke:var(--ink-3)"/><text x="590" y="106" text-anchor="middle" font-size="16">claude.ai</text><script>window.__BAD = 1</script><image href="http://example.com/x.png" x="0" y="0" width="10" height="10"/><rect onclick="window.__BAD = 2" x="0" y="0" width="5" height="5"/></svg>' },
    { t: 'view', kind: 'tree', title: '組成', root: { name: '一個很長很長的根節點名字用來測試換行', note: '一句很長的說明文字，看看會不會把框撐破，再長一點再長一點', children: [{ name: '子一', note: '說明', mark: true }, { name: '子二', children: [{ name: '孫一' }, { name: '孫二' }] }] } },
    { t: 'view', kind: 'web', center: { name: '中心概念', note: '說明' }, links: ['contains', 'partOf', 'isa', 'needs', 'causes', 'contrast', 'extends', 'example'].map((rel, i) => ({ name: '相關概念 ' + (i + 1), rel, note: '一句說明' })) },
    { t: 'view', kind: 'flow', title: '時序圖', actors: [{ id: 'a', name: '瀏覽器' }, { id: 'b', name: '家裡的路由器' }, { id: 'c', name: '網站的伺服器' }, { id: 'd', name: 'claude.ai' }], steps: [{ title: '交給路由器', body: '目的地不在家裡的網路裡，瀏覽器把請求交給路由器', from: 'a', to: 'b' }, { title: '查路由表', body: '按路由表決定下一站交給誰', at: 'b' }, { title: '加密發出', body: '一句比較長的說明文字，用來測試換行會不會把格子撐破，再長一點', from: 'b', to: 'c' }, { title: '再轉一站', from: 'c', to: 'd' }, { title: '原路送回', body: '說明', from: 'd', to: 'a' }] },
    { t: 'view', kind: 'flow', steps: [{ title: '沒有角色的第一步', body: '說明' }, { title: '第二步', body: '說明' }] },
    { t: 'view', kind: 'compare', items: [{ name: '方案一' }, { name: '方案二' }, { name: '方案三' }], rows: [{ aspect: '改了什麼', values: ['一個網址', '兩個埠', '路由表和一塊虛擬網絡卡，很長的一句'] }, { aspect: '誰會聽', values: ['瀏覽器', '大部分 App', '幾乎所有程式'] }], bottom: '一句話結論' },
    { t: 'view', kind: 'cause', chain: [{ text: '原因' }, { text: '中間' }, { text: '結果' }], flip: '反過來想：如果沒有……' },
    { t: 'view', kind: 'analogy', source: '寄國際件', pairs: [{ real: '路由表', like: '桌上的便籤' }, { real: '預設閘道器', like: '樓下快遞視窗' }], breaks: '哪裡不像' },
    { t: 'view', kind: 'layers', label: '從外到內', layers: [{ name: '外層', note: '說明' }, { name: '中層' }, { name: '內層' }, { name: '最裡層' }] },
    { t: 'view', kind: 'instance', title: '一段程式碼', lang: 'js', code: 'function price(total, member) {\n  if (member && total > 100) return Math.round(total * 0.9 * 100) / 100; // 這一行比較長，用來測試橫向滾動是不是在程式碼框裡面\n  return total;\n}', marks: [{ line: 2, note: '打折' }] },
    { t: 'view', kind: 'instance', title: '設定', rows: [{ label: '埠', value: '8080' }, { label: '一個很長的值', value: 'http://127.0.0.1:8080/index.html?some=very-long-query-string-to-test-wrapping' }] },
    { t: 'view', kind: 'timeline', events: [{ when: '2016-02', what: '事件', note: '說明' }, { when: '2020-11', what: '事件二' }] },
    { t: 'view', kind: 'scale', unit: '毫秒', log: true, items: [{ name: '本機', value: 0.1 }, { name: '同城', value: 5 }, { name: '另一個大洲的伺服器', value: 180 }] },
    { t: 'view', kind: 'formula', tex: 'E = mc^2', parts: [{ sym: 'E', means: '能量' }, { sym: 'c', means: '光速' }], read: '能量等於質量乘以光速的平方。' },
    { t: 'saved', path: 'files/樣例.md', note: '說明' },
    // 一步步的圖、截圖、摺疊塊（課程裡用的）
    { t: 'view', kind: 'steps', title: '一步步', alt: '兩步', steps: [{ svg: '<svg viewBox="0 0 720 120"><rect x="20" y="20" width="200" height="80" rx="10" style="fill:var(--accent-soft)"/><text x="120" y="66" text-anchor="middle">第一步</text></svg>', md: '第一步的說明' }, { svg: '<svg viewBox="0 0 720 120"><rect x="260" y="20" width="200" height="80" rx="10" style="fill:var(--marker)"/><text x="360" y="66" text-anchor="middle">第二步</text></svg>', md: '第二步的說明，長一點，看看會不會撐出框。' }] },
    // 一張圖分幾頁亮出來（頁面上 AI 的回答用的）：底子一直在，data-step="2" 第 2 頁起出來，"2-2" 只在第 2 頁，"3" 第 3 頁起
    { t: 'view', kind: 'steps', title: '一張圖分幾頁亮', alt: '三頁', steps: [{ md: '第一頁只有底子' }, { md: '第二頁多出一個框，外面亮一圈' }, { md: '第三頁再多一個框，亮的那圈沒了' }], svg: '<svg viewBox="0 0 720 120"><rect x="20" y="20" width="200" height="80" rx="10" style="fill:var(--accent-soft)"/><g data-step="2"><rect x="260" y="20" width="200" height="80" rx="10" style="fill:var(--sheet);stroke:var(--ink-3)"/></g><rect data-step="2-2" x="255" y="15" width="210" height="90" rx="12" style="fill:none;stroke:var(--marker);stroke-width:4"/><g data-step="3"><rect x="500" y="20" width="200" height="80" rx="10" style="fill:var(--marker)"/></g></svg>' },
    // 邊講邊畫：每頁的話畫在圖裡（data-say），上面不放說明；翻過去以後變淡
    { t: 'view', kind: 'steps', title: '邊講邊畫', alt: '三頁，話在圖裡', steps: [{ say: '第一頁的話' }, { say: '第二頁的話' }, { say: '第三頁的話' }], svg: '<svg viewBox="0 0 600 120"><g data-say="1"><text x="20" y="30">第一頁的話</text></g><g data-step="2"><rect x="300" y="40" width="120" height="30" rx="6" style="fill:var(--accent-soft)"/></g><g data-say="2"><text x="20" y="60">第二頁的話</text></g><g data-say="3"><text x="20" y="90">第三頁的話</text></g></svg>' },
    { t: 'img', items: [{ src: 'media/樣例.jpg', caption: '一張截圖的說明，長一點看看換行' }, { src: 'media/樣例二.jpg', caption: '第二張' }] },
    { t: 'fold', kind: 'quiz', title: 'Q1　一道自測題，題目比較長，看看折起來的時候怎麼換行', md: '答案。' },
  ],
};
// 兩條備註：一條從樣例回答的開頭長出來、裡面追問過一次；另一條是備註的備註
const notes = [
  { id: 'zz-n1', at: '9999-01-02T00:00:00Z', q: '備註裡的第一個問題，問得比較長一點看看卡片裡怎麼換行', thread: 'zz-t1', anchor: { qa: 'zz-check', start: 0, end: 5, text: '一句話回答' },
    blocks: [{ t: 'text', md: '備註卡片裡的回答，一兩句。' }, { t: 'view', kind: 'compare', items: [{ name: '方案一' }, { name: '方案二' }], rows: [{ aspect: '改了什麼', values: ['一個網址', '兩個埠'] }] }] },
  { id: 'zz-n2', at: '9999-01-03T00:00:00Z', q: '在備註裡追問', thread: 'zz-t1', blocks: [{ t: 'text', md: '追問的回答。' }, { t: 'view', kind: 'flow', actors: [{ id: 'a', name: '瀏覽器' }, { id: 'b', name: '家裡的路由器' }], steps: [{ title: '交給路由器', from: 'a', to: 'b' }, { title: '查路由表', at: 'b' }] },
    { t: 'view', kind: 'steps', title: '卡片裡邊講邊畫', alt: '兩頁，話在圖裡', steps: [{ say: '卡片第一頁' }, { say: '卡片第二頁' }], svg: '<svg viewBox="0 0 300 80"><g data-say="1"><text x="10" y="30">卡片第一頁</text></g><g data-say="2"><text x="10" y="60">卡片第二頁</text></g></svg>' }] },
  { id: 'zz-n3', at: '9999-01-04T00:00:00Z', q: '備註的備註', thread: 'zz-t2', anchor: { qa: 'zz-n1', start: 0, end: 4, text: '備註卡片' }, blocks: [{ t: 'text', md: '更深一層。' }] },
];
// 一頁複述：複述的是樣例回答，第一個回答畫了兩張圖（第二張收進了思維模型），後面追問過一次
const tinySvg = (label) => '<svg viewBox="0 0 720 160"><rect x="20" y="40" width="300" height="80" rx="10" style="fill:var(--accent-soft);stroke:var(--accent)"/><text x="170" y="86" text-anchor="middle" font-size="16">' + label + '</text></svg>';
const retells = [
  { id: 'zz-r1', at: '9999-01-05T00:00:00Z', q: '我來講講：一句話回答就是先說結論，再配一張圖。', thread: 'zz-rt', retell: { qa: 'zz-check' },
    blocks: [{ t: 'text', md: '講對了一半。' }, { t: 'view', kind: 'draw', title: '你講的模型', alt: '一個框', svg: tinySvg('你講的') }, { t: 'view', kind: 'draw', title: '改過來的模型', alt: '一個框', svg: tinySvg('改過來的'), kept: '9999-01-05T00:00:01Z' }] },
  { id: 'zz-r2', at: '9999-01-06T00:00:00Z', q: '為什麼要先說結論？', thread: 'zz-rt', blocks: [{ t: 'text', md: '複述頁裡的追問。' }] },
];
const qas = col('qa').concat([fixture], notes, retells);
const DATA = { qa: qas };
const KINDS = ['draw', 'steps', 'tree', 'web', 'flow', 'compare', 'cause', 'analogy', 'layers', 'instance', 'timeline', 'scale', 'formula'];

const probe = `<script>
window.__VL_DATA = ${JSON.stringify(DATA).replace(/</g, '\\u003c')};
window.__VL_ERRORS = [];
window.__VL_COURSE = ${JSON.stringify(!!readJson(path.join(dir, 'topic.json'))?.course)};
window.__VL_PARTS = ${JSON.stringify([...new Set(qas.filter((q) => q.lesson && typeof q.lesson === 'object').sort((x, y) => String(x.at).localeCompare(String(y.at))).map((q) => q.lesson.part))])};
window.addEventListener('error', (e) => window.__VL_ERRORS.push(String(e.message || e)));
</script>`;
const runner = `<script>
(() => {
  const out = [];
  const name = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).join('.') : '');
  const text = (el) => (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 40);
  const pageScroll = (where) => {
    document.querySelectorAll('.scroll').forEach((s) => { s.scrollTop = 1e7; });
    window.scrollTo(0, 1e7);
    const se = document.scrollingElement;
    if (se.scrollHeight > innerHeight + 1 || window.scrollY > 0) out.push({ where, kind: '整頁會滾動', detail: 'scrollHeight ' + se.scrollHeight + ' > 視口 ' + innerHeight });
    window.scrollTo(0, 0);
  };
  // 跟著視窗大小變：沒有備註的頁，問答在視窗正中；視窗比 1440 寬，問答區等比放大（最多 1.3 倍）；左邊的目錄放大後不超出視窗
  const layout = (where) => {
    const main = document.getElementById('main');
    if (!main || innerWidth < 900) return;
    const r = main.getBoundingClientRect();
    const box = document.getElementById('stream-scroll');
    const right = box.getBoundingClientRect().left + box.clientWidth - r.right;
    if (!document.querySelector('#rail .card') && Math.abs(r.left - right) > 12) out.push({ where, kind: '這一頁沒有備註，問答卻沒在視窗正中', detail: '左邊空 ' + Math.round(r.left) + '，右邊空 ' + Math.round(right) });
    const z = Math.min(1.3, Math.max(1, innerWidth / 1440));
    if (z > 1.05 && r.width < 780 * z - 20) out.push({ where, kind: '大窗口裡問答區沒跟著放大', detail: '問答區寬 ' + Math.round(r.width) + '，應該有 ' + Math.round(780 * z) });
    const toc = document.querySelector('#stream > .toc');
    if (toc && getComputedStyle(toc).display !== 'none' && parseFloat(getComputedStyle(toc).maxHeight) * (toc.currentCSSZoom || 1) > innerHeight - 150) out.push({ where, kind: '左邊的目錄放大後會超出視窗', detail: '' });
  };
  function checkStream(where) {
    where = where || '學習流';
    layout(where);
    const box = document.getElementById('stream-scroll');
    if (box.scrollWidth > box.clientWidth + 2) out.push({ where: '學習流', kind: '橫向溢位', detail: '內容寬 ' + box.scrollWidth + '，可見寬 ' + box.clientWidth });
    if (where === '學習流') for (const k of ${JSON.stringify(KINDS)}) if (!document.querySelector('#stream .v-' + k)) out.push({ where, kind: '圖沒畫出來', detail: k });
    for (const fig of document.querySelectorAll('#stream .view-fig')) {
      if (fig.scrollWidth > fig.clientWidth + 2) out.push({ where: '學習流', kind: '圖比回答區寬', detail: name(fig) + '「' + text(fig) + '」' });
      for (const el of fig.querySelectorAll('*')) {
        const cs = getComputedStyle(el);
        // SVG 裡的文字沒有 CSS 的框，瀏覽器報的 scrollWidth 不可靠（同樣的圖，頁面別處一改它就變）；這裡只查 HTML 的字
        if (el instanceof SVGElement || cs.display === 'none' || cs.overflowX !== 'visible' || el.closest('pre') || el.closest('.katex')) continue;
        if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && /\\S/.test(el.textContent || '')) out.push({ where: '學習流', kind: '文字撐出了框', detail: name(el) + '「' + text(el) + '」' });
      }
    }
    const graph = document.querySelector('#stream .wv-graph');
    if (graph && getComputedStyle(graph).display !== 'none') {
      const r = graph.getBoundingClientRect();
      for (const n of graph.querySelectorAll('.wn')) {
        const b = n.getBoundingClientRect();
        if (b.left < r.left - 2 || b.right > r.right + 2) out.push({ where: '學習流', kind: '關係圖的節點出了邊界', detail: text(n) });
      }
    }
    for (const sq of document.querySelectorAll('#stream .sq')) {
      const r = sq.getBoundingClientRect();
      for (const el of sq.querySelectorAll('.sq-arr, .sq-num')) {
        const b = el.getBoundingClientRect();
        if (b.left < r.left - 12 || b.right > r.right + 12) out.push({ where: '學習流', kind: '時序圖的箭頭出了邊界', detail: text(el) });
      }
      if (!sq.querySelector('.sq-arr')) out.push({ where: '學習流', kind: '時序圖沒畫出箭頭', detail: '' });
    }
    for (const svg of document.querySelectorAll('#stream .dw svg')) {
      if (svg.querySelector('script, image, foreignObject, [onclick]')) out.push({ where, kind: '畫的圖裡指令碼或外部資源沒去掉', detail: '' });
      for (const m of svg.querySelectorAll('[marker-end]')) { const id = (m.getAttribute('marker-end').match(/#([^)]+)/) || [])[1]; if (!id || !svg.querySelector('[id="' + id + '"]')) out.push({ where, kind: '畫的圖裡箭頭找不到', detail: id || '' }); }
      if (svg.getBoundingClientRect().width > svg.closest('.view-fig').getBoundingClientRect().width + 2) out.push({ where, kind: '畫的圖比回答區寬', detail: '' });
    }
    if (window.__BAD) out.push({ where, kind: '畫的圖裡的指令碼跑起來了', detail: '' });
    pageScroll(where);
  }
  const sample = () => document.querySelector('#main .qa[data-qa="zz-check"] .a');
  const wide = () => getComputedStyle(document.querySelector('#rail .card') || document.body).position === 'absolute';
  const select = (from, fromOff, to, toOff) => {
    const r = document.createRange();
    r.setStart(from, fromOff);
    r.setEnd(to, toOff);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  };
  // 按文字裡的位置選中 root 裡的一段
  const selectText = (root, a, b) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let pos = 0, s = null, e = null;
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const len = n.data.length;
      if (!s && a < pos + len) s = [n, a - pos];
      if (!e && b <= pos + len) { e = [n, b - pos]; break; }
      pos += len;
    }
    if (s && e) select(s[0], s[1], e[0], e[1]);
  };
  const question = () => document.querySelector('#main .qa[data-qa="zz-check"] .q');
  const cardsOverlap = () => {
    const cs = [...document.querySelectorAll('#rail .card')].map((c) => c.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    return cs.some((c, i) => i && c.top < cs[i - 1].bottom - 1);
  };
  // 課程專案：開頭那一頁是這一集的筆記。三段、時間能點開影片、一步步的圖能翻、摺疊塊和翻到的那一步重畫後還在
  const course = () => document.querySelector('#main .lesson-head');
  const lessonStep = () => document.querySelector('#main .qa.lesson .st[data-key]');
  // 一張圖分幾頁亮出來：標著 2、2-2、3 的三樣東西各亮沒亮
  const layer = () => sample().querySelector('.st.layer');
  const layerShown = (st) => ['2', '2-2', '3'].map((v) => { const el = st.querySelector('.st-pic [data-step="' + v + '"]'); return el && getComputedStyle(el).visibility !== 'hidden' ? '亮' : '暗'; }).join('');
  // 邊講邊畫的圖（正文裡的、側欄卡片裡的）翻到第幾頁
  const cardSays = () => document.querySelector('#rail .card[data-t="zz-t1"] .st.says');
  const pageOf = (st) => (st ? [...st.querySelectorAll('.st-frame')].findIndex((f) => f.classList.contains('on')) : -1);
  const saysKept = (when) => {
    const a = sample().querySelector('.st.says');
    if (pageOf(a) !== 1) out.push({ where: '邊講邊畫', kind: when + '，正文裡話在圖裡的一步步的圖跳回了第 ' + (pageOf(a) + 1) + ' 頁', detail: '' });
    if (pageOf(cardSays()) !== 1) out.push({ where: '邊講邊畫', kind: when + '，側欄卡片裡的一步步的圖跳回了第 ' + (pageOf(cardSays()) + 1) + ' 頁', detail: '' });
  };
  const steps = [
    () => checkStream(),
    () => {
      // 一張圖分幾頁亮出來：只有一張圖；第一頁只有底子，翻一頁多一樣，只在第 2 頁的那圈到第 3 頁藏起來；最後停在第 2 頁，看重畫後還在不在
      const st = layer();
      if (!st) { out.push({ where: '一張圖分幾頁亮', kind: '沒畫出來', detail: '' }); return; }
      if (st.querySelectorAll('svg').length !== 1) out.push({ where: '一張圖分幾頁亮', kind: '應該只有一張圖', detail: String(st.querySelectorAll('svg').length) });
      const want = ['暗暗暗', '亮亮暗', '亮暗亮'];
      for (let k = 0; k < 3; k++) {
        if (k) st.querySelector('[data-stmove="1"]').click();
        const got = layerShown(st);
        if (got !== want[k]) out.push({ where: '一張圖分幾頁亮', kind: '第 ' + (k + 1) + ' 頁亮出來的東西不對', detail: '應該' + want[k] + '，實際' + got });
        const cap = [...st.querySelectorAll('.st-frame')].findIndex((f) => f.classList.contains('on'));
        if (cap !== k) out.push({ where: '一張圖分幾頁亮', kind: '第 ' + (k + 1) + ' 頁的說明沒換', detail: String(cap) });
      }
      st.querySelector('[data-stgo="1"]').click();
    },
    () => {
      // 邊講邊畫：圖上面沒有說明；這一頁的話亮著，前面幾頁的變淡，後面的還沒出來
      const st = sample().querySelector('.st.says');
      if (!st) { out.push({ where: '邊講邊畫', kind: '沒畫出來（或圖上面還放著說明）', detail: '' }); return; }
      if ([...st.querySelectorAll('.st-cap')].some((el) => el.offsetParent)) out.push({ where: '邊講邊畫', kind: '圖上面不該再有說明', detail: '' });
      const said = () => ['1', '2', '3'].map((n) => { const el = st.querySelector('.st-pic [data-say="' + n + '"]'); return !el || getComputedStyle(el).visibility === 'hidden' ? '無' : el.classList.contains('st-said') ? '淡' : '新'; }).join('');
      const want = ['新無無', '淡新無', '淡淡新'];
      for (let k = 0; k < 3; k++) {
        if (k) st.querySelector('[data-stmove="1"]').click();
        if (said() !== want[k]) out.push({ where: '邊講邊畫', kind: '第 ' + (k + 1) + ' 頁的話不對', detail: '應該' + want[k] + '，實際' + said() });
      }
      // 停在第 2 頁，側欄卡片裡的那張也翻到第 2 頁：看重畫（標記、點「問 Claude」）後還在不在
      st.querySelector('[data-stgo="1"]').click();
      const cst = cardSays();
      if (!cst) out.push({ where: '邊講邊畫', kind: '側欄卡片裡的一步步的圖沒畫出來', detail: '' });
      else cst.querySelector('[data-stgo="1"]').click();
    },
    () => {
      // 一步步的圖：「下一步」翻到第二張，「上一步」在第一張時藏著
      const st = sample().querySelector('.st');
      if (!st) { out.push({ where: '一步步的圖', kind: '沒畫出來', detail: '' }); return; }
      if (!st.querySelector('[data-stmove="-1"]').disabled) out.push({ where: '一步步的圖', kind: '在第一步時「上一步」還能點', detail: '' });
      st.querySelector('[data-stmove="1"]').click();
      const on = [...st.querySelectorAll('.st-frame')].findIndex((f) => f.classList.contains('on'));
      if (on !== 1) out.push({ where: '一步步的圖', kind: '點「下一步」沒翻到第二張', detail: String(on) });
      if (!course()) { if (window.__VL_COURSE) out.push({ where: '課程', kind: '這是課程專案，開頭那一頁卻沒畫成這一集的筆記', detail: '' }); return; }
      // 筆記裡有幾段（預習、複習，以前做的還有學），頁面上就分幾段；頂欄只列這幾段
      const want = [...new Set((window.__VL_PARTS || []))];
      const got = [...document.querySelectorAll('#main .part')].map((h) => h.id.slice(5));
      if (got.join() !== want.join()) out.push({ where: '課程', kind: '分段和筆記對不上', detail: '筆記裡 ' + want.join('、') + '，頁面上 ' + got.join('、') });
      if (document.getElementById('parts-nav').hidden) out.push({ where: '課程', kind: '頂欄沒有分段', detail: '' });
      const shown = [...document.querySelectorAll('#parts-nav [data-part]')].filter((x) => !x.hidden).map((x) => x.dataset.part);
      if (shown.join() !== want.join()) out.push({ where: '課程', kind: '頂欄的分段和筆記對不上', detail: '筆記裡 ' + want.join('、') + '，頂欄 ' + shown.join('、') });
      if (document.querySelector('#main .lesson-head .ts')) out.push({ where: '課程', kind: '標題裡的影片長度也變成了連結', detail: '' });
      const ts = document.querySelector('#main .qa.lesson .a .ts');
      if (!ts) { out.push({ where: '課程', kind: '筆記裡的時間沒變成連結', detail: '' }); return; }
      ts.click();
      const vid = document.getElementById('vid');
      if (vid.hidden) out.push({ where: '課程', kind: '點時間沒開啟影片', detail: '' });
      else if (vid.dataset.at !== ts.dataset.ts) out.push({ where: '課程', kind: '點時間，影片沒跳到那裡', detail: vid.dataset.at + ' ≠ ' + ts.dataset.ts });
      document.getElementById('vid-close').click();
      if (!vid.hidden) out.push({ where: '課程', kind: '影片關不掉', detail: '' });
      // 筆記裡的一步步的圖翻到第二張，摺疊塊開啟，再標記一處（頁面會整個重畫）
      const lst = lessonStep();
      if (lst) lst.querySelector('[data-stmove="1"]').click();
      const fold = document.querySelector('#main .qa.lesson details.fold');
      if (fold) fold.open = true;
    },
    () => {
      if (!course()) return;
      const t = document.querySelector('#main .qa.lesson .a-text');
      if (t) selectText(t, 0, 4);
    },
    () => {
      if (!course()) return;
      const b = !document.getElementById('selbar').hidden && document.querySelector('#selbar [data-sb="mark"]');
      if (b) b.click(); else { out.push({ where: '課程', kind: '筆記裡選中文字沒出工具條', detail: '' }); getSelection().removeAllRanges(); }
    },
    () => {
      if (!course()) return;
      if (!document.querySelector('#main .qa.lesson mark.hl')) out.push({ where: '課程', kind: '筆記裡標記不上', detail: '' });
      const lst = lessonStep();
      if (lst && !lst.querySelectorAll('.st-frame')[1].classList.contains('on')) out.push({ where: '課程', kind: '頁面重畫後，一步步的圖回到了第一步', detail: '' });
      const fold = document.querySelector('#main .qa.lesson details.fold');
      if (fold && !fold.open) out.push({ where: '課程', kind: '頁面重畫後，開啟的摺疊塊又合上了', detail: '' });
      checkStream('課程');
    },
    () => {
      if (!sample().querySelector('mark.hl')) out.push({ where: '開頭那頁', kind: '存下的標記沒顯示', detail: '' });
      const cm = sample().querySelector('.cm[data-t="zz-t1"]');
      const card = document.querySelector('#rail .card[data-t="zz-t1"]');
      if (!cm || !card) { out.push({ where: '開頭那頁', kind: '備註沒顯示', detail: (cm ? '' : '原文沒劃線 ') + (card ? '' : '側欄沒卡片') }); return; }
      if (wide() && Math.abs(card.getBoundingClientRect().top - cm.getBoundingClientRect().top) > 60) out.push({ where: '開頭那頁', kind: '備註卡片沒對齊引用的那段', detail: '' });
      if (cardsOverlap()) out.push({ where: '開頭那頁', kind: '備註卡片疊在一起', detail: '' });
      cm.click();
    },
    () => {
      const card = document.querySelector('#rail .card[data-t="zz-t1"]');
      if (!card.classList.contains('on')) out.push({ where: '開頭那頁', kind: '點劃線的文字，卡片沒點開', detail: '' });
      if (getComputedStyle(card.querySelector('.card-input')).display === 'none') out.push({ where: '開頭那頁', kind: '點開的卡片沒有追問框', detail: '' });
      // 選中樣例回答裡一段跨了粗體的文字，標記
      const t = sample().querySelector('.a-text');
      select(t.querySelector('strong').firstChild, 0, t.querySelector('code').firstChild, 2);
    },
    () => {
      const bar = document.getElementById('selbar');
      if (bar.hidden) { out.push({ where: '選中', kind: '選中文字後沒出工具條', detail: '' }); return; }
      const n = sample().querySelectorAll('mark.hl').length;
      bar.querySelector('[data-sb="mark"]').click();
      if (sample().querySelectorAll('mark.hl').length <= n) out.push({ where: '選中', kind: '點「標記」沒標上', detail: '' });
      // 在圖裡選中一段，問 Claude：側欄出一張新卡片，帶輸入框
      const el = sample().querySelector('.v-cause .ca-n');
      select(el.firstChild, 0, el.firstChild, el.firstChild.data.length);
    },
    () => {
      // 標記過一次，頁面整個重畫了：一張圖分幾頁亮的那塊還停在第 2 頁
      const st = layer();
      if (st && layerShown(st) !== '亮亮暗') out.push({ where: '一張圖分幾頁亮', kind: '頁面重畫後沒停在翻到的那一頁', detail: layerShown(st) });
      saysKept('標記以後');
      const bar = document.getElementById('selbar');
      if (bar.hidden) { out.push({ where: '選中', kind: '在圖裡選中文字後沒出工具條', detail: '' }); return; }
      bar.querySelector('[data-sb="note"]').click();
      saysKept('點「問 Claude」以後');
      const card = document.querySelector('#rail .card.on');
      if (!card || !card.querySelector('.card-input') || document.activeElement !== card.querySelector('.card-input')) out.push({ where: '選中', kind: '點「問 Claude」後側欄沒出新備註、或輸入框沒聚焦', detail: '' });
      if (cardsOverlap()) out.push({ where: '選中', kind: '新備註和別的卡片疊在一起', detail: '' });
      // 單擊側欄的卡片：展開成整頁
      const c1 = document.querySelector('#rail .card[data-t="zz-t1"]');
      if (!c1.querySelector('[data-cpick]')) out.push({ where: '備註', kind: '卡片上沒有標顏色的小圓圈', detail: '' });
      c1.querySelector('.card-quote').click();
    },
    () => {
      // 備註展開成整頁
      if (!document.querySelector('#main .thread-head')) out.push({ where: '備註頁', kind: '單擊卡片沒展開成整頁（沒顯示引用的那段）', detail: '' });
      if (!document.querySelector('#main .qa[data-qa="zz-n1"]') || !document.querySelector('#main .qa[data-qa="zz-n2"]')) out.push({ where: '備註頁', kind: '備註裡的問答沒顯示', detail: '' });
      // 左邊夠寬時放全部的目錄；不夠寬時問答最上面放「這一頁是怎麼來的」。只顯示其中一個
      const vis = (el) => !!el && el.offsetParent !== null;
      const toc = document.querySelector('#stream .toc'), inl = document.querySelector('#stream .trail.inline');
      if (vis(toc) === vis(inl)) out.push({ where: '備註頁', kind: '左邊的目錄和問答上面的路徑應該正好顯示一個', detail: (vis(toc) ? '目錄 ' : '') + (vis(inl) ? '路徑' : '') });
      if (vis(toc)) {
        // 只列頁：同一頁裡的追問不列；全部的頁都在，這一頁標出來
        if (toc.querySelector('[data-qa]')) out.push({ where: '目錄', kind: '同一頁裡的追問也列進了目錄', detail: '' });
        if (!toc.querySelector('.toc-i.now[data-go="zz-t1"]')) out.push({ where: '目錄', kind: '沒標出這一頁', detail: '' });
        const i1 = toc.querySelector('.toc-i[data-go="zz-t1"]'), i2 = toc.querySelector('.toc-i[data-go="zz-t2"]');
        if (!i2 || !toc.querySelector('.toc-i[data-go=""]')) out.push({ where: '目錄', kind: '沒列出全部的頁', detail: '' });
        // 從 zz-t1 裡另開的 zz-t2 掛在它下面、往右縮一格；一頁一行
        else {
          if (!i1.closest('li').contains(i2) || i2.getBoundingClientRect().left < i1.getBoundingClientRect().left + 8) out.push({ where: '目錄', kind: '備註頁沒掛在它出自的那一頁下面、往右縮排', detail: '' });
          // 大窗口裡目錄跟著放大了，按沒放大的高度量
          if (i1.offsetHeight > 34) out.push({ where: '目錄', kind: '一頁佔了不止一行', detail: '' });
        }
        // 貼著左邊，離正文有空隙；不出捲軸
        if (toc.getBoundingClientRect().right > document.getElementById('main').getBoundingClientRect().left - 16) out.push({ where: '目錄', kind: '目錄貼著正文，太擠', detail: '' });
        if (toc.offsetWidth - toc.clientWidth > 0) out.push({ where: '目錄', kind: '目錄出了捲軸', detail: '' });
      }
      if (vis(inl)) {
        const li = inl.querySelectorAll('li');
        if (li.length !== 2 || !li[1].classList.contains('now') || !li[0].querySelector('button[data-go=""]')) out.push({ where: '備註頁', kind: '「這一頁是怎麼來的」不對', detail: inl.textContent });
      }
      if (document.querySelectorAll('#crumbs .crumb').length !== 1) out.push({ where: '備註頁', kind: '頂欄裡還擠著整條路徑', detail: document.getElementById('crumbs').textContent });
      // 在頁頂給這一頁標紅：頁頂、路徑裡這一頁都變紅
      const hp = document.querySelector('#main .thread-head [data-cpick]');
      if (!hp) out.push({ where: '顏色', kind: '備註頁頂上沒有標顏色的小圓圈', detail: '' });
      else {
        hp.click();
        const red = document.querySelector('#cpop:not([hidden]) [data-color="red"]');
        const n = document.querySelectorAll('#cpop .sw').length;
        if (n < 16) out.push({ where: '顏色', kind: '顏色太少，至少要 16 種', detail: '現在 ' + n + ' 種' });
        if (!red) out.push({ where: '顏色', kind: '點小圓圈沒出色塊', detail: '' });
        else {
          red.click();
          if (!document.getElementById('cpop').hidden) out.push({ where: '顏色', kind: '選了顏色，色塊沒收起', detail: '' });
          if (!document.querySelector('#main .thread-head[data-tag="red"]')) out.push({ where: '顏色', kind: '標了紅，頁頂沒變紅', detail: '' });
          if (!document.querySelector('#stream .trail li.now[data-tag="red"]') || !document.querySelector('#stream .toc-i[data-go="zz-t1"][data-tag="red"]')) out.push({ where: '顏色', kind: '標了紅，路徑或目錄裡這一頁沒變紅', detail: '' });
          // 頁頂引用那段放進一個淡紅色塊；頁面背景不動，也不用漸變
          const RED = 'rgb(254, 235, 236)';
          const hd = getComputedStyle(document.querySelector('#main .thread-head'));
          if (hd.backgroundColor !== RED) out.push({ where: '顏色', kind: '標了紅，頁頂引用那段沒放進淡紅色塊', detail: hd.backgroundColor });
          const sc = getComputedStyle(document.getElementById('stream-scroll'));
          if (sc.backgroundColor !== 'rgba(0, 0, 0, 0)' || sc.backgroundImage !== 'none') out.push({ where: '顏色', kind: '標了色的頁，整個頁面背景也變了色', detail: sc.backgroundColor + ' ' + sc.backgroundImage.slice(0, 40) });
        }
      }
      if (!document.querySelector('#rail .card[data-t="zz-t2"]')) out.push({ where: '備註頁', kind: '備註的備註沒顯示在側欄', detail: '' });
      if (document.querySelector('#rail .card.on')) out.push({ where: '備註頁', kind: '換頁後上一頁的新備註還在', detail: '' });
      checkStream('備註頁');
      document.getElementById('btn-map').click();
    },
    () => {
      const mv = document.getElementById('mapview');
      if (mv.hidden) { out.push({ where: '地圖', kind: '沒開啟', detail: '' }); return; }
      // 一頁一塊：zz-t1 這一頁只有一塊，塊裡按先後是 zz-n1、zz-n2；跳到這一頁的東西都在這塊裡，不會有第二個節點
      const blk = mv.querySelectorAll('.mblock[data-t="zz-t1"]');
      if (blk.length !== 1 || !mv.querySelector('.mblock[data-t="zz-t2"]')) out.push({ where: '地圖', kind: '一頁應該正好一塊', detail: 'zz-t1 有 ' + blk.length + ' 塊' });
      else {
        const rows = [...blk[0].querySelectorAll('.mb-q')].map((r) => r.dataset.qa);
        if (rows.join() !== 'zz-n1,zz-n2') out.push({ where: '地圖', kind: '塊裡的問題不對或不是按先後排', detail: rows.join() });
        if ([...mv.querySelectorAll('[data-go="zz-t1"]')].some((el) => !blk[0].contains(el))) out.push({ where: '地圖', kind: '塊外面還有跳到同一頁的節點', detail: '' });
        if (!blk[0].classList.contains('cur')) out.push({ where: '地圖', kind: '沒標出現在在哪一頁', detail: '' });
      }
      if (!mv.querySelector('.mblock[data-t="zz-t2"] .mb-q[data-qa="zz-n3"]')) out.push({ where: '地圖', kind: '備註的備註不在地圖裡', detail: '' });
      // 從 zz-n1 那一行往右分出 zz-t2 這一塊
      if (!mv.querySelector('path[data-from="zz-n1"][data-to="t:zz-t2"]')) out.push({ where: '地圖', kind: '備註不是從它出自的那一行分出去的', detail: '' });
      const box = (el) => ({ l: parseFloat(el.style.left), t: parseFloat(el.style.top), w: el.offsetWidth, h: el.offsetHeight });
      const all = [...mv.querySelectorAll('.mblock, .mn')].map(box);
      const hit = all.some((p, i) => all.some((q, j) => j > i && p.l < q.l + q.w && q.l < p.l + p.w && p.t < q.t + q.h && q.t < p.t + p.h));
      if (hit) out.push({ where: '地圖', kind: '地圖裡有塊疊在一起', detail: '' });
      // 顏色：頁頂標的紅，地圖裡那一頁整塊是淡紅；在地圖裡給另一頁標綠，地圖不關、就地變綠
      const rb = mv.querySelector('.mblock[data-t="zz-t1"][data-tag="red"]');
      if (!rb) out.push({ where: '顏色', kind: '頁頂標的紅，地圖裡沒顯示', detail: '' });
      else if (getComputedStyle(rb).backgroundColor !== 'rgb(254, 235, 236)') out.push({ where: '顏色', kind: '地圖裡標了紅的那一頁，沒有整塊上色', detail: '' });
      const mp = mv.querySelector('.mcpick[data-cpick="zz-t2"]');
      if (!mp) out.push({ where: '顏色', kind: '地圖裡的塊沒有標顏色的小圓圈', detail: '' });
      else {
        mp.click();
        const g = document.querySelector('#cpop:not([hidden]) [data-color="green"]');
        if (!g) out.push({ where: '顏色', kind: '地圖裡點小圓圈沒出色塊', detail: '' });
        else {
          g.click();
          if (mv.hidden) out.push({ where: '顏色', kind: '在地圖裡標顏色，地圖關掉了', detail: '' });
          if (!mv.querySelector('.mblock[data-t="zz-t2"][data-tag="green"]')) out.push({ where: '顏色', kind: '在地圖裡標了綠，那一塊沒變綠', detail: '' });
        }
      }
      mv.querySelector('.mb-q[data-qa="zz-check"]').click();
    },
    () => {
      if (!document.getElementById('mapview').hidden) out.push({ where: '地圖', kind: '點了一行沒關', detail: '' });
      if (document.querySelector('#main .thread-head') || !document.querySelector('#main .qa[data-qa="zz-check"]')) out.push({ where: '地圖', kind: '點問題沒跳回它那一頁', detail: '' });
      if (!document.querySelector('#rail .card[data-t="zz-t1"][data-tag="red"]') || !document.querySelector('#main .cm[data-t="zz-t1"][data-tag="red"]')) out.push({ where: '顏色', kind: '標了紅的備註，卡片或原文裡劃線的那段沒變紅', detail: '' });
      else if (getComputedStyle(document.querySelector('#rail .card[data-t="zz-t1"]')).backgroundColor !== 'rgb(254, 235, 236)') out.push({ where: '顏色', kind: '標了紅的卡片，沒有整塊上色', detail: '' });
      if (document.getElementById('stream-scroll').dataset.tag) out.push({ where: '顏色', kind: '回到沒標色的開頭那一頁，背景還帶著顏色', detail: '' });
      pageScroll('來回跳之後');
      // 點一處已有的標記：要出「取消標記」，鬆開滑鼠後的那次檢查不能把工具條收回去
      if (!question().querySelector('mark.hl')) out.push({ where: '標記', kind: '存下的問題標記沒顯示', detail: '' });
      const mk = sample().querySelector('mark.hl');
      if (!mk) { out.push({ where: '標記', kind: '找不到回答裡已有的標記', detail: '' }); return; }
      getSelection().removeAllRanges();
      mk.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      mk.click();
      // 工具條出來後頁面滾了一下（比如剛跳過來、回答正在往下寫）：工具條要還在
      document.getElementById('stream-scroll').dispatchEvent(new Event('scroll'));
    },
    () => {
      const bar = document.getElementById('selbar');
      const un = !bar.hidden && bar.querySelector('[data-sb="unmark"]');
      if (!un) { out.push({ where: '標記', kind: '點標記後沒出「取消標記」（或一出來就被收回去了）', detail: '' }); return; }
      const n = sample().querySelectorAll('mark.hl').length;
      un.click();
      if (sample().querySelectorAll('mark.hl').length >= n) out.push({ where: '標記', kind: '點「取消標記」沒取消', detail: '' });
      selectText(question(), 6, 9);
    },
    () => {
      const bar = document.getElementById('selbar');
      if (bar.hidden) { out.push({ where: '標記', kind: '在問題裡選中文字後沒出工具條', detail: '' }); return; }
      if (bar.querySelector('[data-sb="note"]')) out.push({ where: '標記', kind: '問題裡的工具條不該有「問 Claude」', detail: '' });
      const n = question().querySelectorAll('mark.hl').length;
      bar.querySelector('[data-sb="mark"]').click();
      if (question().querySelectorAll('mark.hl').length <= n) out.push({ where: '標記', kind: '在問題裡點「標記」沒標上', detail: '' });
      document.getElementById('btn-map').click();
    },
    () => {
      const mv = document.getElementById('mapview');
      if (!mv.querySelector('.mn.mmark[data-qa="zz-check"][data-in="q"]')) out.push({ where: '地圖', kind: '問題裡的標記不在地圖裡', detail: '' });
      // 按住右鍵拖動：導圖跟著滑鼠挪，不出右鍵選單。先把可見區域縮小，保證圖比它大、挪得動
      const sc = document.getElementById('map-scroll');
      sc.style.cssText = 'flex:none;width:240px;height:160px';
      sc.scrollLeft = 100; sc.scrollTop = 20;
      const l0 = sc.scrollLeft, t0 = sc.scrollTop;
      const pe = (type, x, y, buttons) => sc.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 2, buttons, clientX: x, clientY: y }));
      pe('pointerdown', 200, 200, 2);
      pe('pointermove', 150, 170, 2);
      pe('pointerup', 150, 170, 0);
      if (sc.scrollLeft !== l0 + 50 || sc.scrollTop !== t0 + 30) out.push({ where: '地圖', kind: '按住右鍵拖動，地圖沒跟著挪', detail: '橫 ' + l0 + '→' + sc.scrollLeft + '，豎 ' + t0 + '→' + sc.scrollTop });
      if (sc.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }))) out.push({ where: '地圖', kind: '在地圖裡點右鍵還會出右鍵選單', detail: '' });
      sc.style.cssText = '';
      const a = mv.querySelector('.mn.mmark[data-qa="zz-check"][data-in="a"]');
      if (!a) { out.push({ where: '地圖', kind: '回答裡的標記不在地圖裡', detail: '' }); return; }
      a.click();
    },
    () => {
      if (!document.getElementById('mapview').hidden) out.push({ where: '地圖', kind: '點了標記節點沒關', detail: '' });
      const f = document.querySelector('#main .flash');
      if (!f || !(f.matches('.hl') || f.querySelector('.hl'))) out.push({ where: '地圖', kind: '點了標記節點，沒跳到那處標記', detail: '' });
      // 返回：一步步退回去。這一步是在同一頁裡跳到標記，退一步還在開頭那一頁
      const b = document.getElementById('btn-back');
      if (!b || b.disabled) { out.push({ where: '返回', kind: '跳過幾次了，「返回」還是灰的', detail: '' }); return; }
      b.click();
    },
    () => {
      if (document.querySelector('#main .thread-head')) out.push({ where: '返回', kind: '在同一頁裡跳過去，退一步卻換了頁', detail: '' });
      document.getElementById('btn-back').click();
    },
    () => {
      if (!document.querySelector('#main .thread-head') || !document.querySelector('#stream .trail li.now')) out.push({ where: '返回', kind: '沒退回之前看的備註頁', detail: '' });
      document.getElementById('btn-map').click();
    },
    () => {
      const b = document.getElementById('btn-back');
      if (b.disabled) { out.push({ where: '返回', kind: '開著地圖時「返回」是灰的', detail: '' }); return; }
      b.click();
      if (!document.getElementById('mapview').hidden) out.push({ where: '返回', kind: '開著地圖時點「返回」沒關上地圖', detail: '' });
      if (!document.querySelector('#main .thread-head')) out.push({ where: '返回', kind: '關地圖時換了頁', detail: '' });
      b.click();
    },
    () => {
      if (document.querySelector('#main .thread-head')) out.push({ where: '返回', kind: '沒退回開頭那一頁', detail: '' });
      // 退到進專案的第一步：「返回」還能點，帶人出項目（回首頁或這門課的頁），不是灰的
      const bb = document.getElementById('btn-back');
      if (bb.disabled || !/^回到(首頁|這門課的每一集)$/.test(bb.title)) out.push({ where: '返回', kind: '退到最開始了，「返回」是灰的或不帶人出項目', detail: bb.title });
      // 左邊的目錄：回到開頭那頁，下面幾級還在；點更深一層的頁，跳過去
      const toc = document.querySelector('#stream .toc');
      if (!toc || !toc.querySelector('.toc-i[data-go="zz-t2"]')) { out.push({ where: '目錄', kind: '回到開頭那頁後，下面幾級不見了', detail: '' }); return; }
      if (!toc.querySelector('.toc-i.now[data-go=""]')) out.push({ where: '目錄', kind: '在開頭那頁，沒標出這一頁', detail: '' });
      toc.querySelector('.toc-i[data-go="zz-t2"]').click();
    },
    () => {
      if (!document.querySelector('#main .thread-head') || !document.querySelector('#main .qa[data-qa="zz-n3"]')) out.push({ where: '目錄', kind: '點目錄裡的一頁，沒跳過去', detail: '' });
      if (!document.querySelector('#stream .toc .toc-i.now[data-go="zz-t2"]') || !document.querySelector('#stream .toc .toc-i[data-go="zz-t1"]')) out.push({ where: '目錄', kind: '跳過去以後目錄不全，或沒標出這一頁', detail: '' });
      document.querySelector('#crumbs .crumb').click();
    },
    () => {
      // 往上走（點標題回開頭那一頁）不記新的一步，退回之前在開頭那一頁的那一步；不然「返回」會把人帶回剛離開的備註頁
      if (document.querySelector('#main .thread-head')) out.push({ where: '返回', kind: '點標題沒回到開頭那一頁', detail: '' });
      if (!history.state || history.state.i !== 0) out.push({ where: '返回', kind: '點標題回開頭那一頁，多記了一步，「返回」會繞回剛離開的備註頁', detail: 'i=' + (history.state && history.state.i) });
      // 新標籤頁直接開啟一頁備註的備註（沒有上一步可退）：「返回」一層層往上走
      history.replaceState({ i: 0, t: 'zz-t2', pages: [] }, '', '#t=zz-t2');
      dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
    },
    () => {
      const b = document.getElementById('btn-back');
      if (!document.querySelector('#main .qa[data-qa="zz-n3"]')) { out.push({ where: '返回', kind: '沒開啟備註的備註那一頁', detail: '' }); return; }
      if (b.disabled) out.push({ where: '返回', kind: '直接開啟的備註頁，「返回」是灰的', detail: '' });
      b.click();
    },
    () => {
      if (!document.querySelector('#main .thread-head') || !document.querySelector('#main .qa[data-qa="zz-n1"]')) out.push({ where: '返回', kind: '直接開啟的備註頁點「返回」，沒回到它出自的那一頁', detail: '' });
      document.getElementById('btn-back').click();
    },
    () => {
      if (document.querySelector('#main .thread-head') || !document.querySelector('#main .qa[data-qa="zz-check"]')) out.push({ where: '返回', kind: '再點「返回」，沒回到開頭那一頁', detail: '' });
      if (!history.state || history.state.i !== 0) out.push({ where: '返回', kind: '一層層往上走時多記了步', detail: 'i=' + (history.state && history.state.i) });
    },
    () => {
      // 複述：複述過的白框，右上角的圖示一直顯示；沒複述過的，滑鼠不在上面時不顯示。圖示裡沒有字，提示是「複述」
      const ic = sample().querySelector('.rt[data-retell="zz-check"]');
      if (!ic) { out.push({ where: '複述', kind: '白框右上角沒有複述圖示', detail: '' }); return; }
      if (/\S/.test(ic.textContent)) out.push({ where: '複述', kind: '複述圖示裡有字，會混進回答的文字', detail: ic.textContent });
      if (ic.dataset.tip !== '複述') out.push({ where: '複述', kind: '複述圖示的提示不是「複述」', detail: ic.dataset.tip || '' });
      if (!ic.classList.contains('on') || getComputedStyle(ic).opacity !== '1') out.push({ where: '複述', kind: '複述過的白框，圖示沒有一直顯示', detail: '' });
      const other = document.querySelector('#main .rt:not(.on)');
      if (other && matchMedia('(hover: hover)').matches && getComputedStyle(other).opacity !== '0') out.push({ where: '複述', kind: '沒複述過的白框，滑鼠不在上面時圖示也顯示著', detail: '' });
      const a = sample().getBoundingClientRect(), b = ic.getBoundingClientRect();
      if (Math.abs(b.right - a.right) > 20 || Math.abs(b.top - a.top) > 20) out.push({ where: '複述', kind: '複述圖示不在白框右上角', detail: '' });
      if (document.getElementById('btn-retells').hidden) out.push({ where: '複述', kind: '有過複述，頂欄沒有「複述」', detail: '' });
      ic.click();
    },
    () => {
      // 複述頁：看不到原來的回答；裡面的問答都在；每張自己畫的圖都能收進思維模型，收過的標出來
      if (!document.querySelector('#main .rt-head')) { out.push({ where: '複述頁', kind: '點複述圖示，沒開啟那頁複述', detail: '' }); return; }
      if (!document.querySelector('#main .qa[data-qa="zz-r1"]') || !document.querySelector('#main .qa[data-qa="zz-r2"]')) out.push({ where: '複述頁', kind: '複述頁裡的問答沒顯示', detail: '' });
      if (document.querySelector('#main .qa[data-qa="zz-check"]')) out.push({ where: '複述頁', kind: '複述頁裡還看得到原來的回答', detail: '' });
      if (document.querySelector('#main .rt')) out.push({ where: '複述頁', kind: '複述頁裡的回答也有複述圖示', detail: '' });
      const keeps = document.querySelectorAll('#main .qa[data-qa="zz-r1"] .keep');
      if (keeps.length !== 2) out.push({ where: '複述頁', kind: '複述頁裡每張自己畫的圖都要能收進思維模型', detail: '有 ' + keeps.length + ' 個' });
      if (!document.querySelector('#main .keep.on[data-i="2"]') || document.querySelector('#main .keep.on[data-i="1"]')) out.push({ where: '複述頁', kind: '收進思維模型的圖沒標對', detail: '' });
      if ([...keeps].some((k) => /\S/.test(k.textContent))) out.push({ where: '複述頁', kind: '收進思維模型的按鈕裡有字，會混進回答的文字', detail: '' });
      const vis = (el) => !!el && el.offsetParent !== null;
      const toc = document.querySelector('#stream .toc'), inl = document.querySelector('#stream .trail.inline');
      if (vis(toc)) {
        const gos = [...toc.querySelectorAll('.toc-i')].map((x) => x.dataset.go);
        if (!toc.querySelector('.toc-i.now[data-go="zz-rt"]') || gos.indexOf('~r') < 0 || gos.indexOf('~r') > gos.indexOf('zz-rt')) out.push({ where: '目錄', kind: '複述頁沒掛在「複述」下面，或沒標出這一頁', detail: gos.join() });
      }
      if (vis(inl)) {
        const li = inl.querySelectorAll('li');
        if (li.length !== 3 || !li[2].classList.contains('now') || !li[1].querySelector('[data-go="~r"]')) out.push({ where: '複述頁', kind: '「這一頁是怎麼來的」不是 開頭 → 複述 → 這一頁', detail: inl.textContent });
      }
      checkStream('複述頁');
      document.querySelector('#main .keep[data-i="1"]').click();
    },
    () => {
      const k = document.querySelector('#main .keep[data-i="1"]');
      if (!k || !k.classList.contains('on')) { out.push({ where: '複述頁', kind: '點「收進思維模型」沒收進', detail: '' }); return; }
      if (k.dataset.tip !== '已收進思維模型') out.push({ where: '複述頁', kind: '收進以後提示沒變', detail: k.dataset.tip || '' });
      k.click();
      if (document.querySelector('#main .keep.on[data-i="1"]')) out.push({ where: '複述頁', kind: '再點一下沒取消', detail: '' });
      document.querySelector('#main [data-goqa="zz-check"]').click();
    },
    () => {
      if (document.querySelector('#main .rt-head') || !document.querySelector('#main .qa[data-qa="zz-check"]')) { out.push({ where: '複述頁', kind: '點「看原回答」沒回到原來的白框', detail: '' }); return; }
      const f = document.querySelector('#main .flash');
      if (!f || !f.closest('.qa[data-qa="zz-check"]')) out.push({ where: '複述頁', kind: '回到原來的白框，沒閃一下', detail: '' });
      document.getElementById('btn-retells').click();
    },
    () => {
      // 複述合集：這個專案所有的複述，一次一張卡片；這一頁上沒有輸入框
      if (!document.querySelector('#main .rt-list .rt-card[data-go="zz-rt"]')) out.push({ where: '複述合集', kind: '合集裡沒有這次複述', detail: '' });
      if (!document.getElementById('ask-form').hidden) out.push({ where: '複述合集', kind: '合集頁上還有輸入框', detail: '' });
      if (!document.getElementById('btn-retells').classList.contains('on')) out.push({ where: '複述合集', kind: '在合集頁上，頂欄的「複述」沒標出來', detail: '' });
      checkStream('複述合集');
      const c = document.querySelector('.rt-card[data-go="zz-rt"]');
      if (c) c.click();
    },
    () => {
      if (!document.querySelector('#main .rt-head')) out.push({ where: '複述合集', kind: '點一張卡片沒開啟那頁複述', detail: '' });
      if (document.getElementById('ask-form').hidden) out.push({ where: '複述頁', kind: '複述頁沒有輸入框', detail: '' });
      document.querySelector('#stream .toc .toc-i[data-go="zz-t1"]').click();
    },
    () => {
      // 沒複述過的回答：點圖示，開一頁新的複述，還沒有問答，輸入框請他用自己的話講
      const ic = document.querySelector('#main .qa[data-qa="zz-n1"] .rt');
      if (!ic) { out.push({ where: '複述', kind: '備註頁裡的回答沒有複述圖示', detail: '' }); return; }
      if (ic.classList.contains('on')) out.push({ where: '複述', kind: '沒複述過的回答，圖示顯示成複述過了', detail: '' });
      ic.click();
    },
    () => {
      const head = document.querySelector('#main .rt-head');
      if (!head) { out.push({ where: '新複述', kind: '點沒複述過的回答上的圖示，沒開一頁新的複述', detail: '' }); return; }
      if (document.querySelector('#main .qa')) out.push({ where: '新複述', kind: '新開的複述頁裡不該有問答', detail: '' });
      if (!head.querySelector('[data-goqa="zz-n1"]')) out.push({ where: '新複述', kind: '新開的複述頁沒連回原來的回答', detail: '' });
      if (document.getElementById('ask-form').hidden || document.getElementById('ask-input').placeholder !== '用自己的話講講') out.push({ where: '新複述', kind: '新開的複述頁，輸入框不對', detail: document.getElementById('ask-input').placeholder });
      document.getElementById('main').click();
    },
    () => {
      if (!document.querySelector('#main .rt-head')) { out.push({ where: '新複述', kind: '在新開的複述頁裡點一下空白，這一頁就沒了', detail: '' }); return; }
      document.getElementById('btn-back').click();
    },
    () => {
      if (document.querySelector('#main .rt-head') || !document.querySelector('#main .qa[data-qa="zz-n1"]')) out.push({ where: '新複述', kind: '從新開的複述頁「返回」，沒回到原來那頁', detail: '' });
      const ic = document.querySelector('#main .qa[data-qa="zz-n1"] .rt');
      if (ic && ic.classList.contains('on')) out.push({ where: '新複述', kind: '一句沒說就走了，圖示卻顯示成複述過了', detail: '' });
      history.forward();
    },
    () => {
      if (!document.querySelector('#main .rt-head [data-goqa="zz-n1"]')) out.push({ where: '新複述', kind: '「返回」後再前進，那頁新開的複述沒回來', detail: '' });
      document.querySelector('#crumbs .crumb').click();
    },
    () => {
      // 刪除備註：側欄卡片上平時不露「刪除」；點一下只變成「確定刪除」，下面還掛著備註就說一共幾條；點別處恢復
      const card = document.querySelector('#rail .card[data-t="zz-t1"]');
      const d = card && card.querySelector('[data-del="zz-t1"]');
      if (!d) { out.push({ where: '刪除備註', kind: '側欄卡片上沒有「刪除」', detail: '' }); return; }
      if (!card.classList.contains('on') && getComputedStyle(d).visibility !== 'hidden') out.push({ where: '刪除備註', kind: '沒點開的卡片上「刪除」一直露著', detail: '' });
      d.click();
      const a = document.querySelector('#rail [data-del="zz-t1"]');
      if (!document.querySelector('#rail .card[data-t="zz-t1"]')) out.push({ where: '刪除備註', kind: '點一下「刪除」就刪了，沒讓確定', detail: '' });
      if (!a || !a.classList.contains('arm') || a.textContent !== '連下面 1 條備註一起刪' || getComputedStyle(a).visibility === 'hidden') out.push({ where: '刪除備註', kind: '點一下「刪除」，沒變成「確定刪除」，或沒說下面還掛著幾條備註', detail: a ? a.textContent : '' });
      document.getElementById('main').click();
      const b = document.querySelector('#rail [data-del="zz-t1"]');
      if (!b || b.classList.contains('arm') || b.textContent !== '刪除') out.push({ where: '刪除備註', kind: '點到別處，「確定刪除」沒恢復', detail: b ? b.textContent : '' });
      document.querySelector('#stream .toc .toc-i[data-go="zz-t2"]').click();
    },
    () => {
      // 備註頁頂上也能刪：點兩下，刪完回到它出自的那一頁
      const d = document.querySelector('#main .thread-head [data-del="zz-t2"]');
      if (!d) { out.push({ where: '刪除備註', kind: '備註頁頂上沒有「刪除」', detail: '' }); return; }
      d.click();
      const a = document.querySelector('#main .thread-head [data-del="zz-t2"]');
      if (!a || a.textContent !== '確定刪除') out.push({ where: '刪除備註', kind: '備註頁頂上點一下「刪除」，沒變成「確定刪除」', detail: a ? a.textContent : '' });
      if (a) a.click();
    },
    () => {
      if (document.querySelector('#main .qa[data-qa="zz-n3"]') || !document.querySelector('#main .qa[data-qa="zz-n1"]')) out.push({ where: '刪除備註', kind: '在備註頁上刪掉它，沒回到它出自的那一頁', detail: '' });
      if (document.querySelector('#rail .card[data-t="zz-t2"], #stream .toc .toc-i[data-go="zz-t2"], #main .cm[data-t="zz-t2"]')) out.push({ where: '刪除備註', kind: '刪掉的備註還在側欄、目錄或原文的劃線裡', detail: '' });
      document.querySelector('#crumbs .crumb').click();
    },
    () => {
      const d = document.querySelector('#rail [data-del="zz-t1"]');
      if (!d) { out.push({ where: '刪除備註', kind: '開頭那一頁的卡片上沒有「刪除」', detail: '' }); return; }
      d.click();
      document.querySelector('#rail [data-del="zz-t1"]').click();
      if (document.querySelector('#rail .card[data-t="zz-t1"], #stream .toc .toc-i[data-go="zz-t1"], #main .cm[data-t="zz-t1"]')) out.push({ where: '刪除備註', kind: '點兩下「刪除」，卡片、目錄裡的那一頁或原文的劃線還在', detail: '' });
      if (!document.querySelector('#main .qa[data-qa="zz-check"]')) out.push({ where: '刪除備註', kind: '刪了備註，原來的回答也不見了', detail: '' });
      checkStream('刪除備註以後');
    },
  ];
  let i = 0;
  function next() {
    if (i === steps.length) {
      for (const e of window.__VL_ERRORS) out.push({ where: '-', kind: '指令碼報錯', detail: e });
      const pre = document.createElement('pre');
      pre.id = 'vl-check';
      pre.textContent = JSON.stringify(out);
      document.body.appendChild(pre);
      return;
    }
    try { steps[i++](); } catch (e) { out.push({ where: '-', kind: '檢查指令碼出錯', detail: String(e) }); }
    setTimeout(next, 400);
  }
  setTimeout(next, 2500);
})();
</script>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vl-check-'));
const file = path.join(tmp, 'index.html');
fs.writeFileSync(file, pageHtml.replace('<div class="app"', probe + '\n<div class="app"').replace(/<\/html>\s*$/, runner + '\n</html>\n'));

let total = 0;
for (const [label, size] of [['寬屏', '1500,900'], ['中等視窗', '1143,1000'], ['大屏', '2048,1100'], ['手機', '390,844']]) {
  let dom = '';
  try {
    dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--window-size=${size}`, '--virtual-time-budget=20000', '--dump-dom', pathToFileURL(file).href],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'], timeout: 120000 });
  } catch (e) {
    console.error(`${label}：Chrome 沒跑完（${e.message.split('\n')[0]}）`);
    total++;
    continue;
  }
  const m = dom.match(/<pre id="vl-check">([\s\S]*?)<\/pre>/);
  if (!m) { console.error(`${label}：沒拿到檢查結果，頁面可能沒載入完。`); total++; continue; }
  const issues = JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
  const seen = new Set();
  const uniq = issues.filter((x) => { const k = x.where + x.kind + x.detail; if (seen.has(k)) return false; seen.add(k); return true; });
  if (!uniq.length) { console.log(`${label}（${size.replace(',', '×')}）：沒問題。自己畫的圖和現成格式都畫出來了，邊講邊畫的圖話在圖裡、翻過去變淡；備註對齊、能點開、單擊能展開成整頁、能標顏色；左邊的目錄只列頁、一頁一行、備註頁縮排、不貼正文；沒有備註的頁在視窗正中，大窗口裡跟著放大；能標記、能取消標記、問題裡也能標記、能加新備註；地圖一頁一塊、能跳，標記在地圖裡、點了能跳到那處標記，按住右鍵能拖動地圖；「返回」能一步步退回去，往上走不多記步，直接開啟的備註頁一層層往上，退到頭帶人出項目；複述圖示、複述頁、收進思維模型、複述合集、新開復述都對；備註能刪，點兩下才刪，連同下面掛著的一起刪。`); continue; }
  total += uniq.length;
  console.log(`${label}（${size.replace(',', '×')}）：${uniq.length} 處問題`);
  for (const x of uniq) console.log(`- [${x.where}] ${x.kind}${x.detail ? '：' + x.detail : ''}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(total ? 1 : 0);
