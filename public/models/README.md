# 3D 模型放入目录（.glb）

请将图生 3D 工具（混元 3D / Tripo3D / Meshy 等）导出的 `.glb` 文件按下方文件名上传到此目录 `public/models/`：

| 文件名 | 对应食材 | 参考原图 |
| --- | --- | --- |
| `goose.glb` | 大白鹅 | `reference-3d/goose.jpg` |
| `chicken.glb` | 烤全鸡 | `reference-3d/chicken.jpg` |
| `corn.glb` | 烤玉米 | `reference-3d/corn.jpg` |
| `lobster.glb` | 小龙虾 | `reference-3d/lobster.jpg` |
| `sausage.glb` | 烤香肠 | `reference-3d/sausage.jpg` |
| `skewer.glb` | 羊肉串 | `reference-3d/skewer.jpg` |
| `drumstick.glb` | 大鸡腿 | `reference-3d/drumstick.jpg` |
| `rib.glb` | 烤排骨 | `reference-3d/rib.jpg` |
| `mushroom.glb` | 烤香菇 | `reference-3d/mushroom.jpg` |
| `meatball.glb` | 烤丸串 | `reference-3d/meatball.jpg` |

## 导出建议（手机端流畅加载）
- 格式：**GLB（单文件，含贴图）**
- 面数：**Low Poly / 低模**，每个约 **2,000～8,000 面**（最好不超过 10,000 面）
- 贴图分辨率：**512×512 或 1024×1024**
- 单文件大小：建议 **≤ 1 MB / 个**（否则手机加载会慢）

上传后在聊天里告诉我“模型上传好了”，我就会帮你接入 `GLTFLoader` 并自动完成居中、缩放、旋转、材质与碰撞体对齐！
