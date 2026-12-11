# short-drama-library
Willy Soft Short Drama Library｜短劇典藏、演員關聯、WRE 智慧整理與多來源影音播放工作區
- 網址: https://wsoft0628.github.io/short-drama-library/

## 使用方式
直接用瀏覽器開啟 `index.html` 即可（本機雙擊或 GitHub Pages 都可以），不需要建置步驟。
資料存在瀏覽器的 localStorage / IndexedDB，與舊版（單一 index.html）完全相容。

## 專案結構
```
index.html            只放畫面結構（HTML）
css/                  依功能分檔，依檔名編號順序載入
  01-base.css         設計變數、頁面骨架、表單與通用樣式
  02-buttons.css … 16-player.css   各功能頁樣式
  17-theme-dark.css   深色主題
js/
  core/               共用基礎：DOM 工具、資料存取、簡繁轉換、圖片資料庫、備份
  features/           各功能：作品庫、作品頁、作品編輯、演員、智慧貼上、WRE、播放器…
  app/router.js       換頁與上一頁／下一頁（PAGE_RENDERERS 對照表）
  app/boot.js         各頁面初始綁定
  app/main.js         啟動流程（唯一決定「何時執行」的地方）
```

## 開發約定
- JS 使用一般 `<script>`（非 ES module），所以本機雙擊 `index.html` 也能執行；
  所有檔案共用全域範圍，`js/` 內的檔案只宣告函式與狀態，實際執行一律從 `app/main.js` 開始。
- 新增頁面：在 `index.html` 加 `<section id="page-xxx" class="workspace-page">`，
  並在 `app/router.js` 的 `PAGE_RENDERERS` 加上進入頁面時要呼叫的函式。
- 不要再用「覆蓋舊函式」或「新增一段 `<style>` 修補」的方式改版，請直接修改對應的檔案。
- 格式化：`npx prettier --write "js/**/*.js" "css/*.css"`（設定在 `.prettierrc.json`）。
