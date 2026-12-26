#!/usr/bin/env node
// 在 Windows 上做「Vibe Learning」：一個啟動腳本 launcher.vbs、圖示 icon.ico，和「開始」功能表裡的捷徑。
// 點捷徑，和在終端機裡執行 node serve.mjs 一樣：服務沒開就在後臺開起來，再在瀏覽器裡開啟首頁。不會跳出黑色視窗。
// 用法：node win/make-shortcut.mjs [放啟動腳本的資料夾]（預設 %LOCALAPPDATA%\Vibe Learning）
// 啟動腳本裡記著 node 和這個專案的位置，還有 claude 所在的資料夾。專案搬了家、Node 或 Claude Code 裝到了別處，重新執行一次。
// 代理：Windows 上從捷徑開啟的程式，會拿到使用者環境變數裡的 HTTPS_PROXY 等設定，不用另外處理。
// 圖示的原圖是 win/icon.svg（mac/icon.svg 裁掉四周的空白），icon.ico 是用它生成的。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.dirname(HERE);
export const NAME = 'Vibe Learning';
// 寫在捷徑的「註解」裡，用來認出捷徑是不是自己做的；同名的別的捷徑不動
const MARK = 'local.vibe-learning';
const ENV = ['VIBE_LEARNING_HOME', 'VIBE_LEARNING_PORT', 'VISUAL_LEARNING_HOME', 'VISUAL_LEARNING_PORT'];

export function defaultAppDir() {
  return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), NAME);
}

// Windows 的特殊資料夾（桌面可能被 OneDrive 搬走，不能寫死 ~/Desktop）
export function specialFolder(name) {
  try { return ps(`[Environment]::GetFolderPath('${name}')`).trim(); } catch { return ''; }
}

// 執行一段 PowerShell。用 -EncodedCommand 傳，不用擔心引號和中文
function ps(script) {
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand',
    Buffer.from('[Console]::OutputEncoding = [Text.Encoding]::UTF8\n' + script, 'utf16le').toString('base64')],
  { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
}
const psq = (s) => `'${String(s).replace(/'/g, "''")}'`;

// 找 claude：PATH 裡的 claude.exe / claude.cmd，或原生安裝的預設位置
export function findClaude() {
  const dirs = [...String(process.env.PATH ?? '').split(path.delimiter), path.join(os.homedir(), '.local', 'bin')];
  for (const ext of ['.exe', '.cmd']) for (const d of dirs) {
    if (d && fs.existsSync(path.join(d, 'claude' + ext))) return path.join(d, 'claude' + ext);
  }
  return '';
}

// 做一個捷徑。那裡已經有別的同名捷徑（不是自己做的）就不動，回傳 false
export function makeShortcut(lnk, appDir) {
  if (fs.existsSync(lnk)) {
    let desc = '';
    try { desc = ps(`(New-Object -ComObject WScript.Shell).CreateShortcut(${psq(lnk)}).Description`); } catch { /* 讀不出來就當不是 */ }
    if (!desc.includes(MARK)) return false;
  }
  fs.mkdirSync(path.dirname(lnk), { recursive: true });
  ps(`$s = (New-Object -ComObject WScript.Shell).CreateShortcut(${psq(lnk)})
$s.TargetPath = Join-Path $env:SystemRoot 'System32\\wscript.exe'
$s.Arguments = '"' + ${psq(path.join(appDir, 'launcher.vbs'))} + '"'
$s.WorkingDirectory = ${psq(appDir)}
$s.IconLocation = ${psq(path.join(appDir, 'icon.ico'))} + ',0'
$s.Description = ${psq(`在瀏覽器裡開啟 Vibe Learning（${MARK}）`)}
$s.Save()`);
  return true;
}

// 啟動腳本：隱藏視窗執行 node serve.mjs；沒開成就跳出對話框，把它說的話給使用者看
export function makeLauncher(appDir) {
  const claude = findClaude();
  const vbq = (s) => '"' + String(s).replace(/"/g, '""') + '"';
  const sets = ENV.filter((k) => process.env[k]).map((k) => `env(${vbq(k)}) = ${vbq(process.env[k])}`);
  if (claude) sets.push(`env("PATH") = ${vbq(path.dirname(claude) + path.delimiter)} & env("PATH")`);
  const vbs = `' 由 ${path.join(REPO, 'win', 'make-shortcut.mjs')} 生成。服務沒開就在後臺開起來，再在瀏覽器裡開啟首頁。
Option Explicit
Dim sh, env, fso, tmp, cmd, code, msg, st
Set sh = CreateObject("WScript.Shell")
Set env = sh.Environment("Process")
Set fso = CreateObject("Scripting.FileSystemObject")
${sets.join('\n')}
tmp = fso.BuildPath(sh.ExpandEnvironmentStrings("%TEMP%"), "vibe-learning-open.txt")
cmd = "cmd /d /c """ & ${vbq(vbq(process.execPath))} & " " & ${vbq(vbq(path.join(REPO, 'serve.mjs')))} & " > """ & tmp & """ 2>&1"""
code = sh.Run(cmd, 0, True)
If code <> 0 Then
  msg = ""
  If fso.FileExists(tmp) Then
    Set st = CreateObject("ADODB.Stream")
    st.Type = 2 : st.Charset = "utf-8" : st.Open : st.LoadFromFile tmp
    msg = st.ReadText : st.Close
  End If
  MsgBox msg, 16, "${NAME} 沒能開啟"
End If
`;
  fs.mkdirSync(appDir, { recursive: true });
  // Windows Script Host 讀 UTF-16 加 BOM 的檔案才認得中文
  fs.writeFileSync(path.join(appDir, 'launcher.vbs'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(vbs.replace(/\n/g, '\r\n'), 'utf16le')]));
  fs.copyFileSync(path.join(HERE, 'icon.ico'), path.join(appDir, 'icon.ico'));
  return claude;
}

// 直接執行：做啟動腳本和「開始」功能表的捷徑
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.platform !== 'win32') {
    console.error('只能在 Windows 上用。');
    process.exit(1);
  }
  const appDir = process.argv[2] ? path.resolve(process.argv[2]) : defaultAppDir();
  makeLauncher(appDir);
  const menu = process.env.VIBE_LEARNING_STARTMENU || specialFolder('Programs');
  const lnk = path.join(menu, NAME + '.lnk');
  if (makeShortcut(lnk, appDir)) console.log(`做好了：${lnk}\n可以在「開始」功能表裡找到它，按右鍵可以釘選到工作列。`);
  else console.log(`「開始」功能表裡已經有一個別的「${NAME}」，沒有動它。啟動腳本在 ${path.join(appDir, 'launcher.vbs')}。`);
}
