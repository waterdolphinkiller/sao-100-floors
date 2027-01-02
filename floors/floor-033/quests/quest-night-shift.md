---
quest_id: "quest-f033-night-shift"
floor: 33
recommended_level: 47
strata_act: 4
title_zh: "晚班沒回來"
title_en: "Night Shift Is Out"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f033_night_shift_home"
ai_assisted: true
ai_workflow: "層主指定每層要有十個以上支線；AI 撰寫劇情與規則並做進試玩版，用程式自動跑完一次確認流程，待層主審閱"
human_curator: "@isc777"
human_reviewed: false
---

# 支線任務：晚班沒回來

> 牠怕風，不怕人。

## 1. 劇情核心與情感張力

黑馬晚班自己拱開欄門，往東邊跑了。朵特沒有責怪風，也沒有責怪馬，只是一直看著那個空的馬位。

## 2. 觸發條件與感官開場

到馬欄找朵特。欄杆沒斷，門閂上有牙印。

## 3. 分幕劇本與分支

1. **蹄印**：出鎮往東，路上有三處蹄印，步子越來越小。
2. **攤手**：晚班站在擋風的地方。嚇到牠的兩隻沙棘巨蜈還在附近。清掉之後走近，攤開手心站著不動。
3. **牽回家**：牽著晚班走回馬欄。放開太遠，牠會在原地等。
4. **回報**：找朵特。

沒有選項。

| 數值 | 內容 |
| :--- | :--- |
| 蹄印 | 3 處 |
| 沙棘巨蜈 | 2 隻 |

## 4. 世界狀態變更、獎勵與跨層伏筆

- **世界狀態**：寫入 `flag_f033_night_shift_home`。欄門多加了一道閂。晚班隔天就學會了。
- **獎勵**：3,000 珂爾、古森琥珀樹脂 ×1、地龍鱗片 ×1。只發一次。
- **伏筆**：無跨層伏筆。
