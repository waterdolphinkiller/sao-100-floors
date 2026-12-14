// Floor 99 Zenith Gate — world data. Values follow floors/floor-099 documents; no invented canon.
// Original content labeled in floor docs. Hanging Bell City concept: @chichen1211 (Issue #165).
export const FLOOR = { number:99, nameZh:'天頂之門', nameEn:'The Zenith Gate', diameterKm:1.10,
  levelBand:[126,132], raidSize:48, innMedianCol:16000, keeper:'@roblox01011' };
export const LANDMARKS = [
 {id:'teleport_gate', zh:'轉移門', en:'Teleport Gate', pos:[0,86], r:10},
 {id:'town_of_endings', zh:'終焉之鎮（原創命名）', en:'Town of Endings (original name)', pos:[0,64], r:26},
 {id:'farewell_plaza', zh:'送行廣場', en:'Farewell Plaza', pos:[0,44], r:14},
 {id:'windbell_tower', zh:'聽風鐘塔', en:'Windbell Tower', pos:[-72,30], r:12},
 {id:'hanging_bell_city', zh:'懸鐘城（@chichen1211 構想）', en:'Hanging Bell City (@chichen1211)', pos:[-58,-6], r:20},
 {id:'three_segment_bridge', zh:'三段橋', en:'Three-Segment Bridge', pos:[-30,-22], r:16},
 {id:'hall_of_names', zh:'刻名迴廊', en:'Hall of Names', pos:[64,18], r:14},
 {id:'stillwind_court', zh:'靜風庭院', en:'Stillwind Court', pos:[46,-16], r:12},
 {id:'white_stone_terraces', zh:'白石階梯台地', en:'White-Stone Terraces', pos:[18,8], r:24},
 {id:'outer_gale_corridor', zh:'外環強風迴廊', en:'Outer Gale Corridor', pos:[92,-40], r:16},
 {id:'fivefold_arena', zh:'五連戰競技場', en:'The Fivefold Arena', pos:[0,-52], r:30},
];
export const NPCS = [
 {id:'simon', zh:'老門房賽門', en:'Simon the Gatekeeper', pos:[-6,52], color:0x8a6d4b, model:'npc_blacksmith.glb',
  lines:['名單寫好的人，才進得了門。','你自己的信，寫了沒有？','讓每個走進競技場的人，都不帶著未說出口的話上路。'],
  linesEn:['Only those whose names are written may enter the gate.','Have you written your own letter?']},
 {id:'mira', zh:'補給商米菈', en:'Mira the Supplier', pos:[8,58], color:0xb5524a, model:'npc_argo.glb',
  lines:['進門之前，先吃飽；出門之後，不回頭。','結晶可以省，飯不能省。','明天見套餐——名字要日常，人才敢吃。'],
  linesEn:['Eat your fill before the gate; once you leave, do not look back.']},
 {id:'kazami', zh:'鐘塔守望者風見', en:'Kazami the Windwatcher', pos:[-70,24], color:0x4a7a8c, model:'ally_rapier_fencer.glb',
  lines:['風先到，聲後到，聽懂就來得及。','陣風十四米、西北西……就是說，抓緊。','抵達對岸後敲一聲回鐘，讓留守的人知道你們平安。'],
  linesEn:['Wind arrives first, sound after. Understand it and there is time.']},
 {id:'keeper', zh:'層主常駐角色 @roblox01011', en:'Floor Keeper @roblox01011', pos:[14,44], color:0x3f6fb5, model:'player_swordsman.glb',
  lines:['九十九枚鐘，一枚都不能啞。','懸鐘城的三段橋是 @chichen1211 的構想——一起把門推開。'],
  linesEn:['Ninety-nine bells. Not one may stay mute.']},
];
export const QUEST_CHAIN = [
 {id:'letter', flag:'flag_f099_letter_left', zh:'與賽門對話，留下給第 1 層的信', en:'Talk to Simon, leave a letter for Floor 1', npc:'simon'},
 {id:'supplies', flag:'flag_f099_supply_plan_chosen', zh:'向米菈領取最後補給（結晶＋熱飯）', en:'Collect final supplies from Mira', npc:'mira'},
 {id:'bells', flag:'flag_f099_bells_repaired', zh:'登聽風鐘塔修復啞鐘（風切石像鬼事件戰）', en:'Repair the mute bells (gargoyle event)', npc:'kazami'},
 {id:'bridge', flag:'flag_f099_bridge_segment_3', zh:'擊退斷橋騎士，放下三段橋（@chichen1211 構想）', en:'Defeat the Broken-Bridge Knight, lower the bridge', npc:null},
 {id:'return_bell', flag:'flag_f099_return_bell_rung', zh:'敲響回鐘，讓懸鐘城窗燈亮起', en:'Ring the return bell; window lights kindle', npc:null},
 {id:'raid', flag:'flag_f099_raid_prepared', zh:'前往五連戰競技場入口', en:'Head to the Fivefold Arena entrance', npc:null},
];
export const BOSSES = [ // carried names pending verification; rush structure/LA from Hollow Fragment (non-canon)
 {name:'Radiance Rebirth', bars:2, color:0xf2d38a}, {name:'Blazing Rebirth', bars:2, color:0xe06a3a},
 {name:'Death Rebirth', bars:2, color:0x5a5f7a}, {name:'Chaos Rebirth', bars:2, color:0x8a4a9e},
 {name:'Rulers of Deities', bars:3, color:0xd8dee8, trophy:'Rulers of Hades / Lords of Hell'}];
export const SKILLS = [ // frame data (60fps) per design-spec, original calibration
 {id:'horizontal', zh:'水平斬', hits:1, startup:18, active:6, recovery:42, dmg:1.0},
 {id:'vertical_arc', zh:'垂直弧斬', hits:2, startup:24, active:10, recovery:54, dmg:1.6},
 {id:'zenith_combo', zh:'天頂四連斬', hits:4, startup:30, active:18, recovery:42, dmg:2.8}];
export const SAVE_KEY='sao_f099_save_v1';
export function defaultSave(){ return { schema_version:'1.0', saved_at_iso:new Date().toISOString(),
 player:{handle:localStorage.getItem('sao_player_id')||'roblox01011',level:130,exp:0,hp:27675,hp_max:27675,col:800000,cursor_color:'Green',guild_id:null,skill_slots:[{skill_id:'horizontal',proficiency:900}]},
 progression:{current_floor:99,unlocked_floors:[98,99],cleared_bosses:[]}, inventory:[], world_flags:{} }; }
export function loadSave(){ try{ const s=JSON.parse(localStorage.getItem(SAVE_KEY)); if(s&&s.schema_version==='1.0') return s; }catch(e){} return defaultSave(); }
export function storeSave(s){ s.saved_at_iso=new Date().toISOString(); localStorage.setItem(SAVE_KEY,JSON.stringify(s)); }
