## Lab feature flags
- Migration: `20261203000001_lab_feature_flags_and_guards.sql`，已套用至 live Supabase。
- 可切換 duties、meetings、instrument_booking、personal_schedule、audit_log、backups。
- 角色授權：system_admin 或對該 lab 具 lab_manager role；lab_member 不可設定。
- 新實驗室未建立 flag row 時預設啟用。
- 關閉時 trigger 阻擋 meeting/duty/instrument/booking 的新增、更新與刪除。
- UI settings 在 Admin 選取 lab 後，或 LabManage 選取 lab 後出現。
