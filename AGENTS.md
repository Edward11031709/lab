## Lab 模組功能開關（2026-12-03）
- `lab_feature_flags` 以 lab_id + feature_key 控制 duties、meetings、instrument_booking、personal_schedule、audit_log、backups。
- 系統管理員在管理中心選中實驗室後可調整；實驗室管理員在實驗室管理中心調整自己管理的 lab。
- `set_lab_feature_flag` RPC 在資料庫端檢查 system_admin 或該 lab 的 lab_manager；不允許前端直接寫 flags。
- 新建 lab 沒有旗標紀錄時視為預設啟用；關閉功能只隱藏入口／阻擋相關寫入，不刪除既有資料。
- DB trigger 已保護 lab_meetings、lab_duties、instruments、instrument_bookings 寫入，功能關閉時拒絕變更。
- React route gate 也檢查模組設定；TopBar 隱藏已停用功能入口。
- 每次更新 flags 都需驗證角色、跨 lab 授權與關閉後 trigger 拒絕寫入。
