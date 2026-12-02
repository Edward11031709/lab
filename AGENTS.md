# AGENTS.md — Lab 專案維護規則

## 專案目標
維護完整的實驗室管理系統。原始 Lovable ZIP 與「網站完整重建Prompt.md」是行為規格；不可退化成只有登入、冰箱卡片或展示用的簡化頁面。

## 每次工作前必讀
1. README.md
2. docs/FEATURE_PARITY.md
3. docs/INITIAL_SETUP.md
4. docs/DATA_IMPORT_STATUS.md
5. supabase/config.toml
6. 所有 supabase/migrations 與 supabase/functions
7. 相關 React 頁面、共用元件、hooks、lib、types 與 tests
8. 最新 Supabase schema、RLS、RPC、trigger、Storage、Edge Functions、cron jobs 狀態

## 已確認的產品與權限規則
- 前台只有 system_admin、lab_manager、lab_member 三種角色；PI 不需登入，也不參與系統操作。舊 pi enum 僅作歷史相容，不可用於新權限。
- 系統管理員建立實驗室、指派實驗室管理員；可把自己（含 Edward）或任何既有帳號指派到指定實驗室。
- 實驗室管理員只管理自己所屬實驗室，只能建立／指派 lab_member，不得建立系統管理員或其他實驗室管理員。
- 公開註冊已啟用：新帳號只能成為 unassigned visitor，不可在註冊時選角色或 lab_id，也不會建立 user_roles。訪客沒有任何實驗室業務資料存取權，直到獲授權。
- Email 選填；未填者使用內部不可收信的 Auth email 身分，以 username/password 登入；無真實 Email 者無法使用郵件重設密碼。密碼最少 8 字元，不要求大小寫／數字／符號混合。
- 角色標籤只顯示給帳號本人；其他使用者頁面不顯示其角色。管理介面可提供設定動作，但不公開目前角色標籤。
- 帳號基本資料、語言偏好、變更密碼放右上角「帳號設定」；管理功能集中在右上角「管理中心」。
- 冰箱／儲存設備清單依實驗室分組；實驗室管理員在所屬實驗室下方的設備管理介面調整設備。
- 舊資料匯入採方案 B：不搬移舊 Auth 帳號、密碼雜湊、session 或登入憑證；只轉移經核對的業務資料。不得整庫 restore 或覆蓋新站資料。無法確認的舊人員對應必須保留待配對，不可猜測。

## 不可違反的原版行為
- 同一格允許多筆物品。
- 儀器預約允許重疊，只提示，不阻擋。
- 低庫存是數量嚴格小於門檻；相等不提醒；空門檻關閉。
- -20°C／-80°C 最後一層公用區依設備實際 layer_count 判斷。
- 用完、數量歸零、刪除是不同狀態。
- Undo 必須在伺服器端驗證操作快照、操作者、lab、目前狀態及後續修改，批次整組原子復原。
- 備份是業務資料 Excel，不等於 Auth／DB／Storage 完整災難復原。
- 不得宣稱原版不存在的背景推播、email/SMS 或 Google Calendar 雙向同步是原功能。

## 安全與資料保護
- 不得把 service-role、secret、cron token 放進前端或公開 repo。
- 不得用 mock、localStorage 或前端按鈕隱藏取代資料庫 RLS、伺服器授權、trigger、RPC、交易或私有 Storage。
- profiles 直接 SELECT 只允許本人與 system_admin；同實驗室顯示姓名應使用有權限檢查的 get_lab_members RPC。
- get_assignable_users 可讓 system_admin 或該 lab manager 選擇尚未加入該 lab 的既有帳號；不回傳角色標籤。
- 每週備份排程已啟用：每週一台灣時間 02:00，保留 84 天。
- cleanup-guests Edge Function 已部署，但每日自動刪除排程刻意保持未啟用；它會刪除 30 天以上且無任何 lab role 的公開訪客帳號，未經使用者明確確認不得啟用。
- 新增／修改資料庫結構必須新增 migration；不得重寫已套用 migration。2026-12-02 新增的 migration 應與 live schema 同步。
- 過去 migration history 有歷史差異；在完成核對前不得直接執行 supabase db push 或 reset。

## 工作流程與驗收
- 優先移植原版功能；如因相容或安全必要做等價調整，記錄差異與理由。
- 每次修改後更新 docs/FEATURE_PARITY.md、部署狀態、測試結果與未完成事項。
- GitHub Actions 必須通過 TypeScript build-mode typecheck、unit tests、Vite production build 才能部署 Pages。
- 編譯成功不等於功能驗收完成；涉及帳號／角色／RLS 的功能必須測試不同角色與跨 lab 隔離。
- 不得在沒有明確同意下啟用會刪除帳號或業務資料的排程。
