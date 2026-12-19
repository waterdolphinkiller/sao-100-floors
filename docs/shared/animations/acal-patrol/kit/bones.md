---
ai_assisted: true
ai_role: "整理原生骨名、父鏈與人形骨位對照"
human_curator: "@CyberNovaPixelPulse"
human_reviewed: false
status: draft
---

# 46 骨原名與 VRM 1.0 Humanoid 語意

[播放例子](README.md) · [相同資料的 JSON](profile.json) · [VRM 人形骨位規格](https://github.com/vrm-c/vrm-specification/blob/94e82dd346fa6cf0337c4421728640e5252dd38e/specification/VRMC_vrm-1.0/humanoid.md)

骨名採 GLB 原名，父骨以原始階層為準。VRMA 依骨位語意映射，手指近節可共用曲線，必須分配不同節點。肩骨缺席時先將旋轉轉到校準後的共同基準再合併。指、趾缺少時不把末端運動轉給手腕或腳踝。衣領、袖口、腰帶或手部掛點需要另外記錄局部位姿，這張表沒有指定任何服裝權重。

| 原生名稱 | 部位 | 原生父骨 | 類別 | VRM 語意 | 處理方式 |
|---|---|---|---|---|---|
| `Pelvis` | 骨盆 | Root | 必要 | `hips` | 必要。唯一的人形平移軌，另有旋轉軌。 |
| `Spine` | 脊柱 | Pelvis | 必要 | `spine` | 缺少即回到原生播放。 |
| `Arm.L` | 左上臂 | Clavicle.L | 必要 | `leftUpperArm` | 缺少即回到原生播放。 |
| `Forearm.L` | 左前臂 | Arm.L | 必要 | `leftLowerArm` | 缺少即回到原生播放。 |
| `Hand.L` | 左手腕 | Forearm.L | 必要 | `leftHand` | 缺少即回到原生播放。 |
| `Arm.R` | 右上臂 | Clavicle.R | 必要 | `rightUpperArm` | 缺少即回到原生播放。 |
| `Forearm.R` | 右前臂 | Arm.R | 必要 | `rightLowerArm` | 缺少即回到原生播放。 |
| `Hand.R` | 右手腕 | Forearm.R | 必要 | `rightHand` | 缺少即回到原生播放。 |
| `Head` | 頭部 | Neck | 必要 | `head` | 缺少即回到原生播放。 |
| `Thigh.L` | 左大腿 | Pelvis | 必要 | `leftUpperLeg` | 缺少即回到原生播放。 |
| `Calf.L` | 左小腿 | Thigh.L | 必要 | `leftLowerLeg` | 缺少即回到原生播放。 |
| `Foot.L` | 左足踝 | Calf.L | 必要 | `leftFoot` | 缺少即回到原生播放。 |
| `Thigh.R` | 右大腿 | Pelvis | 必要 | `rightUpperLeg` | 缺少即回到原生播放。 |
| `Calf.R` | 右小腿 | Thigh.R | 必要 | `rightLowerLeg` | 缺少即回到原生播放。 |
| `Foot.R` | 右足踝 | Calf.R | 必要 | `rightFoot` | 缺少即回到原生播放。 |
| `Chest` | 胸部 | Spine | 選配 | `chest` | 缺少時將旋轉依序併入最近保留的子節點。 |
| `Clavicle.L` | 左肩膀・鎖骨 | Chest | 選配 | `leftShoulder` | 缺少時將旋轉依序併入最近保留的子節點。 |
| `Fingers.L` | 左四指 | Hand.L | 選配 | `leftIndexProximal`、`leftMiddleProximal`、`leftRingProximal`、`leftLittleProximal` | 四個不同節點共用一條彎曲曲線。缺少的指節略過。 |
| `Thumb.L` | 左拇指 | Hand.L | 選配 | `leftThumbMetacarpal` | 拇指掌骨。缺少時保留原手腕。 |
| `Clavicle.R` | 右肩膀・鎖骨 | Chest | 選配 | `rightShoulder` | 缺少時將旋轉依序併入最近保留的子節點。 |
| `Fingers.R` | 右四指 | Hand.R | 選配 | `rightIndexProximal`、`rightMiddleProximal`、`rightRingProximal`、`rightLittleProximal` | 四個不同節點共用一條彎曲曲線。缺少的指節略過。 |
| `Thumb.R` | 右拇指 | Hand.R | 選配 | `rightThumbMetacarpal` | 拇指掌骨。缺少時保留原手腕。 |
| `Neck` | 頸部 | Chest | 選配 | `neck` | 缺少時將旋轉依序併入最近保留的子節點。 |
| `Toe.L` | 左腳趾 | Foot.L | 選配 | `leftToes` | 略過缺少的腳趾旋轉，不轉加至腳踝。 |
| `Toe.R` | 右腳趾 | Foot.R | 選配 | `rightToes` | 略過缺少的腳趾旋轉，不轉加至腳踝。 |
| `Root` | 模型根 | — | 合併 | — | 先納入來源世界變換，髖部只套一次。 |
| `Back1.L` | 左後衣襬1 | Pelvis | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Back2.L` | 左後衣襬2 | Back1.L | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Back3.L` | 左後衣襬3 | Back2.L | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Back1.R` | 右後衣襬1 | Pelvis | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Back2.R` | 右後衣襬2 | Back1.R | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Back3.R` | 右後衣襬3 | Back2.R | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Front1.L` | 左前衣襬1 | Pelvis | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Front2.L` | 左前衣襬2 | Front1.L | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Front3.L` | 左前衣襬3 | Front2.L | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Front1.R` | 右前衣襬1 | Pelvis | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Front2.R` | 右前衣襬2 | Front1.R | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Front3.R` | 右前衣襬3 | Front2.R | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Side1.L` | 左側衣襬1 | Pelvis | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Side2.L` | 左側衣襬2 | Side1.L | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Side3.L` | 左側衣襬3 | Side2.L | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Side1.R` | 右側衣襬1 | Pelvis | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Side2.R` | 右側衣襬2 | Side1.R | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Side3.R` | 右側衣襬3 | Side2.R | 延伸 | — | 留在原生 GLB。交換時由目標模型處理衣物。 |
| `Twist.L` | 左前臂扭轉 | Forearm.L | 延伸 | — | 留在原生 GLB。目標扭轉交由自身約束，不再加到手腕。 |
| `Twist.R` | 右前臂扭轉 | Forearm.R | 延伸 | — | 留在原生 GLB。目標扭轉交由自身約束，不再加到手腕。 |
