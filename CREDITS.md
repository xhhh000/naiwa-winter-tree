# 3D Models & Open-Source Credits

本项目为纯前端作品，包含以下第三方开源资源，特此署名：

## 3D 角色模型（`assets/models/*.glb`，共 17 款）

- **来源**：[sheepbooy/naiwa-models](https://github.com/sheepbooy/naiwa-models) (`v1.0.0`，32k 面轻量 PBR 预览版，glTF 2.0 / `.glb` 格式)
- **授权**：[Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)](https://creativecommons.org/licenses/by-nc/4.0/)
- **用途**：奶家家族 17 位角色的 3D 实例化渲染，仅用于非商业的学生教育与创意展示用途。
- **文件名映射**：仓库原始文件为中文名（如 `02-奶蛙-侧身.glb`），本项目按代码中的角色 id 重命名为英文名（如 `naiwa.glb`），内容未作修改。完整映射表见下表。

| 本项目文件 | 上游模型 | 角色 |
| --- | --- | --- |
| `naiwa.glb` | 02-奶蛙-侧身 | 奶娃（经典） |
| `naiwa_heart.glb` | 01-奶蛙-比心 | 比心奶娃 |
| `sigma.glb` | 17-西格玛奶蛙 | 西格玛奶娃 |
| `naidan.glb` | 04-奶蛋 | 奶蛋 |
| `xiaonaiwa.glb` | 03-小奶蛙 | 小奶娃 |
| `naigou.glb` | 07-奶狗 | 奶狗 |
| `naishu.glb` | 05-奶鼠 | 奶鼠 |
| `naidou.glb` | 06-奶豆 | 奶豆 |
| `naifen.glb` | 08-奶粉 | 奶粉 |
| `naiji.glb` | 09-奶鸡 | 奶鸡 |
| `naimao.glb` | 10-奶猫 | 奶猫 |
| `naishi.glb` | 11-奶屎 | 奶屎 |
| `dounai.glb` | 12-豆奶 | 豆奶 |
| `naitu.glb` | 13-奶兔 | 奶兔 |
| `naiyu.glb` | 14-奶鱼 | 奶鱼 |
| `naicha.glb` | 15-奶茶 | 奶茶 |
| `naiping.glb` | 16-奶瓶 | 奶瓶 |

> 上游还有 18-肥嘟嘟袋鼠、19-牛来、20-水豚噜噜 三款模型，本项目代码未引用，故未打包。

## 语音精灵表（`assets/audio/naiwa-voices.mp3`）

- 随同奶娃角色模型一并分发，同样遵循 CC BY-NC 4.0 非商业授权。

## 3D WebGL 引擎（`vendor/three/*`）

- [Three.js](https://threejs.org/)（`three.core.min.js`、`three.module.min.js`、`GLTFLoader.js`、`BufferGeometryUtils.js`），MIT License，Copyright 2010–2026 Three.js Authors。

## 手势识别（运行时 CDN 加载）

- [@mediapipe/hands](https://www.npmjs.com/package/@mediapipe/hands)（Apache 2.0），运行时从 jsDelivr / unpkg 按需加载；若部署了本地 `vendor/mediapipe/`，则优先使用同源资源。

---

**商业使用提示**：3D 模型与语音资源均为 CC BY-NC 4.0（非商业），如需商业用途，请先联系上游版权方取得授权。
