# 首次部署與初始化

目前採用全新部署，不匯入任何舊帳號、研究資料或檔案。

## Supabase 專案

- Project ref: `bmwhsjmwqgccyadqphgc`
- URL: `https://bmwhsjmwqgccyadqphgc.supabase.co`
- Auth：使用者以 username 登入（前端轉為 `@lab.internal` email）
- 訪客註冊只會建立帳號，不會自動取得任何實驗室角色。
- 截至 2026-11-30，Auth users、profiles、user_roles 均為 0；目前尚無任何可登入帳號。

## 已完成的後端初始化

- profiles、labs、user_roles、freezer_items
- storage_units、rack_boxes、storage_zones
- instruments、instrument_bookings
- lab_meetings、lab_duties
- item_audit_log、item_operation_history
- lab_backup_runs、backup_download_log、maintenance_runs、scheduled_job_credentials
- RLS 已啟用；庫存及實驗室資料依角色與實驗室範圍限制
- 私有 Storage bucket：`lab-backups`
- Edge Functions：`register-visitor`、`create-user`
- `create-user` 僅允許現有 system_admin 或符合條件的 lab_manager 建立帳號，因此不能用來建立第一位管理員。

## 建立第一位系統管理員

目前登入頁沒有公開註冊功能。請由 Supabase 專案管理者在 Dashboard 建立第一位 Auth 使用者：

1. 開啟 Supabase Dashboard → Authentication → Users → Add user。
2. Email 填入 `edward@lab.internal`，設定初始密碼並確認 Email（如有選項）。
3. 建立後，`on_auth_user_created` trigger 會自動建立 profile。
4. 在 Supabase SQL Editor 執行 `docs/bootstrap-first-admin.sql`，把目標帳號設為 `system_admin`。
5. 回到網站以帳號 `edward` 和剛才設定的初始密碼登入。

> 初始密碼請使用獨立且高強度的隨機密碼，登入後立即在「Account settings」修改。不要沿用曾在聊天中提過的弱密碼，也不要把 service-role/secret key 放進 GitHub 或前端。

## 帳號偏好與密碼

- 登入後的語言偏好透過 Supabase Auth `updateUser({ data: { language_preference } })` 儲存在該帳號的 user metadata；新帳號預設英文。
- 修改密碼會先用目前帳號密碼重新驗證，再呼叫 `auth.updateUser({ password })`；新密碼至少 14 個字元。
- 這些偏好不是授權依據；角色權限仍由資料庫中的 `user_roles` 與 RLS 決定。

## GitHub Pages

Repository Variables / Secrets 需要提供：
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Supabase Auth URL Configuration 在正式發布時需加入：
- Site URL: `https://edward11031709.github.io/lab/`
- Redirect URL: `https://edward11031709.github.io/lab/**`

## 尚未完成

完整前端原始碼尚未逐檔推進 repository；目前 GitHub Pages 仍是輕量先行工作台，不是原版完整 React 系統。Edge Functions 的 guest cleanup、weekly backup 及排程尚未部署。未完成端到端測試前，不代表系統已可正式營運。
