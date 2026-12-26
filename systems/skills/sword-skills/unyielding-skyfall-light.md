---
skill_id: unyielding_skyfall_light
name_zh: "無往空飛光"
name_en: "Unyielding Skyfall Light"
category: "單手直劍"
is_combat_skill: true
weapon_category: one_hand_straight_sword
tags: [slash, vertical, aerial, pierce]
tier: unique
required_proficiency: 350
source: original
unique: false
connect: false
floors_usable: [1, 100]
combat_spec:
  multiplier_baseline: normal_attack_average
  pre_motion_ms: 420
  motion_ms: 1200
  post_motion_delay_ms: 750
  hits:
    - { at_ms: 680, damage_mult: 3.6 }
balance_note: "單擊倍率 3.6 高於一般單手直劍劍技，換來的代價是：須完成跨層隱藏任務《熔心龍騎》並打倒龍騎士厄爾德彌才能解鎖，且前搖 420 ms（含起跳）與收招硬直 750 ms 都比一般單手直劍劍技長，躍起期間也容易被打斷或落空。"
floor_tuning: {}
ai_assisted: true
---

# ⚔️ 技能規格：無往空飛光

> 對龍特攻劍技。任務持有者打倒龍騎士厄爾德彌時，與對因福諾斯的 12% 專用傷害加成同時解鎖；若之後任務失敗，這場挑戰解鎖的劍技隨之取消。完成條件並取得「龍騎士」稱號後保留。

## 1. 觸發預備動作（Pre-Motion）
- 任務持有者打倒龍騎士厄爾德彌時解鎖。
- 發動時屈膝蓄力，把劍舉過頭頂，劍身亮起橘紅色的劍技光軌。前搖 420 ms（約 25 格，60 FPS），包含起跳。

## 2. 動作軌跡與物理判定
- **第 1 擊**（680 ms）：躍起後借下墜之勢使劍技產生下壓力，對怪物揮出由上往下的貫通劍光。
- 劍光是劍技系統的光軌效果，不屬魔法。
- 動作總長 1200 ms。倍率以一般攻擊平均傷害為 1.0，本招單擊倍率 3.6。
- **收招硬直**：750 ms。落地後的硬直期間無法立即移動或接下一招，是對手反擊的破綻；隊友可在此時 `Switch` 銜接。

## 3. 實戰定位與克制關係
- 對帶有龍類種族標籤的怪物使用，配合稱號增幅（依 `race: dragon` 判定）：龍類小怪 +8%，龍類 Boss +5%。
- 適合對體型高大、背部或頭頂有弱點的龍類目標由上往下斬落；風險比「無想龍吟」更高，單發傷害也更高。頂棚過低的洞穴或走廊無法完整躍起，開闊空間較適合使用。

## 4. 命名與來源
本專案原創技能，「無往」取勇往直前、無所不克之意，「空飛光」描寫躍起後由上往下墜落的劍光。不使用其他作品的招式名稱，符合無魔法的世界觀。
