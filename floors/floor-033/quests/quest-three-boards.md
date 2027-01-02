---
quest_id: "quest-f033-three-boards"
floor: 33
recommended_level: 46
strata_act: 4
title_zh: "三塊黑板"
title_en: "Three Boards"
quest_type: "支線任務"
estimated_duration_min: 20
cross_floor_thread: ""
prerequisites:
  - "接下主線"
world_flags_set:
  - "flag_f033_three_boards_signed"
ai_assisted: true
ai_workflow: "層主指定每層要有十個以上支線；AI 撰寫劇情與規則並做進試玩版，用程式自動跑完一次確認流程，待層主審閱"
human_curator: "@isc777"
human_reviewed: false
---

# 支線任務：三塊黑板

> 三年了，粉筆都沒動過。

## 1. 劇情核心與情感張力

滿杯大賽、飛刃快手賽、正午拔刃，三塊黑板上的名字三年沒換。歐文嘴上說是大家懶，其實是上一個把名字寫滿三塊板的人往北走了，沒有回來。

## 2. 觸發條件與感官開場

到乾井酒館找歐文。

## 3. 分幕劇本與分支

1. **滿杯大賽**：拿到 255 分，贏過布蘭特。
2. **飛刃快手賽**：拿到銀刃，3,200 分。
3. **正午拔刃**：贏過瑪倫。
4. **領杯子**：回去找歐文。那個人的錫杯還寄在吧台底下。

沒有選項。規則見[日常活動](../daily-life.md)，輸了不扣任何東西，可以一直重來。

| 數值 | 內容 |
| :--- | :--- |
| 比賽 | 3 項，依序進行 |

## 4. 世界狀態變更、獎勵與跨層伏筆

- **世界狀態**：寫入 `flag_f033_three_boards_signed`。錫杯掛在吧台後面，杯底刻的名字又多了一個。
- **獎勵**：3,200 珂爾（與比賽獎金分開計算）、三塊黑板的錫杯、高地秘銀 ×1。只發一次。
- **伏筆**：上一個拿杯子的人沒有寫名字，留給後面的樓層使用。
