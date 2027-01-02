---
quest_id: "quest-f033-soap-for-the-inn"
floor: 33
recommended_level: 46
strata_act: 4
title_zh: "旅店的十二箱肥皂"
title_en: "Twelve Crates of Soap"
quest_type: "支線任務"
estimated_duration_min: 5
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f033_inn_soap_delivered"
ai_assisted: true
ai_workflow: "層主指定每層要有十個以上支線；AI 撰寫劇情與規則並做進試玩版，用程式自動跑完一次確認流程，待層主審閱"
human_curator: "@isc777"
human_reviewed: false
---

# 支線任務：旅店的十二箱肥皂

> 太陽一曬就軟，軟了會從箱縫流出來。

## 1. 劇情核心與情感張力

旅店一次訂了十二箱肥皂。漢克扛了八箱，閃了腰，剩下四箱在太陽底下。

## 2. 觸發條件與感官開場

在大街上找漢克。說話的時候，漢克的一隻手一直扶著腰。

## 3. 分幕劇本與分支

1. **扛肥皂**：從貨車旁邊扛到旅店門口，共四趟。扛著的時候只能走，不能揮劍。
2. **回報**：告訴漢克。

沒有選項。每一趟 62 秒，超過時間肥皂就化了，那一箱重來。

| 數值 | 內容 |
| :--- | :--- |
| 趟數 | 4 |
| 每趟時限 | 62 秒 |

## 4. 世界狀態變更、獎勵與跨層伏筆

- **世界狀態**：寫入 `flag_f033_inn_soap_delivered`。旅店門口多了塊牌子：從北邊回來的，熱水不收錢。
- **獎勵**：1,800 珂爾、古森琥珀樹脂 ×1。只發一次。
- **伏筆**：無跨層伏筆。
