---
quest_id: "quest-f037-echo-charter"
floor: 37
strata_act: 4
title_zh: "兩次回音，一份契約"
title_en: "Two Echoes, One Charter"
quest_type: "主線戰役"
estimated_duration_min: 12
prerequisites: []
world_flags_set:
  - flag_f037_calibrated
  - flag_f037_echo_short_logged
  - flag_f037_echo_long_logged
  - flag_f037_echo_matched
  - flag_f037_route_publish
  - flag_f037_route_contract
  - flag_f037_publish_logged
  - flag_f037_contract_logged
flag_rules:
  flag_f037_calibrated:
    trigger: "在三棱校音室閱讀兩種反射樣本"
  flag_f037_echo_short_logged:
    requires_flags: [flag_f037_calibrated]
    trigger: "讀取短反射樣板"
  flag_f037_echo_long_logged:
    requires_flags: [flag_f037_calibrated]
    trigger: "讀取長反射樣板"
  flag_f037_echo_matched:
    requires_flags: [flag_f037_echo_short_logged, flag_f037_echo_long_logged]
    trigger: "正確將兩種反射配對至刻板圖例；錯誤則無旗標"
  flag_f037_route_publish:
    requires_flags: [flag_f037_echo_matched]
    excludes_flags: [flag_f037_route_contract]
    trigger: "選擇公開勘測廊"
  flag_f037_route_contract:
    requires_flags: [flag_f037_echo_matched]
    excludes_flags: [flag_f037_route_publish]
    trigger: "選擇承包短廊"
  flag_f037_publish_logged:
    requires_flags: [flag_f037_route_publish]
    excludes_flags: [flag_f037_contract_logged]
    trigger: "到會合點驗明已公開圖例"
  flag_f037_contract_logged:
    requires_flags: [flag_f037_route_contract]
    excludes_flags: [flag_f037_publish_logged]
    trigger: "到會合點驗明僅授本次通行"
ai_assisted: true
ai_role: "AI 草擬原創分支與機讀旗標，真實引擎尚未接入"
human_curator: "@GgQaQ2016"
human_reviewed: true
---
# 兩次回音，一份契約
司石桌上兩張礦圖畫著同一岔口，路程相差一截；洛芙把原始鐘響記錄公開，確認兩張紀錄各自受支架位置影響。蕾櫟擔心交貨逾期會讓松脂棚損失一班銷售，但若公開標準，後續獨行玩家也能查證路線。

## 操作與分支
1. 閱讀校音圖例。A=短反射240ms、B=長反射520ms；這是虛構已校驗樣板身分，不是用回音預測真實礦道安全。
2. 取兩張資料，每張同時顯示「原脈衝 → 第二脈衝」及間隔文字。兩張皆取得後將 A/B 指派至短/長刻板。錯則出示提示、可重試、不損失或給獎。
3. 採公開勘測廊：玩家與原住民整理公開圖例，共 90 模擬秒，比短廊多 70 秒（不是真實等待），本層下一班訪客皆能查閱；本次訂單公告延遲。
4. 採承包短廊：20 模擬秒，司石提供已核驗的臨時授權，玩家獲當次通行，下一班仍缺完整公開圖例。不是選擇殺害居民，也不永久鎖住正常遊戲。
5. 走至會合點，讀取對應回條。一種結局旗標二擇一；任選一路完成就可取得本次回條。正式戰鬥入口引導仍待共用引擎接入，不要求同一局同時完成互斥兩路；本期不提供 Boss 擊殺旗標。

## 私人原型附加見聞與雙路留影
- 三棱校音室木尺始終可見；各樣板僅在實際取得後才加入見聞，兩樣板正確配對才顯示岔口；選定分支出現對應廊道，核驗回條後才顯示交班刻板。反序取樣也有效。居民固定對話取決於調查、配對、正式完成的分支，不在尚未完成時聲稱公告已公開。
- 司石的留影副本只收錄實際到會合點完成的回條，最多保留每路最近一張；未完成、錯配、重覆同一路線不會產生虛構的另一張回條。重玩本局清除個別狀態但保留副本，完成另一條路後顯示各 90 與 20 模擬秒及 70 秒時間差。
- 清空副本不撤銷當前已核驗回條；頁面重整清空私人記憶。兩路比較不是正式任務門檻，不新增旗標、獎勵、永久存檔或全塔資料；玩家可只走一次，不需反覆通關。

機讀 flag_rules 僅用支援的 requires_flags / excludes_flags / trigger。依共用世界旗標契約，觸發判斷仍由遊戲 adapter 讀取實際配對結果，不假設 trigger 是可執行條件。共通入口的 OR 判定由本層機制驗證，不塞不支援的規則。無真人實測、無全球存檔。
