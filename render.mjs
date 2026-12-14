// 學習頁的生成和檢查。服務每次開啟一個學習專案，都用這裡現場把 topic.json 和回答格式（answer-spec.md）
// 填進 template.html；改了模板，所有專案下次開啟就是新的。build.mjs、check.mjs 也用這裡。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const str = (v) => typeof v === 'string' && v.trim();
const arr = (v) => (Array.isArray(v) ? v : []);

// 嵌進 <script> 裡的 JSON：轉義 <，避免內容裡的 </script> 提前結束指令碼
export const embed = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
export const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// 學習頁：模板 + 這個專案的 topic.json + 回答格式
export function renderTopic(dir) {
  const topic = readJson(path.join(dir, 'topic.json'));
  if (!topic) return null;
  const spec = fs.readFileSync(path.join(HERE, 'answer-spec.md'), 'utf8');
  const template = fs.readFileSync(path.join(HERE, 'template.html'), 'utf8');
  return '<!DOCTYPE html>\n<html lang="zh-TW">\n' + template
    .replace('__TITLE__', () => escapeHtml(topic.title || 'Vibe Learning'))
    .replace('__TOPIC_JSON__', () => embed(topic))
    .replace('__SPEC_JSON__', () => embed(spec)) + '\n</html>\n';
}

// 頁面程式碼最後改動的時間：模板或回答格式改了，開著的頁面就重新整理
export function codeRev() {
  const m = (f) => { try { return fs.statSync(path.join(HERE, f)).mtimeMs; } catch { return 0; } };
  return Math.max(m('template.html'), m('answer-spec.md'), m('home.html'));
}

// 首頁用：每個學習專案的標題、問了幾個問題、最後問的是什麼、什麼時候
const topicDirs = (root) => { try { return fs.readdirSync(root).filter((d) => SLUG.test(d) && fs.existsSync(path.join(root, d, 'topic.json'))); } catch { return []; } };
function readQAs(root, slug) {
  try {
    return fs.readdirSync(path.join(root, slug, 'data', 'qa')).filter((n) => n.endsWith('.json'))
      .map((n) => readJson(path.join(root, slug, 'data', 'qa', n))).filter((q) => q && str(q.q));
  } catch { return []; /* 還沒有問答 */ }
}
export function listTopics(root) {
  return topicDirs(root).map((slug) => {
    const topic = readJson(path.join(root, slug, 'topic.json')) ?? {};
    const qas = readQAs(root, slug);
    qas.sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')));
    // 複述頁裡說的話不算問題；什麼時候用過，複述也算。課程專案裡預先放好的筆記（帶 lesson）不算問題
    const retold = new Set(qas.filter((q) => q.retell && q.thread).map((q) => q.thread));
    const asked = qas.filter((q) => !retold.has(q.thread) && !q.lesson);
    const last = asked[asked.length - 1];
    return {
      slug,
      title: str(topic.title) ? topic.title : slug,
      scope: str(topic.scope) ? topic.scope : '',
      count: asked.length,
      last: last ? last.q : '',
      at: qas[qas.length - 1]?.at || topic.createdAt || '',
      preparing: !!topic.preparing,
      // 課程專案：屬於哪門課、第幾集。首頁把同一門課的幾集收成一張卡片，點進去是這門課的頁
      course: topic.course && str(topic.course.name) ? { id: str(topic.course.id) ? topic.course.id : topic.course.name, name: topic.course.name, no: topic.course.no, total: topic.course.total, teacher: topic.course.teacher || '', duration: topic.course.duration || '' } : null,
    };
  }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

// 首頁用：學習者在複述頁裡收進來的思維模型（圖上記著 kept），所有專案的，最近收的在前
export function listModels(root) {
  const out = [];
  for (const slug of topicDirs(root)) {
    const topic = readJson(path.join(root, slug, 'topic.json')) ?? {};
    for (const qa of readQAs(root, slug)) {
      arr(qa.blocks).forEach((b, i) => {
        if (b?.t !== 'view' || b.kind !== 'draw' || !str(b.kept) || !str(b.svg)) return;
        out.push({ slug, project: str(topic.title) ? topic.title : slug, qa: qa.id, thread: qa.thread || '', i, title: str(b.title) ? b.title : '', alt: str(b.alt) ? b.alt : '', svg: b.svg, at: b.kept });
      });
    }
  }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

// 檢查一個專案的 topic.json 和問答。頁面會盡量照樣顯示，這裡只給提醒
const KINDS = ['draw', 'steps', 'tree', 'web', 'flow', 'compare', 'cause', 'analogy', 'layers', 'instance', 'timeline', 'scale', 'formula'];
const WREL = ['contains', 'partOf', 'isa', 'kind', 'needs', 'usedBy', 'causes', 'because', 'contrast', 'extends', 'example'];

export function checkTopic(dir) {
  const errors = [];
  const warnings = [];
  const need = (cond, msg) => { if (!cond) errors.push(msg); };
  const topic = readJson(path.join(dir, 'topic.json'));
  if (!topic) return { errors: [`讀不了 ${path.join(dir, 'topic.json')}`], warnings, count: 0 };
  need(SLUG.test(topic.slug ?? ''), 'slug 只能用小寫字母、數字和連字元');
  need(path.basename(dir) === topic.slug, `slug「${topic.slug}」要和目錄名「${path.basename(dir)}」一樣`);
  need(str(topic.title), '缺 title');
  need(str(topic.learner), '缺 learner：學習者是誰、會什麼、為什麼學');
  if (!str(topic.scope)) warnings.push('沒有 scope：這次想弄懂什麼，一句話');
  if (topic.sources != null) need(Array.isArray(topic.sources) && topic.sources.every((s) => str(s?.path) || str(s?.url)), 'sources 每一項要有 path 或 url');
  if (!str(topic.brief)) warnings.push('沒有 brief（底稿）：網頁上的 AI 只能靠自己的知識和現查');
  if (!topic.course && (!Array.isArray(topic.starters) || !topic.starters.length)) warnings.push('沒有 starters：2 到 4 個可以從這裡問起的問題');

  let files = [];
  try { files = fs.readdirSync(path.join(dir, 'data', 'qa')).filter((n) => n.endsWith('.json')); } catch { /* 還沒有問答 */ }
  const ids = new Set(files.map((n) => n.slice(0, -5)));
  for (const n of files) {
    let qa;
    try { qa = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'qa', n), 'utf8')); } catch (e) { errors.push(`問答 ${n}：不是合法 JSON（${e.message}）`); continue; }
    const at = `問答 ${n}`;
    if (!str(qa.id) || qa.id + '.json' !== n) errors.push(`${at}：id 要和檔名一樣`);
    if (!str(qa.q)) errors.push(`${at}：缺 q（問題）`);
    if (!str(qa.at)) errors.push(`${at}：缺 at（時間）`);
    if (qa.retell != null && (!str(qa.retell.qa) || !str(qa.thread))) errors.push(`${at}：retell 要有 qa，問答要有 thread`);
    else if (qa.retell && !ids.has(qa.retell.qa)) warnings.push(`${at}：複述的那個回答（${qa.retell.qa}）找不到了`);
    const blocks = Array.isArray(qa.blocks) ? qa.blocks : [];
    if (!blocks.length) errors.push(`${at}：blocks 是空的`);
    if (!blocks.some((b) => b?.t === 'view') && !qa.lesson) warnings.push(`${at}：沒有視覺化（view）`);
    blocks.forEach((b, i) => checkBlock(b, `${at} 第 ${i + 1} 塊`, warnings));
  }
  return { errors, warnings, count: files.length };
}

function checkBlock(b, at, warnings) {
  if (!b || !['text', 'view', 'saved', 'img', 'fold'].includes(b.t)) { warnings.push(`${at}：t 只能是 text / view / saved / img / fold`); return; }
  if (b.t === 'text' && !str(b.md)) warnings.push(`${at}：text 缺 md`);
  if (b.t === 'img' && !(Array.isArray(b.items) && b.items.length && b.items.every((it) => str(it?.src)))) warnings.push(`${at}：img 要有 items，每一項要有 src`);
  if (b.t === 'fold' && (!str(b.title) || !str(b.md))) warnings.push(`${at}：fold 要有 title 和 md`);
  if (b.t !== 'view') return;
  if (!KINDS.includes(b.kind)) { warnings.push(`${at}：kind「${b.kind}」不認識，只能是 ${KINDS.join(' / ')}`); return; }
  const list = (v) => (Array.isArray(v) ? v : []);
  const bad = (msg) => warnings.push(`${at}（${b.kind}）：${msg}`);
  const k = b.kind;
  const svgOk = (svg, where) => {
    if (!/^\s*<svg[\s>]/i.test(svg ?? '')) bad(where + 'svg 要是一個完整的 <svg>');
    else if (!/viewBox=/.test(svg)) bad(where + 'svg 要寫 viewBox');
    if (String(svg ?? '').length > 30000) bad(where + 'svg 太大了（超過 30KB）');
  };
  if (k === 'draw') svgOk(b.svg, '');
  if (k === 'steps') {
    const n = list(b.steps).length;
    if (n < 2) bad('steps 至少兩步');
    if (typeof b.svg === 'string') {
      // 一張圖分幾頁亮出來：圖裡的東西標 data-step="2"（第 2 頁起）或 "2-3"（只在這幾頁），每一步只寫說明
      svgOk(b.svg, '');
      list(b.steps).forEach((s, i) => { if (!str(s?.md) && !str(s?.say)) bad(`第 ${i + 1} 步缺 say（畫在圖裡的那句話）或 md（圖上面的說明）`); });
      const marks = [...b.svg.matchAll(/data-step=(?:"([^"]*)"|'([^']*)')/g)].map((m) => m[1] ?? m[2]);
      if (!marks.length) bad('圖裡沒有標 data-step，翻頁時圖不會變');
      for (const v of marks) {
        const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(v);
        if (!m) bad(`data-step「${v}」只能寫成「2」或「2-3」`);
        else if (+m[1] < 1 || +m[1] > n || (m[2] != null && +m[2] < +m[1])) bad(`data-step「${v}」超出了 1 到 ${n} 頁`);
      }
    } else list(b.steps).forEach((s, i) => svgOk(s?.svg, `第 ${i + 1} 步的 `));
  }
  if (k === 'tree' && !str(b.root?.name)) bad('root 要有 name');
  if (k === 'web') {
    if (!str(b.center?.name)) bad('center 要有 name');
    if (!list(b.links).length) bad('links 不能為空');
    for (const l of list(b.links)) if (!WREL.includes(l?.rel)) bad(`rel「${l?.rel}」只能是 ${WREL.join(' / ')}`);
    if (list(b.links).length > 10) bad('links 超過 10 個，畫不下');
  }
  if (k === 'flow') {
    if (!list(b.steps).length) bad('steps 不能為空');
    const actors = new Set(list(b.actors).map((a) => a?.id));
    if (actors.size) for (const s of list(b.steps)) for (const f of ['from', 'to', 'at']) if (s?.[f] != null && !actors.has(s[f])) bad(`步驟「${s?.title}」的 ${f}「${s[f]}」不在 actors 裡`);
  }
  if (k === 'compare') {
    const n = list(b.items).length;
    if (n < 2) bad('items 至少兩樣');
    for (const r of list(b.rows)) if (list(r?.values).length !== n) bad(`行「${r?.aspect}」的 values 數量要和 items 一樣`);
  }
  if (k === 'cause' && list(b.chain).length < 2) bad('chain 至少兩環');
  if (k === 'analogy' && (!list(b.pairs).length || !str(b.breaks))) bad('要有 pairs 和 breaks（哪裡不像）');
  if (k === 'layers' && list(b.layers).length < 2) bad('layers 至少兩層');
  if (k === 'instance' && !str(b.code) && !list(b.rows).length) bad('要有 code 或 rows');
  if (k === 'timeline' && !list(b.events).length) bad('events 不能為空');
  if (k === 'scale' && !list(b.items).every((it) => Number.isFinite(Number(it?.value)))) bad('items 的 value 要是數字');
  if (k === 'formula' && !str(b.tex)) bad('要有 tex');
}
