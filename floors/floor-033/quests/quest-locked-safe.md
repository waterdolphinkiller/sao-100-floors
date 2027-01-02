---
quest_id: "quest-f033-locked-safe"
floor: 33
recommended_level: 46
strata_act: 4
title_zh: "沒有鑰匙的保險箱"
title_en: "The Safe Without a Key"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f033_assay_safe_opened"
  - "flag_f033_miner_notes_returned"
  - "flag_f033_miner_notes_audited"
ai_assisted: true
ai_workflow: "層主指定每層要有十個以上支線；AI 撰寫劇情與規則並做進試玩版，用程式自動跑完一次確認流程，待層主審閱"
human_curator: "@isc777"
human_reviewed: false
---

# 支線任務：沒有鑰匙的保險箱

> 兌換商走了，鑰匙也走了。

## 1. 劇情核心與情感張力

礦券兌換所的兌換商半夜離開，把保險箱留在門口。裡面沒有錢，是四十幾個礦工的抵押券：礦坑停工那年，兌換商用一成的價錢收走。照白紙黑字，這些人到現在還欠著。

## 2. 觸發條件與感官開場

兌換所門口的鐵櫃上壓著一張字條：「開得了的人，照良心辦。」

## 3. 分幕劇本與分支

1. **開鎖**：三個轉盤，數字都不一樣。每試一次，會知道有幾個數字和位置都對、幾個只有數字對。
2. **拿給瑪倫**：瑪倫背得出法條，但是把決定留給開門的人。
3. **告訴布蘭特**：抵押券上有布蘭特的名字。

- **還給那四十幾個人**：瑪倫一家一家敲門。布蘭特把自己那張塞進爐子，「燒得比煤慢」。寫入 `flag_f033_miner_notes_returned`。
- **公開對帳**：慢，但是站得住。布蘭特在第一張簽名，「算清楚，睡得著」。寫入 `flag_f033_miner_notes_audited`。

兩個選擇的獎勵相同。

| 數值 | 內容 |
| :--- | :--- |
| 轉盤 | 3 個，數字 0–9 不重複 |

## 4. 世界狀態變更、獎勵與跨層伏筆

- **世界狀態**：寫入 `flag_f033_assay_safe_opened`。保險箱還擺在兌換所門口，門開著，有人在裡面放了一盆仙人掌。
- **獎勵**：3,200 珂爾、高地秘銀 ×2。只發一次。
- **伏筆**：那個兌換商沒有寫去向，留給後面的樓層使用。
