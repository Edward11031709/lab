# 舊資料匯入狀態與安全紀錄

更新日期：2026-12-02

## 已確認政策
- 使用者選擇方案 B：不搬移舊 Auth 帳號、密碼雜湊、session 或登入憑證。
- 只轉移核對過的實驗室業務資料。
- 舊人員 ID 必須有明確映射；無法確認的使用者保留待配對，不可依相似姓名猜測。
- 不得整庫 restore，不得覆蓋新站資料。
- 新站既有 username `edward` 的 system_admin 及 `test` 實驗室必須保留。

## 目前新站狀態
- labs：1（test）
- profiles：1（edward）
- user_roles：1（system_admin）
- storage_units、rack_boxes、storage_zones、freezer_items、instruments、instrument_bookings、lab_meetings、lab_duties、item_audit_log、item_operation_history：目前皆 0 筆業務資料。
- 已成功建立一次測試備份；該備份 row_count=0，沒有新增或匯入舊業務資料。

## 備份檔案檢查
- 使用者上傳檔：`lab-online_261202.backup.zip`。
- ZIP 內只有一個 PostgreSQL 備份檔，解壓後 magic header 為 `PGDMP`。
- 格式為 PostgreSQL custom archive，dump format 1.16；備份標示 pg_dump 17.6，來源伺服器版本 18.7。
- 這不是純文字 SQL；目前工作環境沒有 `pg_restore`，也沒有可用的 PostgreSQL archive parser，因此尚未讀取 TOC、資料表內容及舊人員對應。
- **尚未匯入任何舊資料**；沒有覆蓋或刪除新站資料。

## 下一步
助理繼續尋找可用的 PostgreSQL custom archive 解析／轉換方式，目標是由助理完成轉換，不要求使用者手動執行命令。轉換前需：
1. 讀取 archive TOC，列出 schema/table/data/sequence。
2. 只保留 public 業務資料，排除 auth.users、密碼雜湊、sessions、secrets、scheduler credentials。
3. 核對 lab、storage unit、item、instrument、booking、meeting、duty 等筆數與外鍵。
4. 建立舊 user ID 到新帳號的明確 mapping；不明確者先保留待配對。
5. 產生可重複執行且不覆蓋既有資料的匯入腳本，先在 staging 驗證再匯入。

## 重要限制
- 備份中的 lab 名稱與新站 `test` 是否相同尚未確認。
- 不可將備份整體 restore 到目前 Supabase 專案。
- 匯入前後都需核對筆數、外鍵、唯一鍵、RLS 與使用者對應。


## 2026-12-24 Edge Function 錯誤追查
- 使用者回報畫面錯誤：`Failed to send a request to the Edge Function`。
- Supabase function logs 確認 `register-visitor` 的 OPTIONS 預檢連續回傳 HTTP 500，錯誤碼 `EDGE_FUNCTION_ERROR`；不是 Excel 匯入路徑。
- 已部署 `register-visitor` v5：改用 Deno 原生 server、OPTIONS 先行回應 204、擴充 CORS allow-headers、增加 Max-Age。verify_jwt 保持 false。
- GitHub 原始碼同步更新。尚未以真實新帳號執行註冊測試；部署成功不等於端到端測試完成。
- ExcelImportDialog 直接 INSERT `freezer_items`，不經 Edge Function。舊資料匯入工作仍未完成，不能宣稱已匯入。

## 2026-12-24 註冊錯誤第二階段修正
- 新錯誤 `Edge Function returned a non-2xx status code` 對應 register-visitor v5 POST 400。
- function logs 顯示 Auth user 建立成功、profiles POST 409 / 23505，隨後 Auth user DELETE 200（補償清理成功）。
- 資料庫 trigger 檢查確認 `on_auth_user_created` 已自動呼叫 `handle_new_user()` 建立 profiles row；Edge Function 再次 INSERT 同一 row，造成唯一性衝突。
- 已從 register-visitor 移除重複 profiles INSERT，保留 Auth metadata 作為 trigger 的資料來源；部署 v6 並同步 GitHub。
- 尚待使用者重新測試一次註冊。舊 Excel 匯入仍未執行。
