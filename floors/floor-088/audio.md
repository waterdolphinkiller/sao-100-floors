---
floor: 88
audio_pack_id: "audio-floor-088"
composer_or_curator: "@iotya"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "依層主在認領 Issue #625 寫下的聲音描述（鶯張木板、梵鐘、千門風鳴）起草編曲規格；BPM、調性、配器與 Prompt 皆為 AI 提案，待層主確認"
human_curator: "@iotya"
human_reviewed: false
---

# 🎵 第 88 層音樂與聲景規格（Audio & Music Spec）

> v0.1 只有編曲規格與可復現的 Prompt，沒有音檔。全部為原創描述，不引用任何既有曲目，也不使用官方原聲帶或無授權音檔。

**全層的編曲原則：** 這一層的玩法靠耳朵。鶯張木板的鳴聲、梵鐘與 Boss 的前搖都是遊戲資訊，配樂要讓出空間：旋律樂器避開板鳴所在的高音域，樂句之間留白，任何時候都不蓋過前搖音。

## 1. 主城主題曲（Town Theme）：懸臺門前町

- **情緒關鍵詞**：坡道上的日常、冷空氣裡的暖燈、安靜而有人氣
- **BPM / 拍號 / 調性**：84 BPM · 4/4 拍 · D 都節音階（D–E♭–G–A–B♭）
- **主奏樂器**：箏主奏、篠笛對旋律、三味線撥奏伴奏、木魚輕拍、低音提琴鋪底
- **結構與循環點（Loop）**：40 小節，約 1:54 無縫循環
- **聲景搭配**：遠處梵鐘由環境音層播放，不寫進樂譜；樂曲在每 8 小節的尾拍留一拍空白給鐘聲
- **AI / 編曲參考 Prompt**：`Original quiet hillside temple-town theme, koto lead, shinobue counter-melody, plucked shamisen, soft wooden fish percussion, upright bass pad, D miyako-bushi scale (D, E-flat, G, A, B-flat), cold clear air with warm lantern light, 84 BPM, 4/4, loopable, sparse arrangement with rests`

## 2. 野外與迷宮氛圍（Field & Labyrinth）

### 野外：萬板原

- **設計**：玩家腳下的鶯張木板本身就是高音旋律，配樂只給低音與長音。尺八長音加低音箏的持續音，樂句之間有長休止。
- **BPM / 拍號 / 調性**：60 BPM · 自由拍感（記譜 4/4）· A 小調五聲
- **動態變奏**：白天（尺八與低音箏，最疏）→ 黃昏（加入弦樂長音）→ 夜晚（只剩低音持續音與風聲）
- **戰鬥銜接**：怪物被板鳴引來時加入太鼓的低音滾奏，不加旋律
- **AI / 編曲參考 Prompt**：`Original sparse field ambience, breathy shakuhachi long tones, low bass koto drone, long silences between phrases, A minor pentatonic, 60 BPM, leaves the high register empty, cold open plateau`

### 迷宮：千門坂

- **壓迫感設計**：無旋律。門洞隧道的風鳴是主體，音樂只疊一層笙的持續和音與很低的弦樂持續音，音高貼著風鳴的基音。玩家在原野上習慣依賴的板聲在這裡聽不清楚，配樂不提供任何節拍。
- **AI / 編曲參考 Prompt**：`Original labyrinth drone, no melody, no pulse, sustained sho clusters over a very low string drone, blends with tunnel wind tone, uneasy and continuous`

## 3. 守層 Boss 戰配樂（Boss Battle）：懸臺雙仁王

兩尊各有一個動機：吼王是尺八的強吹短句，默王是拍子木與休止。

- **Phase 1**：132 BPM · 4/4 拍 · D 小調。太鼓與三味線的固定音型推進，兩個動機分別放在左右聲道，對應兩尊的站位。
- **Phase 2（開閉互換）**：138 BPM。每次〈交位〉時兩個動機交換樂器與聲道；編曲本身不提示誰開誰閉，判斷仍然要靠下顎鋼扣的聲音。
- **Phase 3（拔柱與傾斜）**：144 BPM。兩個動機合併成齊奏，加入低音弦樂的下行固定音型與梵鐘重擊；太鼓改為每小節一擊，讓出〈柱棍橫掃〉拖過木板的連續板鳴。
- **混音規則**：開口吼的哨音、下顎鋼扣聲、踏破前的板聲出現時，配樂在相同頻段自動壓低。
- **AI / 編曲參考 Prompt**：`Original two-guardian boss battle, taiko and shamisen ostinato, two contrasting motifs panned left and right (overblown shakuhachi bursts versus wooden clappers and silence), D minor, 132 BPM rising to 144 BPM, final section in unison with descending low strings and temple bell hits, leaves space for sound cues`
