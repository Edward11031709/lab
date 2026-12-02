# Lab｜實驗室管理系統

React + TypeScript + Vite 前端，使用 Supabase Auth、Postgres、RLS 與 Storage。

## 目前部署策略

採全新部署；舊帳號、樣品、設備與檔案日後再依匯入規格轉換，不會在這個階段搬移。

## Supabase

- Project ref: `bmwhsjmwqgccyadqphgc`
- Project URL: `https://bmwhsjmwqgccyadqphgc.supabase.co`
- 前端只使用 publishable key；禁止使用 service-role / secret key。
- **完全不開放公開註冊**：首頁只有登入與忘記密碼，沒有訪客申請入口；`register-visitor` 端點拒絕建立帳號。所有帳號只能由系統管理員或所屬實驗室管理員建立／指派。
- 由系統管理員建立實驗室並指派實驗室管理員；實驗室管理員只能管理所屬實驗室及建立成員帳號。
- 建立帳號時 Email 為選填。未填 Email 的帳號以 username/password 登入；因沒有可收信地址，無法使用 Email 忘記密碼流程。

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

> 注意：目前已初始化 Supabase 核心資料表、RLS 與兩個帳號 Edge Functions；完整前端原始碼尚未逐檔放入 repository，其他後端排程與正式驗收仍在進行中。
