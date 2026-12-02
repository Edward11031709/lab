# 首次部署與初始化

目前採用全新部署。舊帳號與密碼不搬移；研究業務資料將在備份內容核對及人員對應後匯入。**公開註冊政策已確認但尚未實作**：一般使用者可建立未指派訪客帳號，預設沒有任何實驗室資料存取權；系統管理員或所屬實驗室管理員指派後才可使用。系統管理員負責建立實驗室並指派實驗室管理員；實驗室管理員負責管理所屬實驗室及建立／指派成員帳號。

## Supabase 專案

- Project ref: `bmwhsjmwqgccyadqphgc`
- URL: `https://bmwhsjmwqgccyadqphgc.supabase.co`
- 使用者以 username 或註冊電子郵件登入。
- 註冊者預設沒有任何實驗室角色；必須由管理員指派後才能讀取實驗室資料。
- 密碼不要求大小寫、數字或符號混合；網站目前只要求至少 8 個字元。

## 建立帳號與登入

1. 系統管理員先建立實驗室，再於「邀請使用者」中選擇該實驗室並指派實驗室管理員。
2. 系統管理員可建立系統管理員、實驗室管理員或實驗室成員；也可輸入既有 username，直接為既有帳號新增實驗室角色。
3. 實驗室管理員只能建立所屬實驗室的成員，不能建立管理員或其他實驗室帳號。
4. 實驗室管理員可管理該實驗室的儲存設備、儀器等；成員依一般成員權限使用。
5. 帳號建立後，透過安全管道將登入名稱與初始密碼交給使用者。
6. Email 為選填；未填時會建立內部不可收信的 Auth email 身分，使用者仍可用 username/password 登入，但無法透過 Email 忘記密碼。
7. 公開註冊應建立無任何 user_roles 的訪客帳號；註冊者不得指定角色或實驗室。此流程尚未部署，現有 register-visitor 端點目前仍拒絕建立帳號。

使用者可用 username 或 email 登入。只有有填寫真實 Email 的帳號可使用郵件重設密碼。登入後從右上角「帳號設定」管理基本資訊、語言偏好及密碼；系統管理員與實驗室管理員從右上角「管理中心」進入其有權限的管理功能。

## 角色顯示與隱私

- 系統管理員、實驗室管理員、實驗室成員是前台顯示的三種角色。
- PI 不需登入操作，也不會被指派系統權限；資料庫舊 `pi` enum 僅為歷史相容，PI 專屬 RLS 權限已撤除，不屬於目前三種角色。新實驗室由系統管理員另行指派 `lab_manager`。
- 角色標示只出現在登入者自己的 Account settings。
- `user_roles` RLS 只允許本人與系統管理員讀取角色紀錄；一般同實驗室成員不能查看彼此權限。

## 第一位系統管理員（目前專案狀態）

**已建立**

- 已存在 username `edward` 的帳號，Email 已完成驗證。
- 已指派 `system_admin` 角色（`lab_id = NULL`），並已確認資料庫角色紀錄。
- 初始密碼是建立該帳號時由帳號持有人自行輸入的密碼；系統不會讀取或保存明文密碼。
- 一次性管理員初始化 token 已成功消耗，不能再次使用。
- 登入後可在 Account settings 修改密碼。

一般訪客註冊不得使用保留帳號名稱 `edward`。

## 後端帳號流程

- `username-login`：以 username 安全解析 Auth 帳號並驗證密碼，不回傳使用者 Email。
- `create-user`：system_admin 可建立實驗室管理員／成員或為既有帳號指派角色；lab_manager 僅可建立所屬實驗室成員；Email 選填。
- `bootstrap-first-admin`：使用一次性 token、網站建立帳號流程及資料庫原子 claim，建立第一位 username 為 `edward` 的 system_admin。
- `register-visitor`：目前仍封鎖公開註冊；待完成安全訪客註冊流程後才可開放。
- `claim_first_admin`：資料庫端原子消耗一次性 token，且僅在尚無 system_admin 時指派第一位管理員。

## 已完成的後端初始化

- profiles、labs、user_roles、freezer_items
- storage_units、rack_boxes、storage_zones
- instruments、instrument_bookings
- lab_meetings、lab_duties
- item_audit_log、item_operation_history
- lab_backup_runs、backup_download_log、maintenance_runs、scheduled_job_credentials
- RLS 已啟用；庫存及實驗室資料依角色與實驗室範圍限制
- 私有 Storage bucket：`lab-backups`
- Edge Functions：`register-visitor`、`create-user`、`username-login`、`bootstrap-first-admin`

## Email 與回呼設定注意事項

密碼重設與新帳號驗證需要 Supabase Auth 能寄送郵件，且 Auth URL allowlist 必須允許 `https://edward11031709.github.io/lab/`。目前可由程式設定回呼網址，但尚未透過真實信箱完成端到端驗證；若專案尚未配置可用 SMTP，寄信會受 Supabase 郵件服務設定限制。這部分不能靠前端程式繞過。

## 舊資料匯入狀態

- 使用者已選擇不搬移舊帳號；只匯入業務資料。
- 目前備份檔是 PostgreSQL custom-format（PGDMP）檔案，不是可直接檢視的 SQL 文字。現有工作環境沒有 pg_restore，因此尚不能可靠列出備份表格、筆數及人員對應。
- 目前新資料庫已有 1 個實驗室（名稱 test）、1 個系統管理員 edward；儲存設備、紙盒、區域、樣品、儀器、預約、會議、值日與操作紀錄目前為 0 筆。匯入前必須保留這些既有資料。
- 不得將備份整體 restore 到目前專案。

## GitHub Pages

Repository 使用 GitHub Actions 部署。完整前端原始碼尚未逐檔推進 repository；目前 GitHub Pages 仍是輕量先行工作台，不是原版完整 React 系統。Edge Functions 的 guest cleanup、weekly backup 及排程尚未部署。未完成端到端測試前，不代表系統已可正式營運。
