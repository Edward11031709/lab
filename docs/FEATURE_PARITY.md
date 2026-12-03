## 2026-12-03 模組開關補充
- 新增 per-lab 功能設定表 `lab_feature_flags`，可由系統管理員或該 lab 的實驗室管理員調整：值日、Meeting/Journal/Data、儀器預約、個人行程、稽核紀錄、備份。
- 已加入管理中心與實驗室管理中心共用的設定卡；停用不刪除資料。
- React 路由與頂端入口依旗標顯示／限制。
- DB write guard trigger 已覆蓋 lab_meetings、lab_duties、instruments、instrument_bookings。
- Supabase SQL 驗證：flags 表與 RPC 存在、4 個 guard triggers 存在；在 transaction 中以 Edward 系統管理員測試 duties=false 成功，並 rollback，未留下測試旗標。
- GitHub Actions typecheck、unit tests、Vite build、Pages deploy 曾在 commit `4ece89f80bbd13bc78bdc90665224fdc8d79d2a3` 成功。頂端模組入口更新之後的 commit `ff3b50ab...` 觸發一次錯誤 run，但後續修正 commit 已恢復並完成成功部署。
