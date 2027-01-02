---
quest_id: "quest-f033-dry-tower"
floor: 33
recommended_level: 46
strata_act: 4
title_zh: "水塔只吐沙"
title_en: "The Tower Runs Sand"
quest_type: "支線任務"
estimated_duration_min: 8
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f033_water_tower_fixed"
ai_assisted: true
ai_workflow: "層主指定每層要有十個以上支線；AI 撰寫劇情與規則並做進試玩版，用程式自動跑完一次確認流程，待層主審閱"
human_curator: "@isc777"
human_reviewed: false
---

# 支線任務：水塔只吐沙

> 酒館叫乾井是笑話，水塔乾了就不是了。

## 1. 劇情核心與情感張力

沙暴把水塔底下的閥吹亂了，龍頭早上只吐沙。鎮上存的水夠喝兩天。

## 2. 觸發條件與感官開場

到乾井酒館找歐文。歐文臉上還有沒擦乾淨的沙。

## 3. 分幕劇本與分支

1. **閥箱**：到鎮東的水塔。九個閥有開有關，最下面那個墊圈磨穿了。
2. **墊圈**：到馬欄跟朵特要一塊舊鞍皮。
3. **關閥**：轉一個，上下左右的也會跟著動。九個都關上，水就往鎮上流。
4. **回報**：找歐文。

沒有選項。閥門的排列每次不同，最多四步可以解開，沒有時間限制。

| 數值 | 內容 |
| :--- | :--- |
| 閥門 | 3×3 |

## 4. 世界狀態變更、獎勵與跨層伏筆

- **世界狀態**：寫入 `flag_f033_water_tower_fixed`。水塔下長出一小片草，奈兒用木箱圍了起來。
- **獎勵**：2,800 珂爾、高地秘銀 ×1；在渠口營地補給時多一顆回復結晶。只發一次。
- **伏筆**：無跨層伏筆。
