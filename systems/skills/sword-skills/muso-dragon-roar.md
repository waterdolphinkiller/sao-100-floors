---
skill_id: muso_dragon_roar
name_zh: "無想龍吟"
name_en: "Muso Dragon Roar"
category: "單手直劍"
is_combat_skill: true
weapon_category: one_hand_straight_sword
tags: [slash, horizontal, heavy]
tier: unique
required_proficiency: 350
source: original
unique: false
connect: false
floors_usable: [1, 100]
combat_spec:
  multiplier_baseline: normal_attack_average
  pre_motion_ms: 350
  motion_ms: 1000
  post_motion_delay_ms: 600
  hits:
    - { at_ms: 450, damage_mult: 3.0 }
balance_note: "單擊倍率 3.0 高於一般單手直劍劍技，換來的代價是：須完成跨層隱藏任務《熔心龍騎》並打倒龍騎士厄爾德彌才能解鎖，且前搖 350 ms 與收招硬直 600 ms 都比一般單手直劍劍技長，失誤時破綻更大。"
floor_tuning: {}
ai_assisted: true
---

# ⚔️ 技能規格：無想龍吟

> 對龍特攻劍技。任務持有者打倒龍騎士厄爾德彌時，與對因福諾斯的 12% 專用傷害加成同時解鎖；若之後任務失敗，這場挑戰解鎖的劍技隨之取消。完成條件並取得「龍騎士」稱號後保留。

## 1. 觸發預備動作（Pre-Motion）
- 任務持有者打倒龍騎士厄爾德彌時解鎖。
- 發動時沉下重心，雙手把劍橫舉到身體一側，劍身亮起橘紅色的劍技光軌。前搖 350 ms（約 21 格，60 FPS）。

## 2. 動作軌跡與物理判定
- **第 1 擊**（450 ms）：在前方由身體一側向另一側水平揮出，發出直且寬的斬擊，涵蓋正面較寬的範圍。
- 劍光是劍技系統的光軌效果，不屬魔法。
- 動作總長 1000 ms。倍率以一般攻擊平均傷害為 1.0，本招單擊倍率 3.0。
- **收招硬直**：600 ms。硬直期間無法立即接下一招，是對手反擊的破綻；隊友可在此時 `Switch` 銜接。

## 3. 實戰定位與克制關係
- 對帶有龍類種族標籤的怪物使用，配合稱號增幅（依 `race: dragon` 判定）：龍類小怪 +8%，龍類 Boss +5%。
- 適合在開闊平原對正面的大型目標使用；狹窄走廊裡寬幅橫斬容易被牆面干擾，前搖與收招硬直也讓它不適合連續亂揮。

## 4. 命名與來源
本專案原創技能，「無想」取心無雜念、一劍定勝負之意，「龍吟」呼應龍騎士與對龍作戰的主題。不使用其他作品的招式名稱，符合無魔法的世界觀。
