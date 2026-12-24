## Lab 模組功能開關（2026-12-03）
- `lab_feature_flags` 以 lab_id + feature_key 控制 duties、meetings、instrument_booking、personal_schedule、audit_log、backups。
- 系統管理員在管理中心選中實驗室後可調整；實驗室管理員在實驗室管理中心調整自己管理的 lab。
- `set_lab_feature_flag` RPC 在資料庫端檢查 system_admin 或該 lab 的 lab_manager；不允許前端直接寫 flags。
- 新建 lab 沒有旗標紀錄時視為預設啟用；關閉功能只隱藏入口／阻擋相關寫入，不刪除既有資料。
- DB trigger 已保護 lab_meetings、lab_duties、instruments、instrument_bookings 寫入，功能關閉時拒絕變更。
- React route gate 也檢查模組設定；TopBar 隱藏已停用功能入口。
- 每次更新 flags 都需驗證角色、跨 lab 授權與關閉後 trigger 拒絕寫入。

## 安全與權限檢查（2026-12-03）
- `lab_meetings`、`lab_duties` 的資料庫寫入 RLS 與 UI 一致：只有 system_admin 或該 lab 的 lab_manager 可新增／修改／刪除；lab_member 保留讀取權。
- 每週備份 Edge Function 尊重 `backups` lab_feature_flag：明確 disabled 的實驗室略過排程備份；無旗標仍預設啟用。
- 私人物品 `is_private=true` 的 SELECT 僅 owner 與 system_admin；其他 lab 成員不可搜尋或讀取。


## Edge Function / 訪客註冊修正（2026-12-24）
- Supabase 專案 `bmwhsjmwqgccyadqphgc` 的 `register-visitor` 曾在瀏覽器 CORS 預檢（OPTIONS）回傳 500（EDGE_FUNCTION_ERROR）。
- 已部署新版 v5：改用 Deno 原生 `Deno.serve`，OPTIONS 在任何 body／環境變數處理前回傳 204，補齊 Supabase 瀏覽器客戶端可能使用的 CORS request headers，並設定預檢快取。
- 保持 `verify_jwt=false`（公開註冊流程），實際註冊仍有輸入驗證、速率限制、帳號唯一性檢查；新帳號維持 unassigned，不自動加入實驗室。
- ExcelImportDialog 是直接透過 Supabase client 寫入 `freezer_items`，不呼叫 Edge Function；若 Excel 匯入仍失敗，應另查 PostgREST/RLS/欄位驗證，不要將其與此 CORS 問題混為一談。
- 修改後需檢查 Supabase function logs 的 OPTIONS 狀態及實際註冊流程；不得用真實使用者資料做測試註冊。

## 訪客註冊唯一性衝突修正（2026-12-24）
- 追查到 register-visitor v5 的 OPTIONS 已回傳 204，但註冊 POST 回傳 400；底層 profiles INSERT 為 HTTP 409 / PostgreSQL 23505。
- 已檢查資料庫 trigger：`auth.users` 上的 `on_auth_user_created` 會執行 `public.handle_new_user()`，並根據 `raw_user_meta_data` 自動新增 `public.profiles`。
- 原 Edge Function 在 `auth.admin.createUser()` 後又手動 INSERT profiles，造成同一 user_id 重複寫入。失敗後函式的補償流程刪除剛建立的 Auth user（DELETE 200）。
- 已移除 Edge Function 的第二次 profiles INSERT；username/display_name 仍寫入 Auth user_metadata，由資料庫 trigger 建立唯一 profiles row。
- 已部署 register-visitor v6，GitHub 原始碼同步提交。尚未以新的真實註冊帳號做端到端驗證。
