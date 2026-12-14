#!/usr/bin/env node
// 在 Mac 上做一個「Vibe Learning.app」：雙擊它，和在終端裡執行 node serve.mjs 一樣，
// 服務沒開就在後臺開起來，再在瀏覽器裡開啟首頁。它自己沒有視窗。
// 用法：node mac/make-app.mjs [放在哪個資料夾]（預設 /Applications，寫不進去就放 ~/Applications）
// 應用裡記著 node 和這個專案的位置，還有現在終端裡的 PATH（從程式塢、啟動臺開啟的應用拿不到終端的 PATH，
// 就找不到 claude）。專案搬了家、命令列工具裝到了別處，重新執行一次。
// 上網要走代理、代理寫在 ~/.zshrc 這類檔案裡的：應用每次開啟時從登入 shell 裡取一次代理設定，交給 claude。
// 圖示的原圖是 icon.svg，icon.icns 是用它生成的。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.dirname(HERE);
const NAME = 'Vibe Learning';
const ID = 'local.visual-learning';
const ENV = ['VIBE_LEARNING_HOME', 'VIBE_LEARNING_PORT', 'VISUAL_LEARNING_HOME', 'VISUAL_LEARNING_PORT'];

if (process.platform !== 'darwin') {
  console.error('只能在 Mac 上用。');
  process.exit(1);
}

const dest = process.argv[2] ? path.resolve(process.argv[2]) : writable('/Applications') ? '/Applications' : path.join(os.homedir(), 'Applications');
const app = path.join(dest, NAME + '.app');

// 同名的別的應用不動
if (fs.existsSync(app)) {
  let id = '';
  try { id = execFileSync('/usr/bin/defaults', ['read', path.join(app, 'Contents', 'Info.plist'), 'CFBundleIdentifier'], { encoding: 'utf8' }).trim(); } catch { /* 讀不出來就當不是 */ }
  if (id !== ID) {
    console.error(`${app} 已經有一個別的應用了，沒有動它。`);
    process.exit(1);
  }
  fs.rmSync(app, { recursive: true });
}

const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
const exports = [['PATH', process.env.PATH], ...ENV.map((k) => [k, process.env[k]])].filter(([, v]) => v).map(([k, v]) => `export ${k}=${q(v)}`);
const launcher = `#!/bin/bash
# 由 ${q(path.join(REPO, 'mac', 'make-app.mjs'))} 生成。服務沒開就在後臺開起來，再在瀏覽器裡開啟首頁。
${exports.join('\n')}
# 代理：從登入 shell 裡取（最多等 5 秒），只認這幾個變數
while IFS= read -r line; do
  case "$line" in
    http_proxy=*|https_proxy=*|all_proxy=*|no_proxy=*|HTTP_PROXY=*|HTTPS_PROXY=*|ALL_PROXY=*|NO_PROXY=*) export "$line" ;;
  esac
done < <(/usr/bin/perl -e 'alarm 5; exec @ARGV' "\${SHELL:-/bin/zsh}" -lic 'echo __VIBE_ENV__; env' 2>/dev/null </dev/null | /usr/bin/sed -n '/^__VIBE_ENV__$/,$p')
out=$(${q(process.execPath)} ${q(path.join(REPO, 'serve.mjs'))} 2>&1) && exit 0
/usr/bin/osascript - "$out" <<'EOF'
on run argv
  display alert "${NAME} 沒能開啟" message (item 1 of argv) as critical
end run
EOF
`;

const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key><string>${ID}</string>
  <key>CFBundleName</key><string>${NAME}</string>
  <key>CFBundleDisplayName</key><string>${NAME}</string>
  <key>CFBundleExecutable</key><string>launcher</string>
  <key>CFBundleIconFile</key><string>icon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.1</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSUIElement</key><true/>
</dict>
</plist>
`;

const contents = path.join(app, 'Contents');
fs.mkdirSync(path.join(contents, 'MacOS'), { recursive: true });
fs.mkdirSync(path.join(contents, 'Resources'), { recursive: true });
fs.writeFileSync(path.join(contents, 'Info.plist'), plist);
fs.writeFileSync(path.join(contents, 'MacOS', 'launcher'), launcher, { mode: 0o755 });
fs.copyFileSync(path.join(HERE, 'icon.icns'), path.join(contents, 'Resources', 'icon.icns'));
// 讓訪達、程式塢馬上認出新圖示
try {
  execFileSync('/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister', ['-f', app]);
} catch { /* 認不出來也能用，過一會兒圖示會自己出來 */ }
console.log(`做好了：${app}\n可以拖到程式塢裡。`);

function writable(dir) {
  try { fs.accessSync(dir, fs.constants.W_OK); return true; } catch { return false; }
}
