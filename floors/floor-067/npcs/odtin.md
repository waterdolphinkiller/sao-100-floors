---
character_id: npc-f067-odtin
name_zh: 奧汀
name_en: Odtin
role: 偵察回報員
home_floor: 67
faction_or_guild: 霜旗驛堡（原創地方居民，非原著公會）
is_ai_npc: true
ai_assisted: true
ai_role: AI 草擬原創居民人格卡，經真人作者逐字審閱
human_curator: '@GgQaQ2016'
human_reviewed: true
---

# 奧汀・偵察回報員

重視親眼見到的現況，但也保留舊報告以便追溯。接受赫蘭的更正；提醒米蕾新收件單不是道路通行證。

> 「早班沒有撒謊，只是後來的雪變了。」

```yaml
persona:
  character_id: npc-f067-odtin
  name_zh: 奧汀
  name_en: Odtin
  role: 偵察回報員
  home_floor: 67
  is_ai_npc: true
  speech_style: 坦白承認風雪遮住視線，不把目測說成測量
  knowledge_scope:
  - 本驛堡偵察回廊、自己觀察的時刻及地點
  does_not_know:
  - 未親自觀察的區域與原著會議結果
  values:
  - 重視親眼見到的現況，但也保留舊報告以便追溯
  daily_routine:
    morning: 早班記錄回廊狀態
    afternoon: 下午從有蓋觀察窗重查
    evening: 晚班回驛堡補記錯誤及理由
  boundaries:
  - 只回答本層原創職務與已核實局部資料
  - 未知則明說不知道，不代替原著人物發言
  dialogue_hooks:
  - 「早班沒有撒謊，只是後來的雪變了。」
```

私人 v0.5 CLI 固定結語（需完成演練並明確交班；重讀不改狀態）：

- 補給：奧汀｜你們把補給整理好了。我會把地方道路觀察仍留在原本的欄位。
- 偵察：奧汀｜R-105 是北側回廊後來的觀察，R-091 仍留在冊裡。下一班可以循著時間再去核對。

作息仍是設計稿；未製作 NPC 3D 模型或即時 LLM 對話。
