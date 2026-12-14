#!/usr/bin/env node
// 裝好以後做的事：install.sh（Mac）或 install.ps1（Windows）最後執行它。圖示壞了、程式挪了地方，也可以單獨執行：node setup.mjs
//   1. 確認 Claude Code 在、登入了
//   2. 做「Vibe Learning」圖示：Mac 在「應用程式」裡（mac/make-app.mjs），Windows 在「開始」功能表裡（win/make-shortcut.mjs）
//   3. 桌面上放一個指向它的快捷方式
//   4. 開啟它：服務在後臺開起來，瀏覽器開啟首頁
//   5. 列印幾句用法
// 測試用的環境變數：VIBE_LEARNING_APP_DIR（圖示放哪）、VIBE_LEARNING_DESKTOP（快捷方式放哪）、VIBE_LEARNING_NO_OPEN（不開啟）、
// VIBE_LEARNING_STARTMENU（Windows：「開始」功能表的捷徑放哪）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WIN = process.platform === 'win32';
const win = WIN ? await import('./win/make-shortcut.mjs') : null;
const NAME = 'Vibe Learning';
const DATA = process.env.VIBE_LEARNING_HOME || process.env.VISUAL_LEARNING_HOME || path.join(os.homedir(), '.vibe-learning');
const PORT = Number(process.env.VIBE_LEARNING_PORT || process.env.VISUAL_LEARNING_PORT) || 4178;
const APP_DIR = process.env.VIBE_LEARNING_APP_DIR || (WIN ? win.defaultAppDir() : writable('/Applications') ? '/Applications' : path.join(os.homedir(), 'Applications'));
// Windows 的桌面可能被 OneDrive 搬走，問系統要
const DESKTOP = process.env.VIBE_LEARNING_DESKTOP || (WIN && win.specialFolder('Desktop')) || path.join(os.homedir(), 'Desktop');
const APP = path.join(APP_DIR, NAME + '.app');
const notes = [];

if (process.platform !== 'darwin' && !WIN) {
  console.error('Vibe Learning 目前只支援 Mac 和 Windows。');
  process.exit(1);
}

// 1. Claude Code
let claude = '';
if (WIN) claude = win.findClaude();
else try { claude = execFileSync('/bin/sh', ['-c', 'command -v claude'], { encoding: 'utf8' }).trim(); } catch { /* 沒有 */ }
if (!claude) {
  console.error('找不到 Claude Code（claude 命令）。先裝好它並登入，再執行一次。');
  process.exit(1);
}
try {
  // npm 裝的 claude.cmd 要經過 cmd 才能執行；路徑可能有空格，所以加引號
  const st = JSON.parse(execFileSync(/\.cmd$/i.test(claude) ? `"${claude}"` : claude, ['auth', 'status'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000, windowsHide: true, shell: /\.cmd$/i.test(claude) }));
  if (st && st.loggedIn === false) notes.push(`Claude Code 還沒登入：在${WIN ? '終端機（PowerShell）' : '終端'}執行 claude，照提示登入一次，再回來用。`);
} catch { /* 老版本沒有這條命令，不管它 */ }

// 2. 圖示
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(APP_DIR, { recursive: true });
if (WIN) execFileSync(process.execPath, [path.join(HERE, 'win', 'make-shortcut.mjs'), APP_DIR], { stdio: 'inherit' });
else execFileSync(process.execPath, [path.join(HERE, 'mac', 'make-app.mjs'), APP_DIR], { stdio: 'inherit' });

// 3. 桌面快捷方式；那裡已經有別的同名東西就不動
if (WIN) {
  const link = path.join(DESKTOP, NAME + '.lnk');
  try {
    if (win.makeShortcut(link, APP_DIR)) console.log(`桌面上放了捷徑：${link}`);
    else console.log(`桌面上已經有一個「${NAME}」，沒有動它。`);
  } catch {
    notes.push(`桌面上的捷徑沒放上。可以在「開始」功能表裡找到 ${NAME}，按右鍵釘選到工作列。`);
  }
} else {
  // Mac：一個指向圖示的連結
  const link = path.join(DESKTOP, NAME);
  try {
    let st = null;
    try { st = fs.lstatSync(link); } catch { /* 沒有 */ }
    if (st && st.isSymbolicLink()) fs.unlinkSync(link);
    if (!st || st.isSymbolicLink()) {
      fs.symlinkSync(APP, link);
      console.log(`桌面上放了快捷方式：${link}`);
    } else console.log(`桌面上已經有一個「${NAME}」，沒有動它。`);
  } catch {
    notes.push(`桌面上的快捷方式沒放上（沒有許可權）。可以在「應用程式」裡找到 ${NAME}，把它拖到桌面或程式塢。`);
  }
}

// 4. 開啟：圖示會把服務開起來（程式碼更新過就重啟），再開啟瀏覽器
let up = false;
if (!process.env.VIBE_LEARNING_NO_OPEN) {
  try {
    if (WIN) execFileSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wscript.exe'), [path.join(APP_DIR, 'launcher.vbs')], { windowsHide: true });
    else execFileSync('/usr/bin/open', [APP]);
    for (let i = 0; i < 60 && !up; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try { up = (await (await fetch(`http://127.0.0.1:${PORT}/__vl`, { signal: AbortSignal.timeout(500) })).json()).app === 'vibe-learning'; } catch { /* 還沒起來 */ }
    }
  } catch { /* 下面說 */ }
  if (!up) notes.push(`首頁沒能自動開啟。點一下「${NAME}」圖示試試；還不行，看日誌 ${path.join(DATA, 'server.log')}。`);
}

// 5. 用法
console.log(`
✓ Vibe Learning 裝好了。${up ? '瀏覽器裡已經打開了首頁。' : ''}

以後怎麼開啟
  · 點桌面上的「${NAME}」（${WIN ? '「開始」功能表裡也有，按右鍵可以釘選到工作列' : '「應用程式」裡也有，可以拖到程式塢'}）
  · 或者在 Claude Code 裡打 /vibe-learning

怎麼用
  1. 在首頁寫一句想學的東西，按 Enter。AI 一邊講一邊畫圖；有先後的事，圖會分幾頁，點「下一步」往下翻。
  2. 哪一段沒看懂，用滑鼠選中它，點「問 Claude」，問答會掛在旁邊。
  3. 想看看自己懂沒懂：滑鼠移到回答上，點右上角的複述圖示，用自己的話講一遍，AI 會把你講的畫出來，幫你改對。

要知道的
  · 用的是你自己 Claude Code 的額度。每個回答都用 Opus 認真想，比平時聊天花得多。
  · 學習記錄只存在這臺電腦上（${DATA.replace(os.homedir(), '~')}）。
  · AI 只讀得到每個學習專案自己的資料夾。想讓它講你電腦上的程式碼、軟體，在 Claude Code 裡說「讓 Vibe Learning 能讀我電腦上的檔案」。
  · 更新：在 Claude Code 裡說「更新 Vibe Learning」。
${notes.length ? '\n還要注意\n' + notes.map((n) => '  · ' + n).join('\n') + '\n' : ''}`);

function writable(dir) {
  try { fs.accessSync(dir, fs.constants.W_OK); return true; } catch { return false; }
}
