---
quest_id: "quest-f047-molten-heart-oath"
floor: 47
strata_act: 5
title_zh: "熔心龍騎・第三幕：厄爾德彌的誓言"
title_en: "Molten-Heart Dragon Knight, Act 3: Elderami's Oath"
quest_type: "隱藏事件"
estimated_duration_min: 45
cross_floor_thread: "熔心龍騎"
prerequisites:
  - "持有《熔心龍騎》任務並已取得熔鱗臂甲"
  - "第 47 層已開放；未開放時第三幕暫緩，灼熱與冷灰倒數暫停"
world_flags_set:
  - "flag_f047_molten_heart_oath_accepted"
  - "flag_f047_molten_heart_oath_refused"
ai_assisted: true
ai_workflow: "人類作者定核心設定與各幕流程；AI 協助整理成模板格式，待作者逐字審校"
human_reviewed: false
---

# 📜 劇本與任務：熔心龍騎・第三幕

> 全篇為本專案原創。

在回憶之丘，還不是龍騎士的厄爾德彌將劍遞給玩家，詢問是否要陪他鎮壓世界上的所有龍族。

- **回答是**：得到厄爾德彌的誓言與當下剩餘耐久極低（快耗光）的「執龍者」（厄爾德彌留下的長劍，見 [`../items/item-dragon-wielder.md`](../items/item-dragon-wielder.md)），一柄通體橘紅、刀刃閃爍火光的西式長劍。獎勵 70,100 EXP。若等級未達 Lv.60，前往熔心的內容暫緩，直到 Lv.60 才解鎖；等待期間若冷灰已到期，灼熱會繼續。
- **回答拒絕**：這一幕沒有獎勵，熔鱗臂甲收回，已得經驗保留，任務結束。

**樓層未開放**：若第二幕結束時第 47 層尚未開放，第三幕暫緩，任務欄顯示「等待回憶之丘開放」。暫緩期間任務仍屬於原持有者，灼熱暫停，冷灰倒數也暫停。第 47 層開放後自動接續。這和接受誓言後未達 Lv.60 的暫緩不同：等級暫緩期間，冷灰到期後灼熱會繼續。

**位置**：回憶與抉擇的場景設在回憶之丘紅磚陡路的中段，路旁花壇外側。這是只有任務持有者看得到的回憶場景，不新增物件、不改動既有地景與 NPC，也不佔用入口跨溪橋、溪谷小徑或丘頂中央花壇的靈魂之花花床。此位置已由第 47 層層主 @jimmy77733 確認。
