# 首次部署與初始化

目前採用全新部署，不匯入任何舊帳號、研究資料或檔案。

## Supabase 專案

- Project ref: `bmwhsjmwqgccyadqphgc`
- URL: `https://bmwhsjmwqgccyadqphgc.supabase.co`
- Auth：使用者以 username 登入（前端轉為 `@lab.internal` email）
- 訪客註冊只會建立帳號，不會自動取得任何實驗室角色。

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

## 建立第一位系統管理員

1. 在正式網站註冊第一個帳號。
2. 到 Supabase SQL Editor 執行 `docs/bootstrap-first-admin.sql`。
3. 把 SQL 中的 `REPLACE_WITH_YOUR_USERNAME` 換成註冊時的 username。
4. 登出再登入，即可取得 system_admin 權限。

**不要**在前端使用 service-role key，也不要把 service-role/secret key 放進 GitHub。

## GitHub Pages

Repository Variables / Secrets 需要提供：
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Supabase Auth URL Configuration 在正式發布時需加入：
- Site URL: `https://edward11031709.github.io/lab/`
- Redirect URL: `https://edward11031709.github.io/lab/**`

## 尚未完成

完整前端原始碼尚未逐檔推進 repository；Edge Functions 的 guest cleanup、weekly backup 及排程尚未部署。未完成端到端測試前，不代表系統已可正式營運。
