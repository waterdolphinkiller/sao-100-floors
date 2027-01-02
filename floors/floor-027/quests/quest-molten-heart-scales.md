---
quest_id: "quest-f027-molten-heart-scales"
floor: 27
strata_act: 3
title_zh: "熔心龍騎・第二幕：五十片熔鱗"
title_en: "Molten-Heart Dragon Knight, Act 2: Fifty Molten Scales"
quest_type: "隱藏事件"
estimated_duration_min: 90
cross_floor_thread: "熔心龍騎"
prerequisites:
  - "持有《熔心龍騎》任務並已完成第一幕"
  - "第 27 層已開放；未開放時第二幕暫緩，灼熱與冷灰倒數暫停"
world_flags_set:
  - "flag_f027_molten_heart_scales_collected"  # 只記持有者個人進度，不改變第 27 層世界
ai_assisted: true
ai_workflow: "人類作者定核心設定與各幕流程；AI 協助整理成模板格式，待作者逐字審校"
human_reviewed: false
---

# 📜 劇本與任務：熔心龍騎・第二幕

> 全篇為本專案原創。

玩家依《熔岩火龍紀》的文字來到龍眠溪谷，須先打通溪谷的正常地城，再蒐集 50 片「熔鱗」碎片。獎勵 30,200 EXP。之後回到第 13 層交給鐵匠歐德森。

**與本層設定的關係**：本層設定寫明沉睡巨龍永遠不作為可戰鬥單位登場。熔鱗碎片設定為巨龍傳說留下的舊鱗，不涉及巨龍現身或戰鬥，也不把本層巨龍定為因福諾斯。此點已由第 27 層層主 @james941022 確認。持有者集滿 50 片熔鱗碎片時，寫入 `flag_f027_molten_heart_scales_collected`；此旗標只記錄該角色的個人進度，不改變第 27 層的世界。

**樓層未開放**：若第一幕結束時第 27 層尚未開放，第二幕暫緩，任務欄顯示「等待龍眠溪谷開放」。暫緩期間任務仍屬於原持有者，灼熱暫停，冷灰倒數也暫停。第 27 層開放後自動接續。
