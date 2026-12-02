# 舊資料匯入狀態與安全紀錄

更新日期：2026-12-02

## 已確認的匯入政策

- 使用者選擇方案 B：**不搬移舊 Auth 帳號、密碼雜湊、session 或登入憑證**。
- 僅轉移實驗室業務資料；舊人員 ID 必須建立明確映射。
- 對應到目前新站帳號時，可指派給 Edward 或其他現有帳號；無法確認的人員歸屬保留待配對，不能猜測。
- 匯入不得覆蓋新站既有管理員、實驗室或任何現有資料；不得整庫 restore。
- 目前新站已存在 edward（系統管理員）及一個名稱為 test 的實驗室，匯入前後都必須保留，除非使用者另行指示。

## 目前資料庫盤點（2026-12-02）

| 資料表 | 筆數 |
|---|---:|
| labs | 1 |
| profiles | 1 |
| user_roles | 1 |
| storage_units | 0 |
| rack_boxes | 0 |
| storage_zones | 0 |
| freezer_items | 0 |
| instruments | 0 |
| instrument_bookings | 0 |
| lab_meetings | 0 |
| lab_duties | 0 |
| item_audit_log | 0 |
| item_operation_history | 0 |

現有實驗室名稱：test。現有系統管理員帳號：edward（Edward）。

## 備份檔案檢查

- 使用者上傳：lab-online_261202.backup.zip。
- ZIP 內只有一個資料庫備份檔，解壓後 magic header 為 PGDMP。
- 格式為 PostgreSQL custom archive，dump format 1.16；備份標示 pg_dump 17.6，來源伺服器版本 18.7。
- 這不是純文字 SQL；目前執行環境沒有 pg_restore，也沒有可用的 PostgreSQL archive parser，因此尚未讀取 TOC、表格資料與筆數。
- **尚未匯入任何舊資料**；也沒有覆蓋或刪除新站資料。

## 下一步與阻擋事項

必須先取得可解析的 plain SQL 匯出，或可逐表匯出的 CSV/Excel（至少要有完整業務資料、外鍵 ID、操作者 ID 與原 lab ID），才能可靠產生匯入映射、筆數對帳與 SQL migration。若使用 plain SQL，請勿包含 Auth 使用者密碼雜湊、sessions、secrets 或 scheduler credentials；舊帳號本次不搬移。

## 已知待確認

- 備份中的實驗室與新站既有 test 實驗室是否為同一個實驗室，須等讀取備份中的 lab 名稱後比對。
- 舊帳號對應新站帳號的清單須依可確認的 username／display name／使用者確認建立，不可僅依相似姓名自動配對。
- 公開訪客註冊政策已確認，但目前端點仍拒絕註冊；實作與端到端測試尚未完成。
