# VeloMind — 個人 AI 單車教練

整合 **Intervals.icu（同步 Garmin 數據與課表）** 與 **Google Gemini API** 的純前端個人單車教練 Web App，專注於 **FTP 提升、長距離爬坡（如武嶺挑戰）與 HRV 恢復監控**。

## 核心功能

- **體能與恢復儀表板**：自動同步 Intervals.icu 近 28 天騎乘紀錄、CTL / ATL / TSB 體能疲勞曲線（PMC）與 HRV / 靜息心率。
- **AI 爬坡／FTP 教練對話**：使用最新 Gemini 4 系列模型，每次對話自動帶入選手檔案、教練長期記憶與近期數據，支援串流回覆。
- **一鍵寫入課表至 Intervals.icu（同步 Garmin）**：AI 教練產出的結構化課表會自動轉成視覺化功率區間圖，點一下即可寫回 Intervals.icu 行事曆並推送到 Garmin 車錶。
- **選手檔案 & 教練記憶庫**：記錄目標賽事倒數、平日／週末可訓練時段、傷病警訊與訓練偏好，支援 JSON 備份還原。
- **隱私優先（零後端）**：所有 API Key 僅存於你自己的瀏覽器 `localStorage`，直接由瀏覽器呼叫 Intervals.icu 與 Google Gemini 官方 API。

## 首次使用設定

1. 開啟網站右上角 **「連線設定」**。
2. 取得 **Intervals.icu API Key**：登入 [Intervals.icu](https://intervals.icu) → Settings → 捲到最下方 **Developer Settings** → 產生 API Key（Athlete ID 填 `0` 即可自動對應你的帳號）。
3. 取得 **Google Gemini API Key**：至 [Google AI Studio](https://aistudio.google.com/apikey) 建立一組 API Key。
4. 貼上並儲存，即可同步個人數據並開始使用！

## 本機開發

```bash
npm install
npm run dev
```

## GitHub Pages 自動部署

專案已內建 `.github/workflows/deploy.yml`，每次推送至 `main` 分支即會自動建置並部署到 GitHub Pages。
