---
floor: 99
name_zh: "懸鐘城與三段橋（社群共創擴充）"
name_en: "Hanging Bell City & the Three-Segment Bridge (community co-creation expansion)"
status: "draft"
floor_keeper: "@roblox01011"
contributor: "@chichen1211"
canon_status: "本計畫原創（社群構想整合）；原作/HF/IF 皆無此設定"
ai_assisted: true
human_curator: "@roblox01011"
---

# 懸鐘城與三段橋【本計畫原創・社群共創】

> **構想貢獻者：@chichen1211**（Issue #165，2026-12-14）。本文件為 Tier 2 相容擴寫：將其「懸鐘城、白翼巨鳥/銀葉草、三段橋面逐段放下、斷橋騎士兩階段、敲回鐘窗燈亮起」構想整合為 99 層峽谷外環子區與橋面機制擴充，與既有五連戰（守層 Boss、LA、封閉/抗水晶規則）相容，不取代之。整合與數值校準由層主 @roblox01011 負責，原始構想歸 @chichen1211，依 CC BY-SA 4.0 釋出。

## 1. 定位與相容性

- **懸鐘城**：終焉之鎮西側、聽風鐘塔下方的峽谷外環子區（白石城牆、鋼骨拱門、古鐘塔為地標，與 Act X 白石/鍛金鋼骨/鋼鐵可見度 100% 一致）。定位為門前驛的「守橋聚落」，非第二主城，不與 HF「99 層無獨立主城」考據衝突（全區皆本計畫原創）。
- **三段橋**：懸鐘城與五連戰競技場之間的峽谷橋，橋面分三段懸置、逐段放下。放下前以風蝕棧道＋廢棄吊橋繞行（慢、安全）；三段全放下後成為競技場直達路（快、決戰動線）。橋面機制為物理機關（鎖鏈/絞盤/制動桿），無魔法。
- **斷橋騎士**：守橋機關騎士，**事件遭遇 Boss（本計畫原創），非守層 Boss**——不計 LA、不佔五連戰 11 條總耐久、戰鬥在圈外橋頭平台（非抗水晶區，可撤退重整），與正典封閉/抗水晶規則不衝突（該規則屬守層 Boss 房）。
- **白翼巨鳥**：沿峭壁築巢的非敵對野生生物（環境生態，非野外常駐刷怪，與 HF 無雜兵相容）；受驚時群飛，羽毛為採集素材。**銀葉草**：強風中翻出白色葉背的採集植物，葉背反光兼作風向判讀（與聽風鐘塔預警互補）。

## 2. 劇本節點（@chichen1211 構想）

出發前守鐘人（風見）請攻略隊抵達對岸後敲一聲鐘，讓留守的人知道平安過橋。擊敗斷橋騎士、走過戰鬥中逐段放下的三段橋後，玩家在競技場入口前敲響**回鐘**；遠處懸鐘城與終焉之鎮的窗燈隨後一盞盞亮起——與送行廣場/最後一餐的情感線銜接：燈亮起是「有人還在等」的訊號。旗標：`flag_f099_return_bell_rung`（敲回鐘，窗燈亮起事件）。

## 3. 斷橋騎士兩階段機制（原創設計，數值校準）

**第一階段｜巨劍斬鎖**：騎士以橫掃封走位、蓄力重斬（前搖 ≥1.5s，踏腳鎖定刀路為可讀訊號）。攻略隊分工引招、Switch 交接仇恨，誘使重斬切斷前兩根吊橋鎖鏈——每放下一段橋，多一條走位路線，並趁騎士拔劍硬直進攻。引招失敗可重整再試（無軟鎖）。

**第二階段｜斷刃與鋼鏈**：第二段橋落下後巨劍卡入石座，騎士踩斷劍身，改用斷刃近身追擊＋帶鉤鋼鏈封路（甩出與回收皆可命中，鏈響為出招提示）。隊伍須在橋面換位，讓被鎖定隊員把鏈鉤引向最後一座絞盤；騎士收鏈時扯開制動桿，放下最後一段橋並露出進攻窗口。

```yaml
broken_bridge_knight:  # 【本計畫原創】事件遭遇，非守層 Boss
  contributor: "@chichen1211"
  hp_bars: 2  # 不計入五連戰總耐久 11 條
  last_attack_bonus: null
  arena: "峽谷橋頭平台（圈外，可撤退，結晶可用）"
  phases:
    - id: phase1_greatsword_chaincut
      bridge_segments_released: [1, 2]
      attacks:
        - {name_zh: "封路橫掃", startup: 72, active: 12, recovery: 60, telegraph_s: 1.2, damage_pct_hp: {tank: 0.18, non_tank: 0.45}}
        - {name_zh: "蓄力重斬（斬鎖）", startup: 120, active: 10, recovery: 150, telegraph_s: 2.0, damage_pct_hp: {tank: 0.80, non_tank: 1.20}, note: "踏腳鎖定刀路；命中鎖鏈放下橋段，拔劍硬直為進攻窗口"}
    - id: phase2_broken_blade_chain
      bridge_segments_released: [3]
      attacks:
        - {name_zh: "斷刃追擊", startup: 54, active: 8, recovery: 48, telegraph_s: 0.9, damage_pct_hp: {tank: 0.15, non_tank: 0.40}}
        - {name_zh: "帶鉤鋼鏈（甩出/回收）", startup: 90, active: 18, recovery: 72, telegraph_s: 1.5, damage_pct_hp: {tank: 0.35, non_tank: 0.70}, note: "鏈鉤引向絞盤後收鏈扯開制動桿，放下第三段橋"}
  anti_softlock: "引招失敗可重整站位再試；橋段放下狀態持久化，不重置"
  world_flags_set: [flag_f099_bridge_segment_1, flag_f099_bridge_segment_2, flag_f099_bridge_segment_3, flag_f099_return_bell_rung]
```

## 4. 全感官與音樂（@chichen1211 構想，量化校準）

白石城牆反射清晨天光（6200K 主光）；橋上峽谷側風、鋼索受力聲、腳下低頻震動；城內乾燥石灰與舊木氣味，崖邊濕岩與鐵鏽味。戰鬥音樂以低弦與遠鐘為主，重斬蓄力與鋼鏈回收前壓低音量（ducking），讓拖劍、踏腳與鏈響成為可辨識出招提示（與 audio.md intensity 系統銜接）。

## 5. 待共創補完

路線圖細圖、雙階段分鏡、簡化 3D 場景測試（巨劍斷鏈/鏈鉤開橋可讀性）歡迎 @chichen1211 與社群繼續補充，層主整合並註明貢獻者。
