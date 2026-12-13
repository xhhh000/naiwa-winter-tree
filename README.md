# 奶家冬日树 · MochiFamily 3D Soft-Body Tree

一个纯前端的 3D 互动冬日树页面：在浏览器里用 Three.js 渲染软体圣诞树与 17 款奶娃 3D 角色，支持隔空手势识别、麦克风吹气、树梢信笺、拍立得海报、五种空间形态与四种天气效果。无需后端、无需账号、无需安装依赖。

线上原版：<https://cobblab.cn/mochi-tree/index.html>

## 功能特性

- **真 3D 角色**：17 款 32k 面 PBR glTF 模型，硬件 InstancedMesh 实例化渲染，支持高清立体肖像烘焙
- **隔空手势**：基于 MediaPipe Hands 的 11 种手势识别（点赞、挥手、捏合、握拳、比耶、OK、摇滚、666、单指点化、三指、双手比心），无需摄像头时可用面板按钮模拟演示
- **体感吹气**：麦克风音量驱动满树奶娃迎风摇晃
- **五种空间形态**：圣树 / 心阵 / 镜湖 / 星图 / 星轨，可循环切换
- **创作与留影**：树梢祝福信笺、上传画框照片、拍立得纪念海报 PNG 导出
- **软体物理调参**：Q 弹系数、呼吸节律、柔光亮度实时滑块 + 示波器可视化
- **氛围系统**：玻璃穹顶、八音盒、四种粒子天气、六套树体配色

## 快速开始

本项目是纯静态站点，**不需要构建步骤**。因为使用了 ES Module 和 `fetch`，必须通过 HTTP 服务打开，不能直接双击 `index.html`（`file://` 协议会被浏览器拦截）。

方式一 —— Python（大多数系统自带）：

```bash
python -m http.server 8080
# 或 Python 2: python -m SimpleHTTPServer 8080
```

方式二 —— Node.js：

```bash
npx serve . -l 8080
```

然后浏览器访问 <http://localhost:8080/>。

### 浏览器权限

- 摄像头手势识别、麦克风吹气需要浏览器授权，且要求 **HTTPS 或 localhost** 安全上下文。
- 未授权或不支持时，页面会自动降级：手势可用面板按钮模拟，音效由 Web Audio 合成器生成，核心 3D 场景不受影响。

## 目录结构

```
.
├── index.html              # 入口页面（直接引用源码，无需构建）
├── styles/
│   ├── tokens.css          # 设计变量
│   └── main.css            # 主样式与 HUD/抽屉/弹窗
├── src/
│   ├── main.js             # 启动入口与模块编排
│   ├── state.js            # 全局状态、角色档案、调色板等数据
│   ├── spatial-engine.js   # 2D 深度排序 + 真 3D 分层渲染主引擎
│   ├── mochi-3d-renderer.js# Three.js glTF 实例化渲染与肖像烘焙
│   ├── mochi-family.js     # 2D 矢量兜底角色绘制
│   ├── gesture-engine.js   # MediaPipe 手势识别与模拟
│   ├── audio-synth.js      # Web Audio 合成音效与八音盒
│   └── ui-controller.js    # 界面交互与事件绑定
├── assets/
│   ├── models/             # 17 款 3D 角色 glb（32k 预览版）
│   ├── audio/              # 奶娃语音精灵表
│   ├── favicon.svg
│   └── qr-tree.svg
├── vendor/
│   ├── three/              # Three.js 及 GLTFLoader / BufferGeometryUtils
│   └── mediapipe/          # 可选：本地手势模型（缺失时自动回退 CDN）
├── CREDITS.md              # 第三方资源与授权声明
├── LICENSE                 # 授权说明
└── README.md
```

> 本地的 `mochi-tree/` 目录是旧版源码（v=20261208e）的存档副本，已在 `.gitignore` 中排除，不纳入本仓库。主项目以根目录的新版源码（v=20261210b）为准。

## 部署

任意静态托管均可，例如 GitHub Pages、Netlify、Vercel 或对象存储静态网站。以 GitHub Pages 为例：仓库 Settings → Pages → Source 选择主分支根目录即可。注意 3D 模型体积约 18 MB，首次加载需要一点时间，页面已内置首屏光球过渡。

## 授权与致谢

本项目包含第三方资源，使用前请阅读 [CREDITS.md](CREDITS.md) 与 [LICENSE](LICENSE)：

- 3D 角色模型来自 [sheepbooy/naiwa-models](https://github.com/sheepbooy/naiwa-models)，采用 **CC BY-NC 4.0（署名-非商业性使用）** 授权，仅限非商业用途。
- Three.js 采用 MIT 授权。
