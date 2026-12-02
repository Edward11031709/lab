# AGENTS.md — Lab 專案維護規則

## 專案方向
本專案是既有雲端實驗室管理系統的全新重建站。以原始程式碼 ZIP 與 `網站完整重建Prompt.md` 作為行為規格，目標是完整保留原站功能，而不是建立簡化展示版。

## 每次工作前必讀
1. `README.md`
2. `docs/FEATURE_PARITY.md`
3. `docs/INITIAL_SETUP.md`
4. `docs/bootstrap-first-admin.sql`
5. `supabase/config.toml`
6. 現有所有 `supabase/migrations` 與 `supabase/functions`
7. 前端相關頁面、共享元件、lib 工具、types 與測試
8. 最新 Supabase schema、RLS、RPC、trigger、Storage 與 Edge Functions 狀態

## 不可違反
- 保留原站所有既有功能、欄位、權限、位置規則、語系、匯入匯出、提醒、稽核、復原、私有備份及排程。
- 原始碼是細節規格；不可只憑摘要自行重寫或省略分支。
- 任何會改變既有功能行為、操作流程、欄位、資料模型、角色權限、匯出格式或排程規則的改善，必須先向使用者說明差異、理由、影響、風險及回退方式，取得明確同意後才能實作。
- 不得用 mock、localStorage 或前端檢查取代正式資料庫、伺服器授權、RLS、交易、trigger、私有 Storage 或 server-side scheduler。
- 不得將 service-role/secret key 放入前端、GitHub Pages bundle 或公開 repository。
- 同一格允許多筆物品；儀器預約允許重疊；低庫存嚴格小於門檻；用完、數量歸零、刪除是不同狀態。
- **完全不開放公開註冊**：首頁僅提供登入與忘記密碼；新帳號只能由系統管理員或所屬實驗室管理員建立／指派。不得加入訪客自助申請入口；舊 `register-visitor` Edge Function 必須拒絕建立帳號，且 Gateway 必須要求 JWT（`verify_jwt = true`）。
- 前台角色只有系統管理員、實驗室管理員、實驗室成員；PI 不需登入操作，也不得指派 PI 角色。資料庫舊 PI enum 僅保留歷史相容；PI 專屬 RLS 權限已撤除，不可用於新帳號流程。
- 系統管理員建立實驗室並指派實驗室管理員；實驗室管理員僅能管理所屬實驗室、建立成員及管理設備。
- 建立帳號時 Email 選填；未填者使用內部不可收信的 Auth email 身分，僅能以 username/password 登入，不能透過 Email 忘記密碼。
- 新站目前使用全新 Supabase 資料；未經使用者要求不得匯入、覆寫或清理舊資料。
- 未完成實際測試的功能不得標示完成；編譯成功不等於功能驗收完成。

## 工作流程
- 優先原碼移植，保持原版元件與共享規則；只有在技術相容或安全必要時才做等價調整。
- 先列差異與風險，再實作獲准變更。
- 每次修改後更新功能對照表、測試結果、未完成事項與部署紀錄。
- 變更 Supabase schema 時新增可追溯 migration，不直接刪改已套用 migration。
- 測試角色隔離、RLS、RPC、trigger、批次原子性及錯誤路徑，不只測 UI happy path。
- 舊資料匯入是獨立階段，先保留 ID/關聯映射與筆數核對計畫。

## 驗收原則
以 `docs/FEATURE_PARITY.md` 為主清單。每項狀態必須標示待移植、實作中、已實作待驗收、已驗收或經使用者同意不做。每項已驗收需附測試方式與結果。
