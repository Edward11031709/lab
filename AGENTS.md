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
