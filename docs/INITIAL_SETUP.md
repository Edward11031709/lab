# 首次部署與初始化

## 專案位置
- GitHub：`Edward11031709/lab`
- Pages：https://edward11031709.github.io/lab/
- Supabase Project ref：`bmwhsjmwqgccyadqphgc`
- Supabase URL：https://bmwhsjmwqgccyadqphgc.supabase.co

## 前端部署
完整 React 前端已匯入 repository。GitHub Actions workflow 位於 `.github/workflows/deploy-pages.yml`，部署前依序執行：
1. `bun install --frozen-lockfile`
2. `bunx tsc -b`
3. `bun run test`
4. `bun run build`
5. 上傳 Pages artifact 並部署

GitHub Pages URL 已設為 `https://edward11031709.github.io/lab/`。Supabase Auth URL Configuration 應允許此網站及其子路徑作為 redirect URL。

## 帳號與登入
- 登入可使用 username 或真實 Email。
- 公開註冊已部署：只建立 unassigned visitor，不接受 role 或 lab_id，不會建立 user_roles。
- 註冊欄位：username、display name、password；Email 選填。
- username 需 3–32 位英數字、句點、底線或連字號；密碼 8–128 字元。
- 註冊防濫用：每個來源 IP 每小時最多 5 次、每個 username 每小時最多 3 次；只保存雜湊後的 IP/username。
- 未填真實 Email 的帳號以內部不可收信的 Auth email 身分登入；忘記密碼郵件只適用有真實 Email 的帳號。
- 登入後右上角「帳號設定」可編輯顯示名稱、語言偏好與密碼。
- 新帳號沒有任何實驗室資料權限，直到系統管理員或所屬實驗室管理員指派。

## 角色與管理中心
- 系統管理員建立實驗室，並可指派任何既有帳號（包含 Edward）成為該實驗室的 manager 或 member。
- 實驗室管理員只管理所屬實驗室，只能建立／指派一般成員，不得建立其他管理員。
- 角色名稱只顯示給帳號本人；其他帳號的頁面不顯示其角色。
- 右上角「管理中心」依登入者權限導向系統管理或所屬實驗室管理。
- Dashboard 依實驗室分組顯示冰箱與儲存設備；管理員可從各 lab 下方的設備管理介面新增與調整設備。

## 已存在的帳號與資料
- 已存在 system_admin 帳號 username：`edward`。
- 已存在實驗室：`test`。
- 不得重建、刪除或覆蓋這兩筆資料。
- 目前沒有已匯入的舊業務資料。

## Edge Functions
已部署：
- `register-visitor`：公開註冊未指派訪客。
- `username-login`：username/password 登入，使用 publishable key 或相容 anon key。
- `create-user`：system_admin 可建立 manager/member；lab_manager 只可建立所屬 lab member。
- `bootstrap-first-admin`：一次性初始化第一位系統管理員。
- `weekly-backup`：私有 Excel 業務資料備份。
- `cleanup-guests`：清理超過 30 天且沒有任何 lab role 的公開訪客；函式已部署但未排程。

## 資料庫安全與稽核
- profiles 直接 SELECT 限本人與 system_admin；同實驗室使用者名稱透過 get_lab_members RPC 取得。
- get_assignable_users、assign_lab_user、set_lab_user_role、remove_lab_user 均在資料庫端檢查 system_admin／lab_manager 權限。
- item_operation_history trigger 已補上；undo_item_operation 在伺服器端驗證狀態與授權。
- record_backup_download 由伺服器端檢查完成狀態及 lab_manager/system_admin 權限。
- RLS 仍是最終安全邊界；前端顯示／隱藏按鈕不構成授權。

## 備份排程
- 已啟用每週一台灣時間 02:00 的備份排程。
- 每個 lab 產生一份 Excel，包含設備、盒位、區域、樣品、儀器、預約、會議、值日、稽核與操作歷史。
- 備份放在 private Storage bucket `lab-backups`，保留最近 84 天。
- 已實際觸發測試：test lab 備份成功，row_count=0。
- 備份屬業務資料備份，不包含 Auth 帳號、密碼、完整資料庫設定或所有 Storage 物件。

## 訪客自動清理
清理函式只針對可信公開註冊標記、建立超過 30 天且沒有任何 lab role 的帳號。**每日 cron 尚未啟用**，因為這會刪除使用者帳號；需先取得專案負責人明確同意。

## Migration 注意事項
2026-12-02 新增的 migration 已套用至 live Supabase 並放入 repository。較早期 migration history 曾有歷史差異；完成完整核對前，不得執行 `supabase db push`、`db reset` 或整庫 restore。

## 舊資料轉換
- 已確認不搬移舊 Auth 帳號，只轉換業務資料。
- 使用者提供的備份為 PostgreSQL custom-format（PGDMP），不是純 SQL；目前尚未完成 TOC／表格筆數／舊人員對應解析。
- 尚未匯入任何舊資料，也沒有覆蓋現有 edward 或 test。
- 詳見 `docs/DATA_IMPORT_STATUS.md`。
