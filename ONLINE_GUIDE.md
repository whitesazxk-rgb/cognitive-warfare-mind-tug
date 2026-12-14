# 《心智拉鋸：202X 台灣縣市選民光譜戰》網路連線對戰指南

本遊戲內建 **零外部套件依賴** 的 Node.js 權威 WebSocket 對戰伺服器（`server.js`），支援：
- **公開快速配對**：一鍵排隊與線上玩家隨機對戰。
- **好友房號私人房**：建立 6 碼大寫房號（例如 `K7M9P2`），可一鍵複製房號或邀請連結（`?room=XXXXXX`）。
- **防偷看與斷線重連**：手牌與操弄方暗牌由伺服器端裁決與隔離，斷線 45 秒內重新整理可無縫回到原對局。

---

## 方式一：本機／同 Wi-Fi 區網對戰（最簡單）

1. 直接雙擊資料夾內的 **`啟動連線伺服器.bat`**（或在終端機於 `prototype` 目錄執行 `node server.js`）。
2. 自己開啟瀏覽器進入終端機顯示的 `http://localhost:3000`。
3. 若親友在同一個 Wi-Fi／區域網路下，請對方直接開啟終端機顯示的 **同網域區網網址**（例如 `http://192.168.1.50:3000`）。
4. 選擇 **「網路連線對戰（快速配對／房號）」**，建立房間後將 **6 碼房號** 或 **邀請連結** 傳給對方即可開戰！

> **注意**：若直接雙擊 `index.html`（`file://` 模式）遊玩，單人 AI 與雙人同機可正常使用；若要網路連線對戰，仍須先執行 `啟動連線伺服器.bat`，或在下方的「自訂伺服器網址」填入已部署的公開伺服器網址。

---

## 方式二：本機開服＋臨時免費外網隧道（免雲端部署、給遠端好友連）

如果你只想暫時開機跟外縣市好友對戰，不想設定雲端平台：
1. 先執行 `啟動連線伺服器.bat`（確認 `http://localhost:3000` 可開啟）。
2. 若電腦已安裝 Cloudflare Tunnel（`cloudflared`），另開一個終端機執行：
   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```
3. 把畫面上產生的 `https://xxxx.trycloudflare.com` 網址貼給好友（或直接於遊戲內按「複製邀請連結」再把網域換成該網址），雙方即可跨網路對戰。

---

## 方式三：永久免費部署到 Render（全天候公開網址）

資料夾內已附好 `package.json` 與 `render.yaml`：
1. 將 `prototype/` 資料夾的內容上傳至你的 GitHub 儲存庫。
2. 登入 [Render](https://render.com/)，選擇 **New + -> Blueprint**（或 **Web Service**）。
3. 連結該 GitHub 儲存庫；若手動建立 Web Service：
   - **Root Directory**：若整個倉庫在根目錄就留空，否則填 `prototype`
   - **Build Command**：留空（本伺服器零第三方相依套件）
   - **Start Command**：`node server.js`
   - **Health Check Path**：`/api/health`
4. 部署完成後取得專屬網址（如 `https://cognitive-warfare-mind-tug.onrender.com`），分享給任何人就能直接公開配對或開房號對戰！
