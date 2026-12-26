---
name: vibe-learning
description: 開啟 Vibe Learning：一個在本機網頁裡學東西的小程式，問一句，AI 邊講邊畫一張圖講給你聽。使用者說「/vibe-learning」「開啟 Vibe Learning」「開啟學習頁」「我想學 X」「用 Vibe Learning 學 X」「Vibe Learning 怎麼用」「更新 Vibe Learning」「讓 Vibe Learning 能讀我電腦上的檔案」「Vibe Learning 打不開 / 報錯」「解除安裝 Vibe Learning」時使用。
---

# Vibe Learning

這個 skill 所在的資料夾（上面寫的 Base directory，一般是 `~/.claude/skills/vibe-learning`）就是整個程式。學是在瀏覽器的網頁裡學，Claude Code 只負責開啟、更新、修問題。跟使用者說話用繁體中文、台灣用語、用大白話，不講技術細節，除非他問。

下面的命令裡，`$VL` 指這個資料夾。Mac 和 Windows 的命令不一樣的地方，分開寫；先看清這臺電腦是哪一種。Windows 上 Claude Code 的 Bash 是 Git Bash，下面 Windows 的命令照樣能在裡面跑。

## 開啟

Mac：

```
open -a "Vibe Learning"
```

Windows：

```
node "$VL/serve.mjs"
```

它會在後臺開好本機服務（`http://127.0.0.1:4178`），再在瀏覽器裡開啟首頁。Mac 上找不到這個應用，執行 `node "$VL/setup.mjs"` 重新做圖示、開啟首頁（沒有 `node` 命令，Mac 就用 `~/.vibe-learning/_node/bin/node`，Windows 用 `~/.vibe-learning/_node/node.exe`）。

開啟以後，用一兩句話告訴他首頁在瀏覽器裡開好了。他是第一次用、或者問怎麼用，照下面「怎麼用」講給他。

## 我想學 X

先照「開啟」把服務開起來，等 `curl -s --noproxy '*' http://127.0.0.1:4178/__vl` 有回應，再替他開一個專案（`<他的原話>` 照原樣放進 JSON）：

```
curl -s --noproxy '*' -X POST -H 'Content-Type: application/json' -H 'Origin: http://127.0.0.1:4178' -d '{"q":"<他的原話>"}' http://127.0.0.1:4178/api/new
```

拿到 `slug` 後在瀏覽器開啟 `http://127.0.0.1:4178/<slug>/?ask=<他的原話，URL 編碼>`，頁面會自己開始回答這句話。Mac 用 `open "<網址>"`；Windows 用 `rundll32 url.dll,FileProtocolHandler "<網址>"`（不要用 `start`：網址裡的 `&` 會被 cmd 弄斷）。告訴他回答在瀏覽器裡。

## 怎麼用（講給他聽）

- 在首頁寫一句想學的東西，按 Enter。AI 一邊講一邊畫圖；有先後的事，圖會分幾頁，點「下一步」往下翻。
- 哪一段沒看懂，用滑鼠選中它，點「問 Claude」，問答會掛在旁邊；還能在旁邊接著追問，或者點開成一整頁。
- 想看看自己懂沒懂：滑鼠移到回答上，點右上角的複述圖示，用自己的話講一遍，AI 會把他講的畫出來、幫他改對。改好的圖能收進首頁的「思維模型」。
- 用的是他自己 Claude Code 的額度，每個回答用 Opus，比平時聊天花得多。學習記錄只存在這臺電腦的 `~/.vibe-learning/` 裡。

## 更新

Mac：

```
bash "$VL/install.sh"
```

Windows：

```
powershell -NoProfile -ExecutionPolicy Bypass -File "$VL/install.ps1"
```

會下載最新版、重新做圖示、重啟服務，學習記錄不動。跑完把最後那段「裝好了」的話照著告訴他。

## 讓它能讀電腦上的檔案

頁面上的 AI 預設只讀得到每個學習專案自己的資料夾。他想讓它講自己電腦上的程式碼、軟體、設定時，先用一句話說清：開啟以後它能讀這臺電腦上的所有檔案；它也會上網查資料，網頁裡萬一藏著騙 AI 的話，可能被騙去讀私人檔案。他同意了，在 `~/.vibe-learning/settings.json` 裡寫 `{"readAnywhere": true}`（檔案已經有別的內容就只加這一項），下一次提問起生效。想關掉，刪掉這一項。

## 出問題

- **點圖示沒反應、首頁打不開**：執行 `node "$VL/serve.mjs"` 看它說什麼；日誌在 `~/.vibe-learning/server.log`。埠被佔了，告訴他是哪個程式佔的。Windows 上點捷徑出錯，會跳出一個對話框，裡面就是這段話。
- **頁面上說「找不到 claude 命令」**：Claude Code 換了位置或者重灌過，執行 `node "$VL/setup.mjs"` 重新做圖示。
- **頁面上說「沒有登入」**：讓他在終端機執行 `claude`，照提示登入。
- **頁面上說「連不上 Claude」**：先看終端機裡的 Claude Code 能不能用。他上網要開代理的話，讓他開啟代理。Mac：代理寫在 `~/.zshrc` 裡的，圖示每次開啟會自己讀到。Windows：代理要寫在使用者的環境變數裡（`HTTPS_PROXY` 等，「編輯您帳戶的環境變數」），捷徑開啟時會讀到。改過代理要重新點一下圖示（服務已經開著的，先執行 `node "$VL/serve.mjs" stop`）。
- **用量到上限**：等額度恢復再問。

## 解除安裝

先 `node "$VL/serve.mjs" stop`，再刪掉圖示和 `$VL` 這個資料夾：

- Mac：「應用程式」裡的 `Vibe Learning.app`、桌面上的「Vibe Learning」快捷方式。
- Windows：「開始」功能表裡的 `Vibe Learning.lnk`（在 `$APPDATA/Microsoft/Windows/Start Menu/Programs/`）、桌面上的 `Vibe Learning.lnk`、啟動腳本的資料夾 `$LOCALAPPDATA/Vibe Learning/`。

學習記錄在 `~/.vibe-learning/`，要不要刪問他。

## 改它

想改頁面、回答的樣子，或者換成別的 AI，在 `$VL` 裡開一個 Claude Code 會話，先讀 `AGENTS.md`。
