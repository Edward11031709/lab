# Lab｜實驗室管理系統

React + TypeScript + Vite 前端，使用 Supabase Auth、Postgres、RLS 與 Storage。

## 目前部署策略

採全新部署；舊帳號、樣品、設備與檔案日後再依匯入規格轉換，不會在這個階段搬移。

## Supabase

- Project ref: `bmwhsjmwqgccyadqphgc`
- Project URL: `https://bmwhsjmwqgccyadqphgc.supabase.co`
- 前端只使用 publishable key；禁止使用 service-role / secret key。
- 註冊者預設沒有任何實驗室角色。第一位系統管理員需由資料庫管理者執行 `docs/bootstrap-first-admin.sql`。

## 本機開發

```bash
npm ci
cp .env.example .env.local
npm run dev
```

請填入 Supabase URL 與 publishable key。

## 部署

GitHub Actions workflow 位於 `.github/workflows/deploy-pages.yml`。Repository Variables 需設定：
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

部署前需將完整前端原始碼放入 repository 根目錄，並在 Supabase Auth URL Configuration 加入 Pages 網址。

## 文件

- [首次部署與初始化](docs/INITIAL_SETUP.md)
- [首次系統管理員初始化 SQL](docs/bootstrap-first-admin.sql)

> 注意：目前已初始化 Supabase 核心資料表與兩個帳號 Edge Functions；完整前端檔案、其他後端排程與正式驗收仍在進行中。
