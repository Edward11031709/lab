# Lab｜實驗室管理系統

完整 React + TypeScript + Vite 實驗室管理系統，使用 Supabase Auth、Postgres、RLS、RPC、Edge Functions 與私有 Storage。

- **正式網站**：https://edward11031709.github.io/lab/
- **GitHub**：https://github.com/Edward11031709/lab
- **Supabase Project**：Lab（`bmwhsjmwqgccyadqphgc`）

## 已部署範圍
- 完整 React 前端已匯入 repository；不是早期簡化靜態工作台。
- GitHub Actions 執行 `bun install --frozen-lockfile`、`bunx tsc -b`、`bun run test`、`bun run build)，成功後部署 Pages。
- username/password 登入、公開未指派訪客註冊、帳號設定、密碼變更與忘記密碼（需有真實 Email）。
- system_admin／lab_manager／lab_member 權限；既有帳號指派與 lab 範圍隔離。
- 每個實驗室下方獨立顯示冰箱與儲存設備；管理員有專屬設備調整介面。
- 原版樣品、儲位、儀器、預約、會議、值日、個人行程、匯入匯出、稽核、復原及備份頁面已移植；完整端到端驗收仍在進行。

## 權限與註冊
- 公開註冊只建立 unassigned visitor；註冊不接受 role 或 lab_id，也不建立 user_roles。
- system_admin 建立 lab 並指派 lab_manager，可指派任何既有帳號（含 Edward）。
- lab_manager 只管理所屬 lab，只能指派 lab_member。
- 角色標籤只在帳號本人的帳號設定中顯示。
- Email 選填；無真實 Email 的帳號仍可用 username/password 登入，但不能收取密碼重設信。
- 密碼至少 8 字元，不要求混合大小寫或特殊符號。

## 排程與備份
- 每週備份排程已啟用：每週一台灣時間 02:00，輸出每個 lab 的業務資料 Excel，保留 84 天。
- 已實際觸發測試備份；目前 test lab 的測試備份成功，資料列數為 0。
- 訪客清理函式已部署，但每日排程尚未啟用；該功能會刪除超過 30 天且沒有 lab role 的公開訪客，等待負責人確認後才會啟用。

## 本機開發
```bash
bun install --frozen-lockfile
cp .env.example .env.local
bun run dev
```

前端環境變數：`VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`。禁止使用 service-role／secret key。

## 部署與文件
GitHub Actions workflow：`.github/workflows/deploy-pages.yml`。Pages 部署前必須通過 typecheck、unit tests 與 production build。

- [功能對照與驗收狀態](docs/FEATURE_PARITY.md)
- [首次部署與初始化](docs/INITIAL_SETUP.md)
- [舊資料匯入狀態](docs/DATA_IMPORT_STATUS.md)

## 尚未完成
- 逐項角色與跨實驗室端到端驗收。
- 儀器、會議、值日、匯入匯出、Undo、備份下載等完整操作驗收。
- 舊 PGDMP 備份解析與業務資料轉換；尚未匯入任何舊資料。
- 每日訪客清理排程需負責人明確同意後才可啟用。
