# 首次部署與初始化

目前採用全新部署，不匯入任何舊帳號、研究資料或檔案。一般使用者與第一位管理員都可直接從 GitHub Pages 網站建立帳號，不需要手動到 Supabase 建立 Auth 使用者。

## Supabase 專案

- Project ref: `bmwhsjmwqgccyadqphgc`
- URL: `https://bmwhsjmwqgccyadqphgc.supabase.co`
- 使用者以 username 或註冊電子郵件登入。
- 註冊者預設沒有任何實驗室角色；必須由管理員指派後才能讀取實驗室資料。
- 密碼不要求大小寫、數字或符號混合；網站目前只要求至少 8 個字元。

## 網站建立帳號

1. 開啟 `https://edward11031709.github.io/lab/`。
2. 點選 **Create account**，填寫 username、可收信的真實 Email、密碼及確認密碼。
3. 若 Supabase Auth 要求電子郵件驗證，先到信箱完成驗證，再回網站登入。
4. 可用 username 或 email 登入。

忘記密碼會寄送重設連結至帳號註冊的 Email。登入後可在 Account settings 輸入目前密碼並更新新密碼。

## 第一位系統管理員

第一位管理員帳號固定使用 username `edward`：

1. 開啟專案負責人提供的一次性管理員初始化連結。
2. 在頁面輸入自己的真實 Email、初始密碼及確認密碼，網站會建立 username 為 `edward` 的帳號。
3. 若 Auth 要求 Email 驗證，先完成驗證，再於同一個初始化連結頁面登入 `edward`；登入後網站會自動完成管理員啟用。
4. 初始化連結只能使用一次，token 不會放在公開原始碼中。
5. 登入後即可在 Account settings 更改自己的密碼。

一般使用者自助註冊不能使用保留帳號名稱 `edward`。

## 後端帳號流程

- `username-login`：以 username 安全解析 Auth 帳號並驗證密碼，不回傳使用者 Email。
- `create-user`：僅現有 system_admin 或符合條件的 lab_manager 可建立並指派帳號；受邀帳號需提供真實 Email。
- `bootstrap-first-admin`：使用一次性 token、網站建立帳號流程及資料庫原子 claim，建立第一位 username 為 `edward` 的 system_admin。
- `register-visitor`：舊版封鎖註冊的端點，不再由首頁註冊流程呼叫。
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

## GitHub Pages

Repository 使用 GitHub Actions 部署。完整前端原始碼尚未逐檔推進 repository；目前 GitHub Pages 仍是輕量先行工作台，不是原版完整 React 系統。Edge Functions 的 guest cleanup、weekly backup 及排程尚未部署。未完成端到端測試前，不代表系統已可正式營運。
