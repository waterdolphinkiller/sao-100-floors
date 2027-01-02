---
quest_id: "quest-f033-ten-days"
floor: 33
recommended_level: 48
strata_act: 4
title_zh: "只夠十天的藥"
title_en: "Ten Days of Medicine"
quest_type: "支線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites:
  - "接下主線"
world_flags_set:
  - "flag_f033_antidote_stock_raised"
ai_assisted: true
ai_workflow: "層主指定每層要有十個以上支線；AI 撰寫劇情與規則並做進試玩版，用程式自動跑完一次確認流程，待層主審閱"
human_curator: "@isc777"
human_reviewed: false
---

# 支線任務：只夠十天的藥

> 七、八、九。抱歉，我在數。

## 1. 劇情核心與情感張力

伊萊每晚數一遍架上的解毒劑，數到十就停。下一支商隊還要半個月才到，而往北走的人越來越多。

## 2. 觸發條件與感官開場

到診所找伊萊。伊萊正在數瓶子，數到九才抬頭。

## 3. 分幕劇本與分支

1. **毒囊**：從巨蜂或巨蜈身上取四個。
2. **仙人掌花**：鎮外北邊的沙地有三朵。
3. **熬藥**：伊萊倒藥，玩家顧火。滾到亮處就離火，三次。
4. **分藥**：多出來二十六瓶。

- **給往北走的人**：解毒劑最多可以帶六瓶。
- **留在診所**：伊萊今晚可以不數了。解毒劑最多可以帶四瓶。

沒做這件任務時最多三瓶。

| 數值 | 內容 |
| :--- | :--- |
| 毒囊 | 4 個 |
| 仙人掌花 | 3 朵 |

## 4. 世界狀態變更、獎勵與跨層伏筆

- **世界狀態**：寫入 `flag_f033_antidote_stock_raised`。診所的窗台多了一排空瓶，每一瓶都有人還。
- **獎勵**：3,400 珂爾、夜開仙人掌花 ×2、古森琥珀樹脂 ×1；解毒劑上限提高到四或六瓶。只發一次。
- **伏筆**：無跨層伏筆。
