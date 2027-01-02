---
quest_id: "quest-f033-three-dead-keys"
floor: 33
recommended_level: 47
strata_act: 4
title_zh: "三個不響的琴鍵"
title_en: "Three Dead Keys"
quest_type: "支線任務"
estimated_duration_min: 8
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f033_piano_restrung"
ai_assisted: true
ai_workflow: "層主指定每層要有十個以上支線；AI 撰寫劇情與規則並做進試玩版，用程式自動跑完一次確認流程，待層主審閱"
human_curator: "@isc777"
human_reviewed: false
---

# 支線任務：三個不響的琴鍵

> 以前晴天還肯響，現在怎麼按都沒聲音了。

## 1. 劇情核心與情感張力

酒館的鋼琴少了三個音，露露一直繞開它們彈，繞到客人都忘了那裡本來有音。弦鏽斷了，鎮上沒有鋼絲可以換。

## 2. 觸發條件與感官開場

到乾井酒館找露露。其中一個鍵按下去，什麼聲音都沒有。

## 3. 分幕劇本與分支

1. **翅脈**：打倒三隻鏽翅巨蜂。翅脈細又韌，拉直就是琴弦。
2. **調音**：露露彈一遍五個音，玩家照順序按回去。按錯可以再聽一次。

沒有選項。

| 數值 | 內容 |
| :--- | :--- |
| 巨蜂 | 3 隻 |
| 音的數量 | 5 個，四個鍵 |

## 4. 世界狀態變更、獎勵與跨層伏筆

- **世界狀態**：寫入 `flag_f033_piano_restrung`。下雨天那三個鍵還是不響。鏽風鎮一年只下兩次雨。
- **獎勵**：2,400 珂爾、翅脈絲 ×2。只發一次。
- **伏筆**：接到《少了一段的歌》。
