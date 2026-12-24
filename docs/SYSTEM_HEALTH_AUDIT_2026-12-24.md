# Lab 系統安全與資料完整性健檢
日期：2026-12-24
專案：Supabase `bmwhsjmwqgccyadqphgc` / GitHub `Edward11031709/lab`

## 健檢原則
本次以唯讀查詢為主，沒有執行資料刪除、TRUNCATE、DROP、重設資料庫、重跑 migration 或覆蓋業務資料。

## 結果摘要

### 正常項目
- 公開 schema 的 20 張資料表全部啟用 RLS。
- Supabase health advisor：沒有 findings。
- `register-visitor` v6：logs 有 POST 201 成功紀錄，代表公開註冊流程至少已成功建立一筆 Auth 使用者與 profile。
- GitHub Pages workflow #120：最新程式碼 commit 的 workflow 結果為 success。
- 每週備份排程存在且 active。
- `test` lab 有 4 筆 complete 備份紀錄，最近一次為 2026-12-20；私有 bucket 中有 4 個 XLSX 物件。最近備份檔物件大小 24,703 bytes。

### 目前資料狀態
| 項目 | test lab |
|---|---:|
| storage_units | 1 |
| rack_boxes | 0 |
| storage_zones | 0 |
| freezer_items | 0 |
| instruments | 0 |
| instrument_bookings | 0 |
| lab_meetings | 0 |
| lab_duties | 0 |
| item_audit_log | 0 |
| item_operation_history | 0 |

目前資料庫有 2 個帳號與 2 個 lab：
- Edward / test（系統管理員）
- AI-Muse（username: ai_camel）/ Rita lab（lab_manager）

Rita lab 目前所有業務資料表均為 0，沒有備份紀錄。不要自行刪除或合併，先請使用者確認是否為預期資料。

### 備份與還原風險
- Cron：`0 18 * * 0` UTC，即台灣時間每週一 02:00。
- 目前每週備份只匯出實驗室業務表：storage_units、rack_boxes、storage_zones、freezer_items、instruments、instrument_bookings、lab_meetings、lab_duties、item_audit_log、item_operation_history。
- 尚未涵蓋 labs、profiles、user_roles、lab_feature_flags 等帳號與設定中繼資料；不是完整 Supabase 專案備份。
- 備份物件存在且非零大小，但本次未下載檔案做 XLSX 開啟驗證，也未做還原演練。
- test lab 最近備份 row_count=1，與目前只有一筆 storage_unit 的資料狀態相符。
- Rita lab 是最近新增的 lab，尚無備份紀錄；目前資料表為空。

### Schema / migration drift
- Supabase migration history 有 17 筆。
- GitHub main 目前有 12 個 SQL migration 檔，部分早期 schema 變更並沒有以相同版本/名稱保存在 repo。
- 這表示只靠目前 repo 的 migrations，不能保證從空資料庫完整重建目前 schema。不可直接重跑 migrations；先做 schema diff / db pull，再補齊歷史紀錄。

### 安全性提醒
- Security advisor 有 2 張 RLS enabled but no policy：`admin_bootstrap_tokens`、`registration_attempts`。這兩張應維持 service-role-only，不應為了消除警告而開放 anon/authenticated。
- 13 個 SECURITY DEFINER RPC 被 advisor 列為 WARN。逐一檢查函式定義，均可見 auth.uid() 與角色/資源權限檢查，且 anon 沒有 EXECUTE；仍建議在測試環境補做權限負向測試。
- Leaked Password Protection 未啟用，建議在 Supabase Auth 設定啟用。
- Performance advisor：23 個 FK 缺少 covering index、31 個 RLS auth initplan、6 個 multiple permissive policy。屬效能/查詢規劃改善，資料量很小，勿未驗證就修改 RLS。

### 尚未完整實測
- 使用者登入 / 登出 / 密碼重設。
- 新帳號建立後的首次登入與角色指派。
- 物品建立、編輯、移動、刪除、復原與私人物品隔離。
- Excel 匯入 / 匯出。
- 儀器預約、會議、值日生功能與各 lab feature flags。
- 備份 XLSX 實際下載、開啟及還原。
- 手機版實際操作。

## 建議後續順序（資料安全優先）
1. 先確認 AI-Muse / Rita lab 是否為預期資料，不刪除。
2. 下載最近一份備份並在隔離測試環境驗證可讀、可還原。
3. 擴充備份，納入 labs / profiles / user_roles / lab_feature_flags 等必要中繼資料；Auth 密碼與 service secrets 不可匯出到一般 Excel。
4. 盤點 DB schema 與 Git migrations 差異，建立可重建的 schema migration 歷史。
5. 在測試環境做功能與 RLS 負向測試，再安排正式環境低風險修正。
6. 舊 Excel 匯入前，先保留來源副本、建立新的匯入前備份，再做逐表筆數與 ID 驗證。

## 舊資料匯入狀態
舊 Excel 匯入仍未執行。舊資料不是目前資料庫已存在但被清空，而是尚未遷入目前 Supabase。匯入前需再次讀取原始檔，排除已用完項目，並逐表檢查重複 ID。
