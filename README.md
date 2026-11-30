# Lab｜實驗室管理系統

React + TypeScript + Vite 前端，使用 Supabase Auth、Postgres、RLS 與 Storage。

## 目前部署策略

採全新部署；舊帳號、樣品、設備與檔案日後再依匯入規格轉換，不會在這個階段搬移。

## Supabase

- Project ref: `bmwhsjmwqgccyadqphgc`
- Project URL: `https://bmwhsjmwqgccyadqphgc.supabase.co`
- 前端只使用 publishable key；禁止使用 service-role / secret key。
- 使用者可從網站自行註冊、以帳號或 Email 登入，並使用忘記密碼／登入後修改密碼功能。註冊者預設沒有任何實驗室角色。第一位系統管理員使用受限的一次性網站初始化連結建立，不需手動建立 Auth 使用者。

## 本機開發

```bash
bun install --frozen-lockfile
cp .env.example .env.local
bun run dev
```

請在 `.env.local` 填入 Supabase URL 與 publishable key。

## 部署

GitHub Actions workflow 位於 `.github/workflows/deploy-pages.yml`。Workflow 已包含 Supabase 專案 URL 與 publishable key（此 key 本來就是前端公開金鑰，不是 service-role secret）。

完整前端原始碼放入 repository 根目錄後，GitHub Actions 會自動建置並發布至 GitHub Pages。首次需在 Repository Settings → Pages 將 Build and deployment source 設為 **GitHub Actions**，並在 Supabase Auth URL Configuration 加入：
- Site URL: `https://edward11031709.github.io/lab/`
- Redirect URL: `https://edward11031709.github.io/lab/**`

## 文件

- [首次部署與初始化](docs/INITIAL_SETUP.md)
- [首次部署與帳號初始化](docs/INITIAL_SETUP.md)

> 注意：目前已初始化 Supabase 核心資料表、RLS 與兩個帳號 Edge Functions；完整前端原始碼尚未逐檔放入 repository，其他後端排程與正式驗收仍在進行中。
