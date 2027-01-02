---
quest_id: "quest-f067-reconcile-the-watch"
floor: 67
strata_act: 7
title_zh: "下一班的旗"
title_en: "A Flag for the Next Watch"
quest_type: "支線任務"
estimated_duration_min: 8
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - flag_f067_board_read
  - flag_f067_reports_reconciled
  - flag_f067_plan_selected
  - flag_f067_route_supply
  - flag_f067_route_scout
  - flag_f067_trial_clear
flag_rules:
  flag_f067_board_read:
    trigger: "讀取校準鐘與全部三張本地紙條"
  flag_f067_reports_reconciled:
    requires_flags: [flag_f067_board_read]
    trigger: "正確選出同地點同種類的最新查核回報，說明不同地點收據不能覆蓋道路狀態"
  flag_f067_plan_selected:
    requires_flags: [flag_f067_reports_reconciled]
    trigger: "提交合法的本地補給或偵察分支；重選禁止"
  flag_f067_route_supply:
    requires_flags: [flag_f067_plan_selected]
    excludes_flags: [flag_f067_route_scout]
    trigger: "本地演練準備選整理補給；與偵察互斥"
  flag_f067_route_scout:
    requires_flags: [flag_f067_plan_selected]
    excludes_flags: [flag_f067_route_supply]
    trigger: "本地演練準備選補做偵察；與補給互斥"
  flag_f067_trial_clear:
    requires_flags: [flag_f067_plan_selected]
    trigger: "在且僅在一種路線旗標已設定後，通過三項演練提示；不可重複領獎"
ai_assisted: true
ai_role: "AI 擬定原創局部支線、資訊資料夾與互斥旗標規則"
human_curator: "@GgQaQ2016"
human_reviewed: true
---

# 下一班的旗

**原創地方支線**，不是原著攻略會議的決議、流程或參與角色。當前場景只有本驛堡回廊。三份紙條皆為虛構資料，日期是遊戲內抽象「第 12 日」。

| ID | 觀察時刻 | 事項 | 地點 | 資料 |
|---|---|---|---|---|
| R-091 | 第12日 09:40 | 道路觀察 | 北側偵察回廊 | 封閉 |
| R-105 | 第12日 10:05 | 道路觀察 | 北側偵察回廊 | 開放 |
| S-110 | 第12日 10:10 | 物資收件 | 內台補給室 | 收件 |

記錄員的問題是「北側偵察回廊現況及依據」，不是最新一張紙。早班實際看到封閉，晚些時候重查確定開放，收據是另一地點的另一種事件。舊報告保留，不指責早班。錯選時只提示核對範圍與時間，可再次嘗試，無耗損。

然後只能擇一：補給分支在地方演練多一次容錯（4 點），偵察分支維持 3 點但顯示第一回合補充描述。選擇鎖定，不能同時選兩邊；兩種均完成同一局部演練，不以任何一方為真正正史。開始演練後依序出現「斜線避讓」、「雙箭頭輪替」、「圓框確認」三個文字／圖形提示，選對才進入下一回合，選錯減 1 點、提示仍在，同一回合可重試。失敗可重開本次演練，保留情報與路線，不重領物資，不寫正式物品。成功後需明確返回報告板交班（不新增旗標）；方可讀三位居民的路線結語，不給裝備、Col 或正式跨層通行。

### 可選的安全區木牌與未決紀錄夾
正確核對情報後，可於演練前查看三張木牌（圓框、斜線、雙箭頭）；排列不等於實戰次序。練習只提供理由與正確答案，不消耗容錯或寫入旗標，實戰開始後關閉。

交班後可離開，也可查閱完全虛構的舊紙本（非目前道路狀態）：

| ID | 時刻 | 地點／種類 | 狀態 |
|---|---|---|---|
| A-190 | 第12日 10:20 | 北側回廊／道路觀察 | 開放 |
| A-201 | 第12日 10:30 | 北側回廊／道路觀察 | 開放 |
| A-202 | 第12日 10:30 | 北側回廊／道路觀察 | 封閉 |
| A-210 | 第12日 10:35 | 內台補給室／物資收件 | 收件 |

兩份相同時間、同地同類的觀察相互矛盾，不能猜開放／封閉，也不可用較新的補給單取代。唯一正確答案為保留兩份原件、暫緩判定並要求重查。故事「擱置印章」只作為地方環境敘事；不增加全塔旗標、路線、容錯、獎勵或任務進度，不影響已完成演練或真正道路。私人原型以本次記憶布林值記錄完成；離開不阻擋主進程。

旗標以獨立原型私有記憶運作；上游現有旗標規則僅支持 requires/excludes，分支 OR、路線鎖定與演練結算由局部引擎檢驗，未接全塔存檔。正式接入前需協作者核對資料合約與授權，不宣稱世界包已轉換。
