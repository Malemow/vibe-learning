# Vibe Learning：給維護它的 AI 看

新開一個會話，先讀這一頁：產品是什麼、怎麼運轉、改東西要守的規矩。在這個目錄裡開會話，Claude Code 會自動讀到它（`CLAUDE.md` 引用了它），Codex 也會讀。給人看的說明在 `README.md`；頁面和回答為什麼是現在這樣，在 `docs/design.md`。

**本機如果有 `local/` 資料夾**（不進 git），裡面是維護者自己的筆記，先讀 `local/NOTES.md`，它補充、也優先於這一頁。

學習者用繁體中文（台灣），回覆一律用繁體中文、台灣用語，不用簡體字，用大白話，少用縮寫和行話。

## 一分鐘瞭解

一個在自己電腦上執行的學習小產品。學習者在首頁寫一句想學的，AI 回答，每個回答配一張 AI 自己畫的圖（SVG），幫他在腦子裡搭起模型；講的是有先後的事，這張圖分幾頁亮出來，邊講邊畫：每頁出一個變化，講它的話就畫在圖裡、挨著它（`answer-spec.md`「一步步翻」）。回答裡哪段沒懂，選中它接著問，問答掛在旁邊的備註裡，備註還能展開成整頁；左邊的目錄、頂上的地圖記著一路是怎麼問下來的。想檢查自己懂沒懂，點白框右上角的圖示開一頁複述，用自己的話講，AI 把他講的模型畫出來、和正確的對比、改正；改好的圖可以收進首頁的「思維模型」。

```
瀏覽器裡的頁面  ⇄  serve.mjs（本機服務，127.0.0.1:4178）  ⇄  claude -p（學習者自己的 Claude Code 登入和額度）
                         │
                  ~/.vibe-learning/<專案>/：topic.json、data/qa/<id>.json、files/
```

- **裝**：`install.sh`（Mac）或 `install.ps1`（Windows）把這個資料夾放到 `~/.claude/skills/vibe-learning/`（它本身就是一個 Claude Code skill，`SKILL.md` 在根目錄），沒有合適的 Node 就下載一份放進 `~/.vibe-learning/_node/`，再執行 `setup.mjs`：做圖示（Mac 是「應用程式」裡的 .app，Windows 是「開始」功能表的捷徑）、桌面放快捷方式、開啟首頁。再執行一次安裝腳本就是更新。
- **開啟**：點「Vibe Learning」圖示，或者 `node serve.mjs`，兩者一樣：服務沒開就在後臺開起來，再在瀏覽器裡開啟首頁 `http://127.0.0.1:4178/`。服務一直開到關機。在 Claude Code 裡打 `/vibe-learning` 也行（照 `SKILL.md` 開啟圖示）。
- **開新專案**：首頁寫一句話 → `POST /api/new` 建好 `<專案>/topic.json`（帶 `preparing`）→ 頁面跳到 `/<專案>/?ask=<原話>`，自己開始回答這句話。同時服務在後臺（`prepareTopic`）照 `topic-spec.md` 讓 AI 起標題、寫底稿、找資料、想幾個接著問的問題，寫回 `topic.json`；頁面發現它變了，不重新整理就換上新標題。
- **提問**：`template.html` 裡的 `buildPrompt()` 把材料拼成一條訊息：學習者是誰、專案、資料在哪、底稿、`answer-spec.md` 全文、這一頁是怎麼一路長出來的、這一頁最近 5 個問答、是不是在備註卡片裡問的、問題本身。發到 `api/ask`，服務用 `runAgent()` 起 `claude -p`（Opus，思考力度 high）。回答是一行一個 JSON（文字塊、圖塊），服務邊收邊轉給頁面，頁面邊收邊畫，寫完存成 `data/qa/<id>.json`。
- **AI 能碰什麼**：能上網查；預設只讀得到這個專案的資料夾和 `sources` 裡寫的路徑（資料目錄的 `settings.json` 裡 `readAnywhere: true` 時整臺電腦都讀得到）；只能往專案的 `files/` 裡寫；不能執行命令。見 `serve.mjs` 的 `CLAUDE_TOOLS`。
- **頁面自己更新**：開著的頁面每兩秒問一次 `api/rev`。`template.html`、`home.html`、`answer-spec.md` 改了就重新整理；`topic.json` 變了就重新取專案資訊。

## 換成別的 AI（Codex 等）

只有 `serve.mjs` 的 `startAgent()` 在調 `claude -p`：輸入是一段文字（提示詞），輸出要邊寫邊交出文字（`onDelta`），查資料時報個狀態（`onStatus`），最後給出全文。換成別的命令列 AI，改這一個函式，再照 `CLAUDE_TOOLS` 的意思給它同樣的許可權（能上網、只讀專案資料夾、只寫 `files/`、不能執行命令）。畫圖的質量要實際問幾個問題看看，回答格式在 `answer-spec.md`。

## 檔案

| 檔案 | 用途 |
|---|---|
| `SKILL.md` | Claude Code 的 skill：開啟、我想學 X、更新、能讀整臺電腦、出問題、解除安裝 |
| `install.sh` | 安裝和更新（Mac）：下載到 `~/.claude/skills/vibe-learning/`、找或下載 Node、執行 `setup.mjs` |
| `install.ps1` | 安裝和更新（Windows），做的事和 `install.sh` 一樣。要能在內建的 Windows PowerShell 5.1 上跑（不用 `??`、`&&`），檔案存成 UTF-8 加 BOM（5.1 才認得中文）；引數裡不放雙引號（5.1 傳給外部程式時會吃掉）；不靠 `Get-FileHash`、`Expand-Archive`（有的環境載到不相容的版本），用 .NET |
| `setup.mjs` | 裝好以後做的事：檢查 Claude Code、做圖示、桌面快捷方式、開啟首頁，最後列印給使用者的幾句用法 |
| `serve.mjs` | 本機服務，也是命令列：`node serve.mjs` 開啟首頁，`node serve.mjs <專案>` 開啟某個專案，`stop` 關掉，`run` 前臺執行。首頁、開新專案（後臺開題）、學習頁、存取問答、提問都在這裡 |
| `render.mjs` | 現場把 `topic.json` 和回答格式填進 `template.html`；首頁的專案列表；檢查一個專案的資料格式 |
| `template.html` | 學習頁，所有專案共用，不為某個專案改它。AI 畫的 SVG 在這裡清理（去掉指令碼和外部資源、給 id 加字首）後放進頁面 |
| `home.html` | 首頁：開新專案、學過的專案、收進來的思維模型 |
| `answer-spec.md` | 回答格式：頁面上的 AI 每次都照它答 |
| `topic-spec.md` | 開題：新專案建好後，後臺的 AI 照它起標題、寫底稿、想接著問的問題 |
| `schema.md` | 資料目錄、`topic.json`、`data/qa/` 的格式 |
| `check.mjs` | `node check.mjs <專案目錄>`：查資料格式，再用無頭 Chrome 開啟學習頁，寬屏、中等視窗、大屏、手機各一次，把各項互動都點一遍 |
| `e2e.mjs` | `node e2e.mjs <服務地址> <一句話> <截圖目錄>`：用 Chrome 除錯協議按真即時間走一遍「首頁寫一句話 → 跳進新專案 → 等回答寫完」，會真的花一次回答的額度 |
| `mac/make-app.mjs` | `node mac/make-app.mjs [資料夾]`：做「Vibe Learning.app」，點它等於執行 `node serve.mjs`。應用裡記著 node、這個資料夾的位置和做的時候的 PATH；每次開啟從登入 shell 裡取代理設定交給 claude。名字不要改：改了，使用者桌面上的快捷方式會失效 |
| `win/make-shortcut.mjs` | `node win/make-shortcut.mjs [資料夾]`：Windows 版的圖示。在 `%LOCALAPPDATA%\Vibe Learning\` 做啟動腳本 `launcher.vbs`（隱藏視窗執行 `node serve.mjs`，出錯跳對話框）和 `icon.ico`，「開始」功能表放捷徑。捷徑的「註解」裡寫著 `local.vibe-learning`，用來認出是自己做的；同名的別的捷徑不動。`setup.mjs` 也用它做桌面捷徑 |
| `win/icon.svg`、`win/icon.ico` | Windows 的圖示：`mac/icon.svg` 裁掉四周留給 macOS 陰影的空白。改了圖示，用無頭 Chrome 把 `win/icon.svg` 截成 16、24、32、48、64、256 的透明 PNG，打包成 `icon.ico`（PNG 格式的 ico） |
| `mac/icon.svg`、`mac/icon.icns` | 應用的圖示。改了 `icon.svg`，用無頭 Chrome 截成 1024 的透明 PNG，`sips` 縮成各個尺寸，`iconutil` 生成 `icon.icns`。圖裡不要自帶陰影，系統會加 |
| `vendor/` | 頁面用的開源庫（marked、DOMPurify、KaTeX），服務從 `/_vendor/` 發給頁面，不從 CDN 取 |
| `docs/design.md` | 設計記錄 |
| `docs/learning-science.md` | 設計背後的研究證據 |
| `docs/images/` | `README.md` 裡的截圖 |

Windows 上 `serve.mjs` 找 `claude` 的方法見 `claudeCommand()`：原生安裝的 `claude.exe` 直接執行；npm 裝的 `claude.cmd` 不經過 cmd 執行不了，經過 cmd 又會弄亂引數裡的換行和引號，所以從 `.cmd` 裡找出 `cli.js`，用 node 直接跑。開瀏覽器用 `rundll32 url.dll,FileProtocolHandler`，不經過 cmd（網址裡的 `&`）。所有子程序都帶 `windowsHide`，不跳黑色視窗。

服務固定在 `127.0.0.1:4178`（`VIBE_LEARNING_PORT` 可改），資料目錄 `~/.vibe-learning/`（`VIBE_LEARNING_HOME` 可改），見 `schema.md`。`serve.mjs`、`render.mjs` 改過以後再執行 `node serve.mjs`，會自動重啟服務；`template.html`、`home.html`、`answer-spec.md` 改了不用重啟，開著的頁面兩秒內自己重新整理。

## 改東西

- 對頁面有意見，改 `template.html`；要改回答格式，改 `answer-spec.md`；改了資料結構，同時改 `schema.md`。改完對每個專案跑 `check.mjs`，有新互動就在 `check.mjs` 里加一項檢查，並確認改之前的版本過不了這項檢查。
- 想要的是少。加功能前先問學習者；頁面上不放操作說明類的文字。`docs/design.md` 裡記著試過、去掉了的東西。
- 回答格式和發給 AI 的材料裡，不寫要不要讀檔案、要不要上網查，讓它自己安排。
- 改了 `serve.mjs` 或 `render.mjs`，服務又正開著（`curl --noproxy '*' 127.0.0.1:4178/__vl` 有回應、`code` 和現在的檔案對不上），改完重啟一次：開啟「Vibe Learning」應用（Mac：`open -a "Vibe Learning"`；Windows：`node serve.mjs`），它發現程式碼變了會自己重啟。頁面會自己重新整理，服務不會。
- 只在本地提交 git，推送前問學習者。提交說明、程式碼註釋、文件會公開，不寫學習者個人的事和他的原話。
- 定下來的設計決定，寫進 `docs/design.md`，寫清原因。

## 資料

- 學習者的問答和資料，不改不刪，除非他要求。改資料前先看清 `data/qa/` 裡有哪些檔案、各是什麼時候寫的，他可能剛在頁面上問過。
- 他對回答不滿意（看不懂、太簡略、太白話）：先找 `answer-spec.md` 裡是哪一條讓回答變成這樣，改它。要重畫已有的回答時，先把專案的 `data/` 和 `topic.json` 複製到資料目錄下的 `_backup/<日期時間>-<專案>/`，再按新格式改寫 `blocks`，問題和時間不動。
- 重畫被備註引用過的回答：別的問答的 `anchor.text` 是在這個回答裡選中的原文，頁面靠它找位置。重畫後要在新回答裡挑對應的那一段，改掉 `anchor` 的 `text`、`start`、`end`，再用 `check.mjs` 確認備註還對得上。

## 測試

- 截圖只看得到靜態畫面，滾動、溢位、圖有沒有畫出來靠 `check.mjs`。看效果用無頭 Chrome 截圖：`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --screenshot=<檔案> --window-size=1500,1000 --virtual-time-budget=6000 <地址>`（Windows：`"C:\Program Files\Google\Chrome\Application\chrome.exe"`，沒有 Chrome 用 Edge 的 `msedge.exe` 也行）。
- 要測真實的提問、開題，另起一個服務，用臨時的資料目錄和埠（`VIBE_LEARNING_HOME=<臨時目錄> VIBE_LEARNING_PORT=4188 node serve.mjs run`），測完刪掉，別動學習者真實的資料。關這個測試服務用 `VIBE_LEARNING_PORT=4188 node serve.mjs stop`，不要用 `pkill -f "serve.mjs run"`：學習者自己的服務也是這條命令，會被一起關掉。
- 測安裝：`VIBE_LEARNING_SOURCE=<本地資料夾> VIBE_LEARNING_DIR=<臨時目錄>/skill VIBE_LEARNING_HOME=<臨時目錄>/data VIBE_LEARNING_APP_DIR=<臨時目錄>/apps VIBE_LEARNING_DESKTOP=<臨時目錄>/desktop VIBE_LEARNING_NO_OPEN=1 bash install.sh`，不碰真的「應用程式」、桌面和 skill。Windows 用同樣的環境變數，再加 `VIBE_LEARNING_STARTMENU=<臨時目錄>/startmenu`，執行 `powershell -NoProfile -ExecutionPolicy Bypass -File install.ps1`；在 Git Bash 裡跑時先清掉 `PSModulePath`（`env -u PSModulePath …`），不然 Windows PowerShell 5.1 會載到 PowerShell 7 的模組。
- 在 Claude Code 的 Bash 裡測服務時，`curl` 加 `--noproxy '*'`，不然本機請求可能被轉給代理。
