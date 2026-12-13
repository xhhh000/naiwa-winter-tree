/**
 * 奶家空间软体装置（MochiFamily Tree — Spatial Soft-Body Installation）
 * 双引擎 AI 摄像头隔空手势追踪、全息虚拟手势演示器与麦克风吹气体感引擎
 *
 * 架构亮点：
 * 1. 双引擎高可用架构：MediaPipe Hands 21 点 3D 骨骼主引擎（双 CDN 竞速 + 5.5 秒超时保护）
 *    + 纯原生 60fps 帧差光流与暖肤色质心聚散兜底引擎（离线/超时无缝接管，永不黑屏卡死）。
 * 2. 隐私剪影保护模式（handPrivacyMask）：支持一键隐藏真人画面，仅在精密网格雷达上渲染发光骨骼与光流能量。
 * 3. 6 大隔空魔法手势精准识别：带滑动均值滤波、双阈值迟滞、圆形蓄力确认环与冷却防连跳。
 * 4. 无摄像头全息演示器（simulateGesture）：程序化生成 21 点解剖几何手关键帧过渡动画，100% 真实派发空间事件与音效。
 * 5. 麦克风吹气起风体感（toggleMicBreeze）：高灵敏湍流风压提取与自适应底噪校准，一口气吹飞整棵树上的奶娃。
 */

import { AppState, Bus, setState, SPATIAL_MODES, WEATHERS } from './state.js';

// MediaPipe Hands 优先走本地同源私有化目录（国内手机秒开零墙），外网 CDN 仅作极端兜底
const LOCAL_MEDIAPIPE_BASE = './vendor/mediapipe/';
const MEDIAPIPE_CDN_BASES = [
  LOCAL_MEDIAPIPE_BASE,
  'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/',
  'https://unpkg.com/@mediapipe/hands@0.4.1675469240/'
];

// MediaPipe 首屏快速等待窗口（毫秒）：即使弱网超过该窗口，后台仍会继续完成加载并无缝热升级至 21 点骨骼引擎！
const MEDIAPIPE_TIMEOUT_MS = 12000;

/**
 * 检测是否为手机/平板移动触屏设备（启用 Lite 极速模型与手持增强防抖）
 */
function isMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /Mobi|Android|iPhone|iPad|iPod|HarmonyOS/i.test(navigator.userAgent || '') ||
    (typeof window !== 'undefined' && window.innerWidth <= 820 && 'ontouchstart' in window)
  );
}

// 舞台 HUD 色彩令牌
const HUD_COLORS = {
  bg: '#141414',
  surface: '#1B1B1B',
  border: '#34322E',
  paper: '#F1EDE4',
  paperSoft: '#FAF7F0',
  muted: '#8E8A80',
  navy: '#193564',
  gold: '#E2B23E',
  goldDeep: '#C99A2E',
  steel: '#80A9CA',
  red: '#E8431F'
};

// 21 点手部骨骼拓扑连接定义：手掌基座与五指三节骨链
const PALM_CONNECTIONS = [
  [0, 1], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17]
];

const FINGER_CHAINS = {
  thumb: [[1, 2], [2, 3], [3, 4]],
  index: [[5, 6], [6, 7], [7, 8]],
  middle: [[9, 10], [10, 11], [11, 12]],
  ring: [[13, 14], [14, 15], [15, 16]],
  pinky: [[17, 18], [18, 19], [19, 20]]
};

const FINGERTIP_INDICES = new Set([4, 8, 12, 16, 20]);

// 手势双语状态铭牌字典（严格零 Emoji · 覆盖 10 大隔空魔法手势）
const GESTURE_LABELS = {
  NONE: { zh: '等待手部入画 · 雷达待命', en: 'STANDBY · AWAITING HAND' },
  PALM_MOVE: { zh: '五指张开 · 隔空拨树与星尘风场', en: 'PALM_MOVE · ORBIT & WIND' },
  PINCH_DRAG: { zh: '双指捏合 · 隔空揉捏与微距推拉', en: 'PINCH_DRAG · SQUISH & ZOOM' },
  FIST_CHARGE: { zh: '握拳聚能 · 猛张五指释放星爆', en: 'FIST_CHARGE · HOLD TO BURST' },
  FIST_BURST: { zh: '五指怒放 · 星爆谐波绽放', en: 'FIST_BURST · SUPERNOVA WAVE' },
  VICTORY_MORPH: { zh: '剪刀手比耶 · 切换五维空间形态', en: 'VICTORY_MORPH · CYCLE MODE' },
  THUMB_SPAWN: { zh: '竖大拇指点赞 · 狂飙飞入大军与神评弹幕', en: 'THUMB_LIKE · MASS FLY-IN & COMMENTS' },
  OK_SNAPSHOT: { zh: 'OK 手势 · 立体心阵与留影快门', en: 'OK_SNAPSHOT · HEART / SHUTTER' },
  ROCK_DISCO: { zh: '摇滚手势 · 极光幻彩全树蹦迪狂欢', en: 'ROCK_DISCO · AURORA PARTY' },
  SHAKA_GATHER: { zh: '比 666 手势 · 篝火围炉干杯与喝彩弹幕', en: 'SHAKA_666 · HEARTH TOAST' },
  POINT_FUSE: { zh: '单指仙女棒 · 点化双员贴贴合体与换天气', en: 'WAND_POINT · FUSION & WEATHER' },
  TRIPLE_DROP: { zh: '三指手势 · 重力散落打滚 / 飞回归位', en: 'TRIPLE_SIGN · DROP / REGROUP' },
  DUAL_CARNIVAL: { zh: '双手同框比心 · 全族水晶穹顶盛典', en: 'DUAL_HANDS · GRAND CARNIVAL' }
};

// 程序化虚拟机械几何手 21 点解剖关键帧姿态库（归一化坐标 0..1）
const VIRTUAL_POSES = {
  // 五指自然舒展标准掌
  OPEN: [
    [0.50, 0.83],
    [0.41, 0.76], [0.34, 0.67], [0.28, 0.58], [0.23, 0.50],
    [0.43, 0.57], [0.40, 0.43], [0.38, 0.32], [0.37, 0.22],
    [0.49, 0.55], [0.49, 0.40], [0.49, 0.28], [0.49, 0.18],
    [0.55, 0.57], [0.57, 0.43], [0.58, 0.32], [0.59, 0.23],
    [0.61, 0.61], [0.64, 0.49], [0.66, 0.40], [0.68, 0.32]
  ],
  // 拇指食指精准捏合
  PINCH: [
    [0.50, 0.83],
    [0.42, 0.75], [0.38, 0.64], [0.40, 0.53], [0.45, 0.45],
    [0.44, 0.57], [0.42, 0.46], [0.43, 0.42], [0.45, 0.44],
    [0.50, 0.56], [0.52, 0.47], [0.53, 0.49], [0.52, 0.55],
    [0.56, 0.58], [0.58, 0.51], [0.58, 0.55], [0.56, 0.61],
    [0.61, 0.62], [0.63, 0.56], [0.62, 0.60], [0.60, 0.65]
  ],
  // 四指紧握蓄力拳
  FIST: [
    [0.50, 0.78],
    [0.42, 0.71], [0.39, 0.61], [0.44, 0.57], [0.50, 0.58],
    [0.43, 0.55], [0.42, 0.49], [0.44, 0.56], [0.45, 0.62],
    [0.49, 0.54], [0.49, 0.48], [0.50, 0.56], [0.50, 0.63],
    [0.55, 0.55], [0.55, 0.49], [0.55, 0.57], [0.54, 0.63],
    [0.60, 0.58], [0.61, 0.53], [0.59, 0.59], [0.58, 0.64]
  ],
  // 五指怒放星爆扩张态
  BURST: [
    [0.50, 0.85],
    [0.39, 0.76], [0.30, 0.66], [0.22, 0.56], [0.16, 0.46],
    [0.41, 0.55], [0.36, 0.39], [0.33, 0.26], [0.30, 0.14],
    [0.49, 0.53], [0.49, 0.36], [0.49, 0.22], [0.49, 0.10],
    [0.57, 0.55], [0.61, 0.39], [0.64, 0.26], [0.67, 0.15],
    [0.63, 0.60], [0.69, 0.47], [0.73, 0.36], [0.77, 0.26]
  ],
  // 剪刀手比耶 V 字结印
  VICTORY: [
    [0.50, 0.84],
    [0.42, 0.75], [0.40, 0.65], [0.46, 0.59], [0.52, 0.58],
    [0.44, 0.57], [0.40, 0.43], [0.37, 0.30], [0.34, 0.18],
    [0.50, 0.56], [0.53, 0.42], [0.56, 0.29], [0.59, 0.17],
    [0.55, 0.58], [0.56, 0.52], [0.55, 0.59], [0.53, 0.64],
    [0.60, 0.61], [0.61, 0.56], [0.59, 0.62], [0.57, 0.67]
  ],
  // 竖起大拇指点赞召唤态
  THUMB_UP: [
    [0.43, 0.76],
    [0.44, 0.62], [0.45, 0.47], [0.45, 0.34], [0.45, 0.21],
    [0.53, 0.55], [0.61, 0.55], [0.58, 0.59], [0.52, 0.59],
    [0.53, 0.61], [0.62, 0.61], [0.59, 0.65], [0.52, 0.65],
    [0.53, 0.67], [0.61, 0.67], [0.58, 0.71], [0.52, 0.71],
    [0.52, 0.73], [0.59, 0.73], [0.57, 0.76], [0.51, 0.76]
  ],
  // OK 手势三指舒展成环态
  OK: [
    [0.50, 0.84],
    [0.41, 0.75], [0.36, 0.64], [0.37, 0.53], [0.43, 0.48],
    [0.44, 0.57], [0.39, 0.45], [0.40, 0.42], [0.43, 0.47],
    [0.50, 0.55], [0.50, 0.41], [0.51, 0.29], [0.52, 0.19],
    [0.55, 0.57], [0.58, 0.43], [0.60, 0.32], [0.62, 0.22],
    [0.60, 0.61], [0.64, 0.49], [0.68, 0.39], [0.71, 0.30]
  ],
  // 摇滚手势（食指 + 小指高高竖起，中指无名指收起）
  ROCK: [
    [0.50, 0.84],
    [0.42, 0.75], [0.41, 0.65], [0.47, 0.59], [0.52, 0.59],
    [0.43, 0.57], [0.39, 0.42], [0.36, 0.29], [0.34, 0.17],
    [0.49, 0.56], [0.49, 0.51], [0.50, 0.58], [0.50, 0.64],
    [0.55, 0.57], [0.56, 0.52], [0.55, 0.59], [0.54, 0.65],
    [0.61, 0.60], [0.65, 0.46], [0.68, 0.34], [0.71, 0.22]
  ],
  // 比 666 手势（大拇指 + 小指左右大幅舒展，中间三指弯曲）
  SHAKA: [
    [0.50, 0.82],
    [0.39, 0.74], [0.30, 0.64], [0.22, 0.55], [0.15, 0.46],
    [0.45, 0.57], [0.45, 0.51], [0.46, 0.58], [0.47, 0.64],
    [0.50, 0.56], [0.51, 0.50], [0.51, 0.58], [0.51, 0.64],
    [0.55, 0.58], [0.56, 0.52], [0.56, 0.59], [0.55, 0.65],
    [0.61, 0.61], [0.68, 0.52], [0.75, 0.44], [0.82, 0.36]
  ],
  // 单指仙女棒（仅食指笔直朝天点化）
  POINT: [
    [0.50, 0.84],
    [0.42, 0.75], [0.41, 0.65], [0.46, 0.60], [0.51, 0.60],
    [0.46, 0.56], [0.47, 0.41], [0.48, 0.28], [0.49, 0.15],
    [0.51, 0.56], [0.52, 0.51], [0.52, 0.59], [0.51, 0.65],
    [0.56, 0.58], [0.57, 0.53], [0.56, 0.60], [0.55, 0.66],
    [0.60, 0.61], [0.61, 0.56], [0.60, 0.63], [0.58, 0.68]
  ],
  // 三指并立手势（食指+中指+无名指三指伸直，小指收拢）
  TRIPLE: [
    [0.50, 0.84],
    [0.42, 0.75], [0.41, 0.66], [0.46, 0.62], [0.52, 0.63],
    [0.43, 0.57], [0.39, 0.42], [0.37, 0.29], [0.35, 0.18],
    [0.50, 0.55], [0.50, 0.40], [0.50, 0.27], [0.50, 0.16],
    [0.56, 0.57], [0.59, 0.43], [0.62, 0.30], [0.64, 0.19],
    [0.61, 0.61], [0.62, 0.56], [0.60, 0.63], [0.58, 0.68]
  ]
};

/**
 * 计算二维/三维点欧氏距离
 */
function dist2D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * 计算三点关节弯曲夹角余弦值（向量 BA 到 BC 的顺向伸展余弦，越接近 1 越笔直）
 */
function jointCosine(a, b, c) {
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const m1 = Math.hypot(v1x, v1y) || 1e-6;
  const m2 = Math.hypot(v2x, v2y) || 1e-6;
  return (v1x * v2x + v1y * v2y) / (m1 * m2);
}

/**
 * 平滑三次缓动函数
 */
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * 线性插值
 */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * 数值限幅
 */
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class GestureEngine {
  /**
   * @param {Object} options
   * @param {import('./audio-synth.js').AudioSynth} options.audio 空间音效合成器实例
   */
  constructor({ audio } = {}) {
    this.audio = audio || null;

    // 减弱动态偏好检测（无障碍降级保护）
    this._reducedMotionQuery = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    this.reducedMotion = Boolean(this._reducedMotionQuery?.matches);
    if (this._reducedMotionQuery?.addEventListener) {
      this._reducedMotionQuery.addEventListener('change', (e) => {
        this.reducedMotion = Boolean(e.matches);
      });
    }

    // 摄像头与 MediaPipe 运行时状态
    this._cameraActive = false;
    this._cameraStarting = false;
    this._videoStream = null;
    this._mpHands = null;
    this._mpBusy = false;
    this._mpErrorCount = 0;
    this._mpLatestLandmarks = null;
    this._mpSecondaryLandmarks = null;
    this._mpLatestHandCount = 0;
    this._mpLastResultTime = 0;
    this._mpResultSeq = 0;
    this._mpProcessedSeq = 0;
    this._mpLastSendTs = 0;
    this._mpLoadPromise = null;
    this._mpPrefetched = false;
    this._thumbComboCount = 0;
    this._lastThumbTriggerTs = 0;

    // 原生离线光流引擎离屏采样缓冲区（80x60 高帧率低开销）
    this._flowWidth = 80;
    this._flowHeight = 60;
    this._flowCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (this._flowCanvas) {
      this._flowCanvas.width = this._flowWidth;
      this._flowCanvas.height = this._flowHeight;
      this._flowCtx = this._flowCanvas.getContext('2d', { willReadFrequently: true });
    }
    this._prevLuma = null;
    this._flowState = {
      hasTarget: false,
      cx: 0.5,
      cy: 0.5,
      prevCx: 0.5,
      prevCy: 0.5,
      vx: 0,
      vy: 0,
      spread: 0.15,
      prevSpread: 0.15,
      compactSince: 0,
      wasCompact: false,
      motionEnergy: 0,
      vectors: []
    };

    // 手势滑动均值滤波与状态机变量
    this._filter = {
      hasPrevPalm: false,
      palmX: 0.5,
      palmY: 0.5,
      prevPalmX: 0.5,
      prevPalmY: 0.5,
      ptrX: 0.5,
      ptrY: 0.5,
      palmScale: 0.18,
      prevPalmScale: 0.18,
      historyPalmX: [],
      historyPalmY: []
    };

    // 双阈值捏合迟滞与蓄力防抖计时器
    this._isPinching = false;
    this._pointerActive = false;
    this._fistCharging = false;
    this._fistStartTs = 0;
    this._lastValidFistTs = 0;
    this._burstFlashUntil = 0;
    this._moodRestoreTimer = null;

    // 离散手势蓄力进度与冷却时间戳（含 165ms 手持闪断宽容保持窗口）
    this._dwell = {
      gesture: 'NONE',
      startTs: 0,
      lastSeenTs: 0,
      progress: 0
    };
    this._cooldownUntil = {
      FIST_BURST: 0,
      VICTORY_MORPH: 0,
      THUMB_SPAWN: 0,
      OK_SNAPSHOT: 0,
      ROCK_DISCO: 0,
      SHAKA_GATHER: 0,
      POINT_FUSE: 0,
      TRIPLE_DROP: 0,
      DUAL_CARNIVAL: 0
    };

    // HUD 能量脉冲环队列与全息模拟动画上下文
    this._pulses = [];
    this._sim = null;
    this._activeFingerFlags = {
      thumb: false,
      index: false,
      middle: false,
      ring: false,
      pinky: false
    };

    // 麦克风吹气起风体感状态
    this._micActive = false;
    this._micStarting = false;
    this._micStream = null;
    this._micAudioCtx = null;
    this._micSource = null;
    this._micFilter = null;
    this._micAnalyser = null;
    this._micFreqData = null;
    this._micTimeData = null;
    this._micNoiseFloor = 0.018;
    this._micCalibratingUntil = 0;
    this._micSmoothedLevel = 0;

    // 内部状态同步锁（防止 setState <-> state:change 循环重入）
    this._syncingHandState = false;
    this._syncingMicState = false;

    // 主循环句柄
    this._rafId = null;
    this._lastFrameTs = 0;

    this._bindBusListeners();
    this._startLoop();
  }

  /**
   * 绑定全局事件总线监听，确保外部通过 setState 或 Bus 事件均可无缝驱动手势与麦克风系统
   */
  _bindBusListeners() {
    this._unsubState = Bus.on('state:change', ({ key, value }) => {
      if (key === 'handTracking' && !this._syncingHandState) {
        if (value && !this._cameraActive && !this._cameraStarting) {
          this.startCamera();
        } else if (!value && this._cameraActive) {
          this.stopCamera();
        }
      }
      if (key === 'micBreezeActive' && !this._syncingMicState) {
        if (value && !this._micActive && !this._micStarting) {
          this.toggleMicBreeze(true);
        } else if (!value && this._micActive) {
          this.toggleMicBreeze(false);
        }
      }
    });

    this._unsubSim = Bus.on('gesture:simulate', ({ type } = {}) => {
      if (type) this.simulateGesture(type);
    });

    this._unsubToggleCam = Bus.on('gesture:toggleCamera', ({ forceState } = {}) => {
      this.toggleCamera(forceState);
    });

    this._unsubToggleMic = Bus.on('mic:toggle', ({ forceState } = {}) => {
      this.toggleMicBreeze(forceState);
    });
  }

  /**
   * 静默预热同源 ./vendor/mediapipe/ 核心 Lite 模型与 WASM 进浏览器 HTTP Cache（零阻塞、零报错）
   */
  _prefetchLocalMediaPipeAssets() {
    if (this._mpPrefetched || this._mpHands || typeof fetch !== 'function') return;
    this._mpPrefetched = true;
    const files = [
      'hands.js',
      'hands.binarypb',
      'hands_solution_packed_assets_loader.js',
      'hands_solution_simd_wasm_bin.js',
      'hand_landmark_lite.tflite',
      'hands_solution_packed_assets.data',
      'hands_solution_simd_wasm_bin.wasm'
    ];
    (async () => {
      for (const f of files) {
        if (this._mpHands) break;
        try {
          await fetch(`${LOCAL_MEDIAPIPE_BASE}${f}`, { cache: 'force-cache' });
        } catch (_) {
          break;
        }
      }
    })();
  }

  /**
   * 懒获取或兜底创建隐藏的摄像头 <video id="handVideo"> 元素
   */
  _getVideoEl() {
    if (typeof document === 'undefined') return null;
    let video = document.getElementById('handVideo');
    if (!video) {
      video = document.createElement('video');
      video.id = 'handVideo';
      document.body.appendChild(video);
    }
    video.hidden = false;
    video.playsInline = true;
    video.autoplay = true;
    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.setAttribute('autoplay', '');
    video.muted = true;
    return video;
  }

  /**
   * 懒获取 HUD 雷达画布 <canvas id="handHudCanvas">
   */
  _getHudCanvas() {
    if (typeof document === 'undefined') return null;
    return document.getElementById('handHudCanvas');
  }

  /**
   * 安全更新 handTracking 状态避免重入
   */
  _setHandTrackingState(val) {
    this._syncingHandState = true;
    try {
      setState('handTracking', val);
    } finally {
      this._syncingHandState = false;
    }
  }

  /**
   * 安全更新 micBreezeActive 状态避免重入
   */
  _setMicBreezeState(val) {
    this._syncingMicState = true;
    try {
      setState('micBreezeActive', val);
    } finally {
      this._syncingMicState = false;
    }
  }

  /**
   * 更新当前手势代号并广播详细 HUD 状态事件
   */
  _setCurrentGesture(code, progress = 0) {
    setState('currentGesture', code);
    const meta = GESTURE_LABELS[code] || GESTURE_LABELS.NONE;
    Bus.emit('gesture:status', {
      gesture: code,
      zh: meta.zh,
      en: meta.en,
      progress,
      engineMode: AppState.handEngineMode
    });
  }

  /**
   * 添加一枚 HUD 几何扩散脉冲波纹
   */
  _spawnHudPulse(nx = 0.5, ny = 0.5, color = HUD_COLORS.gold, maxRadius = 62) {
    this._pulses.push({
      nx,
      ny,
      color,
      maxRadius,
      born: performance.now(),
      duration: this.reducedMotion ? 360 : 680
    });
    if (this._pulses.length > 8) {
      this._pulses.shift();
    }
  }

  // ============================================================================
  // 一、 双引擎高可用摄像头启停与 MediaPipe 双 CDN 竞速加载（5.5s 超时保护）
  // ============================================================================

  /**
   * 切换摄像头隔空手势追踪开关
   * @param {boolean} [forceState] 可选强制目标状态
   * @returns {Promise<boolean>} 当前是否处于激活态
   */
  async toggleCamera(forceState) {
    const target = typeof forceState === 'boolean' ? forceState : !this._cameraActive;
    if (target) {
      return this.startCamera();
    }
    this.stopCamera();
    return false;
  }

  /**
   * 兼容别名：切换摄像头手势追踪
   */
  async toggleHandTracking(forceState) {
    return this.toggleCamera(forceState);
  }

  /**
   * 兼容别名：切换摄像头手势追踪
   */
  async toggle(forceState) {
    return this.toggleCamera(forceState);
  }

  /**
   * 兼容别名：启动摄像头手势追踪
   */
  async start() {
    return this.startCamera();
  }

  /**
   * 兼容别名：停止摄像头手势追踪
   */
  stop() {
    this.stopCamera();
  }

  /**
   * 切换隐私剪影保护开关（不绘真人画面，仅绘炭黑网格雷达与发光骨骼）
   * @param {boolean} [forceState]
   */
  togglePrivacyMask(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !AppState.handPrivacyMask;
    setState('handPrivacyMask', next);
    Bus.emit('toast:show', {
      zh: next ? '手势隐私剪影保护已开启' : '手势实时胶片视窗已开启',
      en: next ? 'PRIVACY SILHOUETTE · ON' : 'CAMERA FILM HUD · ON',
      accent: false
    });
    return next;
  }

  /**
   * 启动摄像头流，并行竞速加载 MediaPipe 21 点骨骼主引擎，超时/受限无缝降级至原生光流引擎
   */
  async startCamera() {
    if (this._cameraActive) return true;
    if (this._cameraStarting) return false;

    this._cameraStarting = true;
    this.audio?.unlock?.();
    setState('handEngineMode', 'loading');

    try {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        throw new Error('MEDIA_DEVICES_UNSUPPORTED');
      }

      const mobile = isMobileDevice();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: mobile
          ? {
              facingMode: 'user',
              width: { ideal: 360 },
              height: { ideal: 480 },
              frameRate: { ideal: 30, max: 30 }
            }
          : {
              width: { ideal: 320 },
              height: { ideal: 240 },
              facingMode: 'user'
            },
        audio: false
      });

      const video = this._getVideoEl();
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        throw new Error('VIDEO_ELEMENT_MISSING');
      }

      this._videoStream = stream;
      video.srcObject = stream;
      await new Promise((resolve) => {
        const done = () => resolve();
        if (video.readyState >= 2) {
          resolve();
          return;
        }
        video.addEventListener('loadeddata', done, { once: true });
        setTimeout(done, 1200);
      });
      await video.play().catch(() => {});

      this._cameraActive = true;
      this._setHandTrackingState(true);
      this._resetTrackingFilters();

      // 尝试在快速窗口内完成 MediaPipe Hands 21 点骨骼主引擎初始化；若弱网未下完则后台继续加载并自动热升级！
      const mpReady = await this._initMediaPipeWithTimeout(video);
      if (!this._cameraActive) {
        // 启动期间用户已主动关闭
        return false;
      }

      if (mpReady) {
        setState('handEngineMode', 'mediapipe');
        Bus.emit('toast:show', {
          zh: 'AI 21点骨骼隔空手势已联机',
          en: 'MEDIAPIPE 21-PT SKELETON ONLINE',
          accent: false
        });
      } else {
        // 弱网仍在下载骨骼模型：先由稳态防抖引擎值守，后台一旦下载完毕立即无缝热升级至 21 点骨骼！
        setState('handEngineMode', 'optical-flow');
        Bus.emit('toast:show', {
          zh: '正在同步 21 点骨骼模型，完成后自动热升级…',
          en: 'SYNCING 21-PT MODEL · AUTO UPGRADE',
          accent: false
        });
      }

      return true;
    } catch (err) {
      // 无摄像头或未授予权限：优雅降级为全息手势模拟舱并播放一次欢迎演示
      this._cleanupCameraStream();
      this._cameraActive = false;
      this._setHandTrackingState(false);
      setState('handEngineMode', 'simulated');
      this._setCurrentGesture('NONE', 0);

      Bus.emit('toast:show', {
        zh: '未检测到可用摄像头，已就绪全息手势指令台',
        en: 'CAMERA UNAVAILABLE · HOLOGRAM SIM READY',
        accent: false
      });
      return false;
    } finally {
      this._cameraStarting = false;
    }
  }

  /**
   * 停止摄像头追踪并彻底释放硬件流与空间指针状态
   */
  stopCamera() {
    this._cameraActive = false;
    this._cleanupCameraStream();
    this._releaseActiveSpatialForces();
    this._setHandTrackingState(false);
    setState('handEngineMode', this._sim ? 'simulated' : 'idle');
    if (!this._sim) {
      this._setCurrentGesture('NONE', 0);
    }
  }

  /**
   * 释放底层摄像头媒体轨道
   */
  _cleanupCameraStream() {
    if (this._videoStream) {
      this._videoStream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch (_) {
          // 忽略轨道停止异常
        }
      });
      this._videoStream = null;
    }
    const video = typeof document !== 'undefined' ? document.getElementById('handVideo') : null;
    if (video && video.srcObject) {
      video.srcObject = null;
    }
    this._mpLatestLandmarks = null;
    this._mpSecondaryLandmarks = null;
    this._mpLatestHandCount = 0;
    this._prevLuma = null;
  }

  /**
   * 释放尚未结束的指针风场与握拳聚能状态，防止舞台残留微缩或准星
   */
  _releaseActiveSpatialForces() {
    if (this._pointerActive || this._isPinching) {
      this._pointerActive = false;
      this._isPinching = false;
      Bus.emit('gesture:pointer', { nx: 0.5, ny: 0.5, active: false, pinching: false });
    }
    if (this._fistCharging) {
      this._fistCharging = false;
      Bus.emit('gesture:burst', { charging: false, release: false });
    }
    this._dwell.gesture = 'NONE';
    this._dwell.progress = 0;
  }

  /**
   * 重置滤波器历史队列
   */
  _resetTrackingFilters() {
    this._filter.hasPrevPalm = false;
    this._filter.historyPalmX = [];
    this._filter.historyPalmY = [];
    this._prevLuma = null;
    this._flowState.hasTarget = false;
    this._flowState.wasCompact = false;
    this._lastValidFistTs = 0;
    this._fistCharging = false;
    this._isPinching = false;
  }

  /**
   * 单例加载并预热 MediaPipe Hands Lite 21 点骨骼引擎（支持弱网后台无缝热升级 Hot-Upgrade，绝不锁死在光流模式）
   * @param {HTMLVideoElement} _video
   * @returns {Promise<boolean>}
   */
  async _initMediaPipeWithTimeout(_video) {
    if (this._mpHands) {
      return true;
    }

    if (!this._mpLoadPromise) {
      this._mpLoadPromise = (async () => {
        const winningBase = await this._loadHandsScriptRacing();
        if (!winningBase || typeof window === 'undefined' || typeof window.Hands !== 'function') {
          this._mpLoadPromise = null;
          return false;
        }

        const hands = new window.Hands({
          locateFile: (file) => `${winningBase}${file}`
        });

        const mobile = isMobileDevice();
        hands.setOptions({
          maxNumHands: 2,
          // 全局采用 Lite (0) 2.0MB 高速轻量模型：精度媲美 Full，下载快 2.6 倍，手机推理提速 3 倍不卡顿
          modelComplexity: 0,
          minDetectionConfidence: mobile ? 0.48 : 0.54,
          minTrackingConfidence: mobile ? 0.46 : 0.52
        });

        hands.onResults((results) => this._onMediaPipeResults(results));

        if (typeof hands.initialize === 'function') {
          await hands.initialize();
        }

        this._mpHands = hands;
        this._mpErrorCount = 0;

        // 若此前因弱网先进入了 optical-flow 过渡态，此刻立即无缝热升级切换至 21 点骨骼主引擎！
        if (this._cameraActive && AppState.handEngineMode !== 'mediapipe') {
          setState('handEngineMode', 'mediapipe');
          Bus.emit('toast:show', {
            zh: 'AI 21点骨骼隔空手势已热升级联机',
            en: 'MEDIAPIPE 21-PT SKELETON ONLINE',
            accent: false
          });
        }
        return true;
      })().catch((err) => {
        console.warn('[GestureEngine] MediaPipe 初始化降级:', err);
        this._mpLoadPromise = null;
        return false;
      });
    }

    let timeoutTimer = null;
    const timeoutPromise = new Promise((resolve) => {
      timeoutTimer = setTimeout(() => resolve(false), MEDIAPIPE_TIMEOUT_MS);
    });

    try {
      const ok = await Promise.race([this._mpLoadPromise, timeoutPromise]);
      return Boolean(ok);
    } finally {
      if (timeoutTimer) clearTimeout(timeoutTimer);
    }
  }

  /**
   * 优先零并发损耗探测本地同源 ./vendor/mediapipe/（国内手机秒开且 0 ERR_ABORTED），仅当本地不可达时才竞速外部 CDN
   * @returns {Promise<string|null>}
   */
  async _loadHandsScriptRacing() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;
    if (typeof window.Hands === 'function') {
      return this._winningCdnBase || LOCAL_MEDIAPIPE_BASE;
    }

    let candidates = [...MEDIAPIPE_CDN_BASES];

    // 优先直连同源服务器 vendor/mediapipe/hands.js
    try {
      const localRes = await fetch(`${LOCAL_MEDIAPIPE_BASE}hands.js`, { cache: 'default' });
      if (localRes.ok) {
        candidates = [LOCAL_MEDIAPIPE_BASE, ...MEDIAPIPE_CDN_BASES.filter((b) => b !== LOCAL_MEDIAPIPE_BASE)];
      }
    } catch (_) {
      // 本地探测异常则使用外部 CDN 候选列表
    }

    for (const base of candidates) {
      const ok = await new Promise((resolve) => {
        if (typeof window.Hands === 'function') {
          resolve(true);
          return;
        }
        const script = document.createElement('script');
        script.src = `${base}hands.js`;
        script.async = true;
        if (!base.startsWith('.')) {
          script.crossOrigin = 'anonymous';
        }
        script.onload = () => resolve(typeof window.Hands === 'function');
        script.onerror = () => {
          script.remove();
          resolve(false);
        };
        document.head.appendChild(script);
      });

      if (ok) {
        this._winningCdnBase = base;
        return base;
      }
    }

    return null;
  }

  /**
   * MediaPipe Hands 推理结果回调（缓存镜像后的单手/双手 21 点 3D 骨骼供主循环统一滤波与渲染）
   */
  _onMediaPipeResults(results) {
    this._mpResultSeq += 1;
    const multi = results?.multiHandLandmarks;
    if (!multi || multi.length === 0) {
      this._mpLatestLandmarks = null;
      this._mpSecondaryLandmarks = null;
      this._mpLatestHandCount = 0;
      return;
    }

    this._mpLatestHandCount = multi.length;
    this._mpLastResultTime = performance.now();

    // 取主控手（第 1 只手），并将水平 x 坐标做镜像映射 (1 - x) 以匹配自然照镜直觉
    const raw = multi[0];
    this._mpLatestLandmarks = raw.map((lm) => ({
      x: 1 - lm.x,
      y: lm.y,
      z: lm.z || 0
    }));

    // 若同时出现第 2 只手，缓存副手镜像骨骼供双骨骼 HUD 渲染与双手比心/拍手合十识别
    if (multi.length >= 2 && multi[1]) {
      this._mpSecondaryLandmarks = multi[1].map((lm) => ({
        x: 1 - lm.x,
        y: lm.y,
        z: lm.z || 0
      }));
      const w0x = 1 - multi[0][0].x;
      const w1x = 1 - multi[1][0].x;
      this._dualHandSpan = Math.abs(w0x - w1x);
    } else {
      this._mpSecondaryLandmarks = null;
      this._dualHandSpan = 0;
    }
  }

  // ============================================================================
  // 二、 6 大隔空魔法手势识别、滑动均值滤波与空间事件派发
  // ============================================================================

  /**
   * 基于镜像后的 21 个解剖关键点执行几何尺度归一化分析与 6 大手势状态机推进
   * @param {Array<{x:number,y:number,z:number}>} lm 21 个镜像归一化关键点
   * @param {number} now 当前高精度时间戳
   */
  _processLandmarks(lm, now, isFreshFrame = true) {
    if (!lm || lm.length < 21) return;

    // 若本渲染帧尚未收到新的 MediaPipe 推理帧，不重复推入滤波器队列、不产生锯齿位移差分
    if (!isFreshFrame) {
      return;
    }

    // 1. 计算旋转与距离无关的手掌基准尺度 palmScale
    const wrist = lm[0];
    const dWristMiddle = dist2D(wrist, lm[9]);
    const dPalmWidth = dist2D(lm[5], lm[17]);
    const rawScale = clamp(dWristMiddle * 0.62 + dPalmWidth * 0.48, 0.05, 0.65);

    // 2. 计算手掌几何中心并执行 5 帧滑动均值 + 指数平滑滤波
    const rawPalmX = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5;
    const rawPalmY = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;

    const f = this._filter;
    f.historyPalmX.push(rawPalmX);
    f.historyPalmY.push(rawPalmY);
    if (f.historyPalmX.length > 5) {
      f.historyPalmX.shift();
      f.historyPalmY.shift();
    }
    const avgX = f.historyPalmX.reduce((a, b) => a + b, 0) / f.historyPalmX.length;
    const avgY = f.historyPalmY.reduce((a, b) => a + b, 0) / f.historyPalmY.length;

    if (!f.hasPrevPalm) {
      f.palmX = avgX;
      f.palmY = avgY;
      f.prevPalmX = avgX;
      f.prevPalmY = avgY;
      f.ptrX = lm[8].x;
      f.ptrY = lm[8].y;
      f.palmScale = rawScale;
      f.prevPalmScale = rawScale;
      f.hasPrevPalm = true;
    } else {
      f.prevPalmX = f.palmX;
      f.prevPalmY = f.palmY;
      f.prevPalmScale = f.palmScale;
      // 1€ 自适应速度平滑滤波：静止/手持微颤时强阻尼锁稳（alpha=0.14），主动大幅挥手时极速跟手（alpha=0.46）
      const instantSpeed = Math.hypot(avgX - f.palmX, avgY - f.palmY);
      const adaptiveAlpha = clamp(0.13 + instantSpeed * 6.5, 0.13, 0.46);
      f.palmX = lerp(f.palmX, avgX, adaptiveAlpha);
      f.palmY = lerp(f.palmY, avgY, adaptiveAlpha);
      f.palmScale = lerp(f.palmScale, rawScale, 0.18);
    }

    const scale = f.palmScale;

    // 3. 逐根手指伸直/弯曲几何双重判定（针对手机前置仰拍/斜拍近景透视缩短专项调优）
    const dist3DComp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, ((a.z || 0) - (b.z || 0)) * 0.38);

    const isFingerExtended = (mcpIdx, pipIdx, dipIdx, tipIdx) => {
      const dTip = dist3DComp(wrist, lm[tipIdx]);
      const dPip = dist3DComp(wrist, lm[pipIdx]);
      const dMcp = dist3DComp(wrist, lm[mcpIdx]);
      const cos1 = jointCosine(lm[mcpIdx], lm[pipIdx], lm[tipIdx]);
      const cos2 = jointCosine(lm[pipIdx], lm[dipIdx], lm[tipIdx]);
      return dTip > dPip * 1.07 && dTip > dMcp * 1.22 && cos1 > 0.28 && cos2 > 0.22;
    };

    const isFingerCurled = (mcpIdx, pipIdx, tipIdx) => {
      const dTip = dist2D(wrist, lm[tipIdx]);
      const dPip = dist2D(wrist, lm[pipIdx]);
      const cos1 = jointCosine(lm[mcpIdx], lm[pipIdx], lm[tipIdx]);
      return dTip < dPip * 1.09 || cos1 < 0.28;
    };

    // 深度折回掌心判定（区分紧握拳头与双指前探捏合）
    const isFingerFoldedInPalm = (mcpIdx, pipIdx, tipIdx) => {
      const dTip = dist2D(wrist, lm[tipIdx]);
      const dPip = dist2D(wrist, lm[pipIdx]);
      const cos1 = jointCosine(lm[mcpIdx], lm[pipIdx], lm[tipIdx]);
      return dTip < dPip * 0.98 && cos1 < 0.12;
    };

    const indexExt = isFingerExtended(5, 6, 7, 8);
    const middleExt = isFingerExtended(9, 10, 11, 12);
    const ringExt = isFingerExtended(13, 14, 15, 16);
    const pinkyExt = isFingerExtended(17, 18, 19, 20);

    const indexCurl = isFingerCurled(5, 6, 8);
    const middleCurl = isFingerCurled(9, 10, 12);
    const ringCurl = isFingerCurled(13, 14, 16);
    const pinkyCurl = isFingerCurled(17, 18, 20);

    const isTightFist =
      isFingerFoldedInPalm(5, 6, 8) &&
      isFingerFoldedInPalm(9, 10, 12) &&
      isFingerFoldedInPalm(13, 14, 16) &&
      isFingerFoldedInPalm(17, 18, 20);

    // 大拇指伸展与竖直朝上专项判定（兼容手机自拍正面/侧面竖大拇指透视角度）
    const dThumbPinkyBase = dist2D(lm[4], lm[17]);
    const dThumbIndexBase = dist2D(lm[4], lm[5]);
    const dThumbMiddleMcp = dist2D(lm[4], lm[9]);
    const thumbCos = jointCosine(lm[1], lm[2], lm[4]);
    const thumbExt =
      (dThumbPinkyBase > scale * 0.92 || dThumbMiddleMcp > scale * 0.56) &&
      dThumbIndexBase > scale * 0.36 &&
      thumbCos > 0.24;
    const thumbPointingUp =
      dThumbIndexBase > scale * 0.28 &&
      dThumbMiddleMcp > scale * 0.38 &&
      lm[4].y < lm[3].y - scale * 0.04 &&
      lm[4].y < lm[2].y - scale * 0.12 &&
      lm[4].y < Math.min(lm[5].y, lm[9].y) + scale * 0.04 &&
      lm[4].y < Math.min(lm[8].y, lm[12].y, lm[16].y, lm[20].y) - scale * 0.05;

    this._activeFingerFlags = {
      thumb: thumbExt,
      index: indexExt,
      middle: middleExt,
      ring: ringExt,
      pinky: pinkyExt
    };

    // 拇指尖(4)与食指尖(8)前探捏合判定（排除四指全部折回掌心的握拳态）
    const pinchRatio = dist2D(lm[4], lm[8]) / Math.max(scale, 0.05);
    const indexReachOut = dist2D(wrist, lm[8]) >= dist2D(wrist, lm[6]) * 0.94;
    const pinchEnter = pinchRatio < 0.36 && indexReachOut && !isTightFist;
    const pinchHold = (this._isPinching ? pinchRatio < 0.46 : pinchEnter) && indexReachOut && !isTightFist;

    const fourFingersCurled = indexCurl && middleCurl && ringCurl && pinkyCurl;
    const openFingerCount =
      (thumbExt ? 1 : 0) +
      (indexExt ? 1 : 0) +
      (middleExt ? 1 : 0) +
      (ringExt ? 1 : 0) +
      (pinkyExt ? 1 : 0);
    const isFullOpenPalm = indexExt && middleExt && ringExt && (pinkyExt || thumbExt) && openFingerCount >= 4;

    // 4. 优先检测「握拳聚能 -> 0.85s 内五指怒放」星爆谐波（手势 3 · FIST_BURST）
    if (
      isFullOpenPalm &&
      this._lastValidFistTs > 0 &&
      now - this._lastValidFistTs <= 850 &&
      now >= this._cooldownUntil.FIST_BURST
    ) {
      this._lastValidFistTs = 0;
      this._fistCharging = false;
      this._cooldownUntil.FIST_BURST = now + 1250;
      this._burstFlashUntil = now + 720;
      this._triggerSupernovaBurst(f.palmX, f.palmY);
      return;
    }

    // 若仍在星爆视觉高光余韵窗口内，保持铭牌展示
    if (now < this._burstFlashUntil) {
      this._setCurrentGesture('FIST_BURST', 1);
      return;
    }

    // 4b. 检测双手必杀手势 · 双手同框比心 / 拍手合十（DUAL_CARNIVAL，保持 0.5s）
    if (this._mpLatestHandCount >= 2 && this._mpSecondaryLandmarks) {
      const lm2 = this._mpSecondaryLandmarks;
      const palm2X = (lm2[0].x + lm2[5].x + lm2[9].x + lm2[13].x + lm2[17].x) / 5;
      const palm2Y = (lm2[0].y + lm2[5].y + lm2[9].y + lm2[13].y + lm2[17].y) / 5;
      const dualPalmDist = Math.hypot(f.palmX - palm2X, f.palmY - palm2Y);
      const dualTipDist = dist2D(lm[8], lm2[8]);
      if (dualPalmDist < 0.48 || dualTipDist < 0.32) {
        this._cancelFistChargeIfNeeded();
        this._releasePinchIfNeeded();
        const midX = (f.palmX + palm2X) * 0.5;
        const midY = (f.palmY + palm2Y) * 0.5;
        const progress = this._advanceDwell('DUAL_CARNIVAL', now, 500, () => {
          this._executeDualCarnival(midX, midY);
        });
        this._setCurrentGesture('DUAL_CARNIVAL', progress);
        return;
      }
    }

    // 5. 检测手势 6 · OK 手势（拇食成环 + 中指/无名指舒展，保持 0.52s）
    const isOkPose = pinchRatio < 0.48 && middleExt && ringExt && (pinkyExt || !pinkyCurl);
    if (isOkPose) {
      this._cancelFistChargeIfNeeded();
      this._releasePinchIfNeeded();
      const progress = this._advanceDwell('OK_SNAPSHOT', now, 520, () => {
        this._executeOkSnapshot(f.palmX, f.palmY);
      });
      this._setCurrentGesture('OK_SNAPSHOT', progress);
      return;
    }

    // 5b. 检测手势 7 · 摇滚手势 ROCK_DISCO（食指 + 小指竖起，中指 + 无名指弯曲，保持 0.46s）
    const isRockPose = indexExt && pinkyExt && middleCurl && ringCurl && !pinchEnter;
    if (isRockPose) {
      this._cancelFistChargeIfNeeded();
      this._releasePinchIfNeeded();
      const progress = this._advanceDwell('ROCK_DISCO', now, 460, () => {
        this._executeRockDisco(f.palmX, f.palmY);
      });
      this._setCurrentGesture('ROCK_DISCO', progress);
      return;
    }

    // 5c. 检测手势 8 · 比 666 手势 SHAKA_GATHER（大拇指 + 小指同时张开，中间三指弯曲，保持 0.46s）
    const shakaSpan = dist2D(lm[4], lm[20]) / Math.max(scale, 0.05);
    const isShakaPose = thumbExt && pinkyExt && indexCurl && middleCurl && ringCurl && shakaSpan > 1.12;
    if (isShakaPose) {
      this._cancelFistChargeIfNeeded();
      this._releasePinchIfNeeded();
      const progress = this._advanceDwell('SHAKA_GATHER', now, 460, () => {
        this._executeShakaGather(f.palmX, f.palmY);
      });
      this._setCurrentGesture('SHAKA_GATHER', progress);
      return;
    }

    // 6. 检测手势 4 · 剪刀手比耶（食指+中指伸直，无名指+小指弯曲，保持 0.46s）
    const vSpreadRatio = dist2D(lm[8], lm[12]) / Math.max(scale, 0.05);
    const isVictoryPose = indexExt && middleExt && ringCurl && pinkyCurl && vSpreadRatio > 0.15 && !pinchEnter;
    if (isVictoryPose) {
      this._cancelFistChargeIfNeeded();
      this._releasePinchIfNeeded();
      const progress = this._advanceDwell('VICTORY_MORPH', now, 460, () => {
        this._executeVictoryMorph(f.palmX, f.palmY);
      });
      this._setCurrentGesture('VICTORY_MORPH', progress);
      return;
    }

    // 6b. 检测手势 9 · 三指手势 TRIPLE_DROP（食+中+无名指三指伸直，小指弯曲且非 OK，保持 0.50s）
    const isTriplePose = indexExt && middleExt && ringExt && pinkyCurl && pinchRatio >= 0.48;
    if (isTriplePose) {
      this._cancelFistChargeIfNeeded();
      this._releasePinchIfNeeded();
      const progress = this._advanceDwell('TRIPLE_DROP', now, 500, () => {
        this._executeTripleDrop(f.palmX, f.palmY);
      });
      this._setCurrentGesture('TRIPLE_DROP', progress);
      return;
    }

    // 6c. 检测手势 10 · 单指仙女棒 POINT_FUSE（仅食指单独伸直，其余三指收拢，保持 0.48s）
    const isPointPose = indexExt && middleCurl && ringCurl && pinkyCurl && !pinchEnter && !thumbPointingUp;
    if (isPointPose) {
      this._cancelFistChargeIfNeeded();
      this._releasePinchIfNeeded();
      const progress = this._advanceDwell('POINT_FUSE', now, 480, () => {
        this._executePointFuse(f.palmX, f.palmY);
      });
      this._setCurrentGesture('POINT_FUSE', progress);
      return;
    }

    // 7. 检测手势 5 · 竖起大拇指点赞（极速 0.32s 秒触！兼容正面/侧面斜握，飞入 12~22 只奶娃 + 满屏神评弹幕！）
    const fourFingersNonExtended = !indexExt && !middleExt && !ringExt && !pinkyExt;
    const isThumbUpPose = thumbPointingUp && (fourFingersCurled || fourFingersNonExtended);
    if (isThumbUpPose) {
      this._cancelFistChargeIfNeeded();
      this._releasePinchIfNeeded();
      const progress = this._advanceDwell('THUMB_SPAWN', now, 320, () => {
        this._executeThumbSpawn(f.palmX, f.palmY);
      });
      this._setCurrentGesture('THUMB_SPAWN', progress);
      return;
    }

    // 非离散蓄力手势：提供 165ms 手持防闪断宽容窗口，避免单帧抖动清空蓄力环
    if (this._dwell.gesture !== 'NONE' && now - (this._dwell.lastSeenTs || 0) <= 165) {
      return;
    }
    this._dwell.gesture = 'NONE';
    this._dwell.progress = 0;

    // 8. 检测手势 3 前半段 · 四指握拳聚能（FIST_CHARGE）
    if (fourFingersCurled && !thumbPointingUp && !pinchHold) {
      this._releasePinchIfNeeded();
      if (!this._fistCharging) {
        this._fistCharging = true;
        this._fistStartTs = now;
      }
      const heldMs = now - this._fistStartTs;
      if (heldMs >= 100) {
        this._lastValidFistTs = now;
      }
      if (heldMs >= 160 && heldMs <= 260) {
        this.audio?.playNaiwaClip?.('tremble', { priority: 2, volume: 0.84, cooldownMs: 1800 });
      }
      Bus.emit('gesture:burst', { charging: true, release: false });
      const chargeVis = clamp(heldMs / 480, 0.15, 1);
      this._setCurrentGesture('FIST_CHARGE', chargeVis);
      return;
    }

    // 若离开握拳态但未触发五指怒放，解除树体微缩蓄力状态
    this._cancelFistChargeIfNeeded();

    // 9. 检测手势 2 · 拇指食指捏合拖拽与微距推拉（PINCH_DRAG）
    if (pinchHold) {
      this._isPinching = true;
      this._pointerActive = true;
      const pinchX = (lm[4].x + lm[8].x) * 0.5;
      const pinchY = (lm[4].y + lm[8].y) * 0.5;
      f.ptrX = lerp(f.ptrX, pinchX, 0.45);
      f.ptrY = lerp(f.ptrY, pinchY, 0.45);

      Bus.emit('gesture:pointer', {
        nx: clamp(f.ptrX, 0, 1),
        ny: clamp(f.ptrY, 0, 1),
        active: true,
        pinching: true
      });

      // 根据手掌表观尺度平滑变化派发微距推拉镜头事件（带手持防前后晃动死区，杜绝镜头抽搐）
      const scaleDelta = f.palmScale - f.prevPalmScale;
      const zoomDeadzone = isMobileDevice() ? 0.0075 : 0.0036;
      if (Math.abs(scaleDelta) > zoomDeadzone) {
        const netScale = Math.sign(scaleDelta) * (Math.abs(scaleDelta) - zoomDeadzone);
        Bus.emit('gesture:zoom', {
          delta: clamp(netScale * 9.5, -0.24, 0.24)
        });
      }

      this._setCurrentGesture('PINCH_DRAG', 0);
      return;
    }

    this._isPinching = false;

    // 10. 仅当明确张开手掌（>=4 指伸展）时才驱动五指拨树旋转；过渡半弯杂态锁死视角绝不乱抖！
    if (isFullOpenPalm) {
      this._emitPalmMoveAndPointer(lm, f);
      this._setCurrentGesture('PALM_MOVE', 0);
    } else {
      if (this._pointerActive) {
        this._pointerActive = false;
        Bus.emit('gesture:pointer', { nx: f.ptrX, ny: f.ptrY, active: false, pinching: false });
      }
      this._setCurrentGesture('NONE', 0);
    }
  }

  /**
   * 发射手掌平滑轨道旋转与指尖星尘风场事件（内置手持手机抗微颤死区 Deadzone）
   */
  _emitPalmMoveAndPointer(lm, f) {
    const rawDx = f.palmX - f.prevPalmX;
    const rawDy = f.palmY - f.prevPalmY;
    const deadzone = isMobileDevice() ? 0.0068 : 0.0026;

    const effDx = Math.abs(rawDx) > deadzone ? Math.sign(rawDx) * (Math.abs(rawDx) - deadzone) : 0;
    const effDy = Math.abs(rawDy) > deadzone ? Math.sign(rawDy) * (Math.abs(rawDy) - deadzone) : 0;

    if (effDx !== 0 || effDy !== 0) {
      Bus.emit('gesture:orbit', {
        dx: clamp(effDx * 3.6, -0.18, 0.18),
        dy: clamp(effDy * 2.3, -0.13, 0.13)
      });
    }

    // 指尖风场准星取食指尖与中指尖平滑中点
    const tipX = (lm[8].x + lm[12].x) * 0.5;
    const tipY = (lm[8].y + lm[12].y) * 0.5;
    f.ptrX = lerp(f.ptrX, tipX, 0.34);
    f.ptrY = lerp(f.ptrY, tipY, 0.34);
    this._pointerActive = true;

    Bus.emit('gesture:pointer', {
      nx: clamp(f.ptrX, 0, 1),
      ny: clamp(f.ptrY, 0, 1),
      active: true,
      pinching: false
    });
  }

  /**
   * 安全取消握拳聚能状态
   */
  _cancelFistChargeIfNeeded() {
    if (this._fistCharging) {
      this._fistCharging = false;
      Bus.emit('gesture:burst', { charging: false, release: false });
    }
  }

  /**
   * 安全退出捏合吸附态
   */
  _releasePinchIfNeeded() {
    if (this._isPinching) {
      this._isPinching = false;
      Bus.emit('gesture:pointer', {
        nx: clamp(this._filter.ptrX, 0, 1),
        ny: clamp(this._filter.ptrY, 0, 1),
        active: false,
        pinching: false
      });
      this._pointerActive = false;
    }
  }

  /**
   * 推进离散手势圆形蓄力确认环（带冷却防抖保护）
   * @param {string} gestureCode 手势代号
   * @param {number} now 当前时间戳
   * @param {number} requiredMs 要求保持时长
   * @param {Function} onConfirm 蓄力满格执行回调
   * @returns {number} 当前蓄力进度 0..1
   */
  _advanceDwell(gestureCode, now, requiredMs, onConfirm) {
    this._dwell.lastSeenTs = now;
    if (now < (this._cooldownUntil[gestureCode] || 0)) {
      this._dwell.gesture = gestureCode;
      this._dwell.progress = 0;
      return 0;
    }

    if (this._dwell.gesture !== gestureCode) {
      this._dwell.gesture = gestureCode;
      this._dwell.startTs = now;
      this._dwell.progress = 0.06;
      return 0.06;
    }

    const elapsed = now - this._dwell.startTs;
    const progress = clamp(elapsed / requiredMs, 0, 1);
    this._dwell.progress = progress;

    if (progress >= 1) {
      this._dwell.progress = 0;
      this._dwell.startTs = now;
      onConfirm();
      return 1;
    }

    return progress;
  }

  // ============================================================================
  // 三、 离散手势触发动作执行器（真实摄像头与虚拟全息手 100% 共享同一套逻辑）
  // ============================================================================

  /**
   * 触发手势 3：星爆谐波绽放（FIST_BURST）
   */
  _triggerSupernovaBurst(nx = 0.5, ny = 0.5) {
    this._spawnHudPulse(nx, ny, HUD_COLORS.red, 86);
    this._spawnHudPulse(nx, ny, HUD_COLORS.gold, 56);

    Bus.emit('gesture:burst', { charging: false, release: true });
    Bus.emit('stage:wave', { intensity: 1.35 });
    this.audio?.playWaveChord?.();
    this.audio?.playNaiwaClip?.('charge_call', { priority: 3, volume: 0.96, cooldownMs: 500 });
    Bus.emit('toast:show', {
      zh: '隔空手势：星爆谐波绽放',
      en: 'GESTURE · SUPERNOVA WAVE',
      accent: true
    });
    this._setCurrentGesture('FIST_BURST', 1);
  }

  /**
   * 触发手势 4：循环切换五维空间形态（VICTORY_MORPH，冷却 1.8s）
   */
  _executeVictoryMorph(nx = 0.5, ny = 0.45) {
    this._cooldownUntil.VICTORY_MORPH = performance.now() + 1800;
    const curIdx = SPATIAL_MODES.findIndex((m) => m.id === AppState.mode);
    const nextModeObj = SPATIAL_MODES[(curIdx + 1) % SPATIAL_MODES.length];

    setState('mode', nextModeObj.id);
    this.audio?.playModeMorph?.(nextModeObj.id);
    this.audio?.playGestureConfirm?.('VICTORY_MORPH');
    this._spawnHudPulse(nx, ny, HUD_COLORS.gold, 70);

    Bus.emit('toast:show', {
      zh: `隔空变阵：${nextModeObj.zh}`,
      en: `GESTURE MORPH · ${nextModeObj.en.toUpperCase()}`,
      accent: false
    });
  }

  /**
   * 触发重磅升级手势 5：竖大拇指点赞暴击（四路高空飞入 12~22 只奶娃大军 + 连击 Combo + 满屏流光神评弹幕 & 头顶气泡！）
   */
  _executeThumbSpawn(nx = 0.48, ny = 0.46) {
    const now = performance.now();
    this._cooldownUntil.THUMB_SPAWN = now + 1100;

    if (now - this._lastThumbTriggerTs < 9000) {
      this._thumbComboCount = Math.min(5, this._thumbComboCount + 1);
    } else {
      this._thumbComboCount = 1;
    }
    this._lastThumbTriggerTs = now;

    const combo = this._thumbComboCount;
    const spawnCount = clamp(12 + (combo - 1) * 4, 12, 22);

    Bus.emit('mochi:dispense', {
      count: spawnCount,
      speciesId: null,
      multiStream: true,
      withComments: true,
      combo
    });

    if (AppState.hearthActive) {
      Bus.emit('stage:toast');
    } else {
      const prevMood = AppState.mood;
      setState('mood', 'happy');
      if (this._moodRestoreTimer) clearTimeout(this._moodRestoreTimer);
      if (prevMood !== 'happy') {
        this._moodRestoreTimer = setTimeout(() => {
          if (AppState.mood === 'happy') {
            setState('mood', prevMood);
          }
        }, 3200);
      }
    }

    this.audio?.playGestureConfirm?.('THUMB_SPAWN');
    this.audio?.playToastChime?.();
    this._spawnHudPulse(nx, ny, HUD_COLORS.gold, 82);
    this._spawnHudPulse(nx, ny, HUD_COLORS.red, 54);

    const comboLabel = combo > 1 ? ` · 连击 COMBO ×${combo}` : '';
    Bus.emit('toast:show', {
      zh: `大拇指点赞暴击：+${spawnCount} 只奶娃破空飞入 & 神评刷屏${comboLabel}`,
      en: `THUMBS UP · +${spawnCount} FLY-IN & LIVE COMMENTS (x${combo})`,
      accent: true
    });
  }

  /**
   * 触发新增手势 7：摇滚手势（极光幻彩全树蹦迪派对 ROCK_DISCO）
   */
  _executeRockDisco(nx = 0.5, ny = 0.48) {
    this._cooldownUntil.ROCK_DISCO = performance.now() + 1600;
    Bus.emit('stage:disco');
    this.audio?.playWaveChord?.();
    this.audio?.playGestureConfirm?.('ROCK_DISCO');
    this._spawnHudPulse(nx, ny, HUD_COLORS.red, 78);
    this._spawnHudPulse(nx, ny, HUD_COLORS.gold, 52);

    Bus.emit('toast:show', {
      zh: '摇滚手势：极光幻彩切换 · 全树奶娃蹦迪狂欢！',
      en: 'ROCK ON · AURORA DISCO PARTY',
      accent: true
    });
  }

  /**
   * 触发新增手势 8：比 666 手势（篝火围炉聚会干杯与喝彩弹幕 SHAKA_GATHER）
   */
  _executeShakaGather(nx = 0.5, ny = 0.5) {
    this._cooldownUntil.SHAKA_GATHER = performance.now() + 1800;
    if (!AppState.hearthActive) {
      setState('hearthActive', true);
    }
    setTimeout(() => {
      Bus.emit('stage:toast');
    }, 80);
    Bus.emit('comments:burst', { theme: 'shaka', count: 5 });
    this.audio?.playToastChime?.();
    this.audio?.playGestureConfirm?.('SHAKA_GATHER');
    this._spawnHudPulse(nx, ny, HUD_COLORS.gold, 76);

    Bus.emit('toast:show', {
      zh: '666 手势触发：篝火围炉夜话 · 十二代表齐举杯！',
      en: 'SHAKA 666 · HEARTH GATHERING & TOAST',
      accent: false
    });
  }

  /**
   * 触发新增手势 9：单指仙女棒（点化双员贴贴合体进化 + 切换梦幻粒子天气 POINT_FUSE）
   */
  _executePointFuse(nx = 0.5, ny = 0.42) {
    this._cooldownUntil.POINT_FUSE = performance.now() + 1800;
    const nextWeather = ((AppState.weather || 0) + 1) % WEATHERS.length;
    setState('weather', nextWeather);
    Bus.emit('mochi:fuse');
    Bus.emit('comments:burst', { theme: 'fuse', count: 4 });
    this.audio?.playGestureConfirm?.('POINT_FUSE');
    this._spawnHudPulse(nx, ny, HUD_COLORS.steel, 74);

    const wObj = WEATHERS[nextWeather] || WEATHERS[0];
    Bus.emit('toast:show', {
      zh: `仙女棒点化：双员贴贴合体进化 · 天气切至「${wObj.zh}」`,
      en: `MAGIC WAND · FUSION & ${wObj.en.toUpperCase()}`,
      accent: false
    });
  }

  /**
   * 触发新增手势 10a：三指手势（满树失重散落打滚 / 万星归宗飞回归位 TRIPLE_DROP）
   */
  _executeTripleDrop(nx = 0.5, ny = 0.48) {
    this._cooldownUntil.TRIPLE_DROP = performance.now() + 1800;
    const nextCollapsed = !AppState.collapsed;
    Bus.emit('stage:collapse', { collapsed: nextCollapsed });
    this.audio?.playWaveChord?.();
    this._spawnHudPulse(nx, ny, HUD_COLORS.steel, 72);

    Bus.emit('toast:show', {
      zh: nextCollapsed ? '三指手势：满树奶娃重力散落满地打滚！' : '三指归宗：全体奶娃 Q 弹飞回圣诞树！',
      en: nextCollapsed ? 'TRIPLE SIGN · GRAVITY DROP' : 'TRIPLE SIGN · REGROUP TO TREE',
      accent: false
    });
  }

  /**
   * 触发新增双手必杀手势 10b：双手同框比心 / 拍手合十（17全族大团圆 × 水晶穹顶盛典 DUAL_CARNIVAL）
   */
  _executeDualCarnival(nx = 0.5, ny = 0.5) {
    this._cooldownUntil.DUAL_CARNIVAL = performance.now() + 2800;
    setState('activeSpeciesFilter', 'all');
    Bus.emit('mochi:speciesFilter', { speciesId: 'all' });
    setState('crystalDome', true);
    Bus.emit('mochi:dispense', {
      count: 10,
      speciesId: null,
      multiStream: true,
      withComments: false,
      combo: 2
    });
    Bus.emit('comments:burst', { theme: 'carnival', count: 7, combo: 2 });
    Bus.emit('stage:wave', { intensity: 1.35 });
    this.audio?.playWaveChord?.();
    this.audio?.playToastChime?.();
    this.audio?.playNaiwaClip?.('laugh_crowd', { priority: 3, volume: 0.96, cooldownMs: 600 });
    this._spawnHudPulse(nx, ny, HUD_COLORS.red, 92);
    this._spawnHudPulse(nx, ny, HUD_COLORS.gold, 66);

    Bus.emit('toast:show', {
      zh: '双手同框终极魔法：十七全族大团圆 × 水晶穹顶盛典！',
      en: 'DUAL HANDS · CRYSTAL DOME GRAND CARNIVAL',
      accent: true
    });
  }

  /**
   * 触发手势 6：召唤立体心阵或拍下拍立得纪念海报（OK_SNAPSHOT，冷却 2.5s）
   */
  _executeOkSnapshot(nx = 0.5, ny = 0.48) {
    this._cooldownUntil.OK_SNAPSHOT = performance.now() + 2500;

    if (AppState.mode !== 'heart') {
      setState('mode', 'heart');
      this.audio?.playModeMorph?.('heart');
      this.audio?.playGestureConfirm?.('OK_SNAPSHOT');
      Bus.emit('stage:wave', { intensity: 1.05 });
      this._spawnHudPulse(nx, ny, HUD_COLORS.red, 74);

      Bus.emit('toast:show', {
        zh: '隔空手势：召唤立体爱心矩阵',
        en: 'GESTURE · HEART MATRIX MORPH',
        accent: true
      });
    } else {
      this.audio?.playShutter?.();
      this.audio?.playGestureConfirm?.('OK_SNAPSHOT');
      this._spawnHudPulse(nx, ny, HUD_COLORS.red, 82);
      Bus.emit('capture:request');

      Bus.emit('toast:show', {
        zh: '隔空快门：已定格拍立得纪念海报',
        en: 'GESTURE · POLAROID SNAPSHOT',
        accent: true
      });
    }
  }

  // ============================================================================
  // 四、 兜底引擎：纯原生 60fps Canvas 帧差光流 + 暖肤色质心聚散追踪
  // ============================================================================

  /**
   * 在离线或 WASM 受限时执行纯原生帧差运动向量与暖肤色质心聚散追踪
   * @param {HTMLVideoElement} video
   * @param {number} now
   */
  _stepOpticalFlow(video, now) {
    if (!this._flowCtx || !video || video.readyState < 2) return;

    const w = this._flowWidth;
    const h = this._flowHeight;
    const ctx = this._flowCtx;

    // 水平镜像采样视频帧
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();

    let imgData;
    try {
      imgData = ctx.getImageData(0, 0, w, h);
    } catch (_) {
      return;
    }

    const data = imgData.data;
    const total = w * h;
    const currLuma = new Float32Array(total);

    for (let i = 0, p = 0; i < total; i++, p += 4) {
      currLuma[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    }

    if (!this._prevLuma) {
      this._prevLuma = currLuma;
      return;
    }

    const prevLuma = this._prevLuma;
    let sumWeight = 0;
    let sumX = 0;
    let sumY = 0;
    let sumMotion = 0;
    let sumVx = 0;
    let sumVy = 0;
    const vectors = [];

    // 融合时域帧差能量与 YCbCr 暖肤色似然掩码，同时估算网格局部梯度光流 (vx, vy)
    for (let y = 2; y < h - 2; y += 2) {
      for (let x = 2; x < w - 2; x += 2) {
        const idx = y * w + x;
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];

        const diff = Math.abs(currLuma[idx] - prevLuma[idx]);
        // 提高帧差阈值并移除静态肤色人脸干扰，杜绝手持手机对着脸时画面乱抖！
        const motionScore = diff > 26 ? diff : 0;

        // 边缘区域降权抑制手持机身微晃背景杂波，仅追踪显著挥手运动
        const edgeFade =
          x > 6 && x < w - 6 && y > 5 && y < h - 5 ? 1.0 : 0.25;
        const weight = motionScore * 1.45 * edgeFade;

        if (weight > 6.5) {
          sumWeight += weight;
          sumX += (x / w) * weight;
          sumY += (y / h) * weight;
        }

        if (motionScore > 13) {
          sumMotion += motionScore;
          const ix = (currLuma[idx + 1] - currLuma[idx - 1]) * 0.5;
          const iy = (currLuma[idx + w] - currLuma[idx - w]) * 0.5;
          const it = currLuma[idx] - prevLuma[idx];
          const denom = ix * ix + iy * iy + 140;
          const lvx = clamp((-it * ix) / denom, -2.5, 2.5);
          const lvy = clamp((-it * iy) / denom, -2.5, 2.5);
          sumVx += lvx;
          sumVy += lvy;

          if (x % 6 === 0 && y % 6 === 0) {
            vectors.push({
              nx: x / w,
              ny: y / h,
              vx: lvx,
              vy: lvy,
              mag: clamp(motionScore / 48, 0.2, 1)
            });
          }
        }
      }
    }

    this._prevLuma = currLuma;
    const fs = this._flowState;
    fs.vectors = vectors;
    fs.motionEnergy = lerp(fs.motionEnergy, sumMotion / (total * 0.25), 0.35);

    if (sumWeight < 1850) {
      // 画面无大幅主动挥手运动（彻底滤除手持抖动、呼吸点头与静止人脸，绝不误框人脸乱转）
      fs.hasTarget = false;
      this._releaseActiveSpatialForces();
      this._setCurrentGesture('NONE', 0);
      return;
    }

    const rawCx = sumX / sumWeight;
    const rawCy = sumY / sumWeight;

    // 计算二阶空间离散度（表观面积半径 spread），用于识别聚拢握拳与双手/五指猛然怒放星爆
    let varAcc = 0;
    for (let y = 4; y < h - 4; y += 4) {
      for (let x = 4; x < w - 4; x += 4) {
        const idx = y * w + x;
        const diff = Math.abs(currLuma[idx] - prevLuma[idx]);
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const skin = r > 70 && r > g && r - Math.min(g, b) > 15 ? 7 : 0;
        const wgt = diff > 11 ? diff + skin : skin;
        if (wgt > 6) {
          const dx = x / w - rawCx;
          const dy = y / h - rawCy;
          varAcc += (dx * dx + dy * dy) * wgt;
        }
      }
    }
    const rawSpread = clamp(Math.sqrt(varAcc / Math.max(sumWeight * 0.25, 1)), 0.06, 0.48);

    if (!fs.hasTarget) {
      fs.cx = rawCx;
      fs.cy = rawCy;
      fs.prevCx = rawCx;
      fs.prevCy = rawCy;
      fs.spread = rawSpread;
      fs.prevSpread = rawSpread;
      fs.hasTarget = true;
    } else {
      fs.prevCx = fs.cx;
      fs.prevCy = fs.cy;
      fs.prevSpread = fs.spread;
      fs.cx = lerp(fs.cx, rawCx, 0.32);
      fs.cy = lerp(fs.cy, rawCy, 0.32);
      fs.spread = lerp(fs.spread, rawSpread, 0.28);
    }

    fs.vx = lerp(fs.vx, clamp(sumVx * 0.015, -1, 1), 0.35);
    fs.vy = lerp(fs.vy, clamp(sumVy * 0.015, -1, 1), 0.35);

    // 检测光流模式下的聚能与突然大面积张开（双手或五指猛然张开 -> 触发 FIST_BURST 星爆谐波！）
    if (fs.spread < 0.165) {
      if (!fs.wasCompact) {
        fs.wasCompact = true;
        fs.compactSince = now;
      }
    }

    const rapidExpansion = fs.spread - fs.prevSpread > 0.038 || (fs.wasCompact && fs.spread > 0.235);
    if (
      rapidExpansion &&
      fs.motionEnergy > 1.35 &&
      now >= this._cooldownUntil.FIST_BURST
    ) {
      fs.wasCompact = false;
      this._cooldownUntil.FIST_BURST = now + 1500;
      this._burstFlashUntil = now + 720;
      this._triggerSupernovaBurst(fs.cx, fs.cy);
      return;
    }

    if (fs.spread > 0.21 && now - fs.compactSince > 680) {
      fs.wasCompact = false;
    }

    // 发射平滑轨道旋转与指尖风场事件（高抗抖死区，仅大幅主动横挥才轻柔拨树）
    const dx = fs.cx - fs.prevCx;
    const dy = fs.cy - fs.prevCy;
    if (Math.abs(dx) > 0.036 || Math.abs(dy) > 0.036) {
      Bus.emit('gesture:orbit', {
        dx: clamp(dx * 2.2, -0.14, 0.14),
        dy: clamp(dy * 1.4, -0.10, 0.10)
      });
    }

    this._pointerActive = true;
    Bus.emit('gesture:pointer', {
      nx: clamp(fs.cx, 0, 1),
      ny: clamp(fs.cy, 0, 1),
      active: true,
      pinching: false
    });

    if (now < this._burstFlashUntil) {
      this._setCurrentGesture('FIST_BURST', 1);
    } else {
      this._setCurrentGesture('PALM_MOVE', 0);
    }
  }

  // ============================================================================
  // 五、 无摄像头全息演示器：程序化 21 点虚拟机械几何手（simulateGesture）
  // ============================================================================

  /**
   * 触发 1.5 秒程序化 21 点虚拟机械几何手过渡动画，并 100% 真实派发空间事件与音效
   * @param {'PALM_WAVE'|'PINCH_SQUISH'|'FIST_BURST'|'VICTORY_MORPH'|'THUMB_SPAWN'|'OK_SNAPSHOT'} type
   */
  simulateGesture(type) {
    const normalized = this._normalizeSimType(type);
    this.audio?.unlock?.();

    // 若之前正在模拟其他手势，先优雅收尾指针与蓄力锁
    this._releaseActiveSpatialForces();

    const prevEngineMode = AppState.handEngineMode;
    if (!this._cameraActive) {
      setState('handEngineMode', 'simulated');
    }

    this._sim = {
      type: normalized,
      startTs: performance.now(),
      duration: 1500,
      firedAction: false,
      prevEngineMode,
      prevSimX: 0.5,
      prevSimY: 0.5,
      prevZoomPhase: 0,
      landmarks: VIRTUAL_POSES.OPEN.map(([x, y]) => ({ x, y, z: 0 })),
      pinching: false,
      chargeProgress: 0
    };

    if (normalized === 'PALM_WAVE') {
      this.audio?.playGestureConfirm?.('PALM_MOVE');
      Bus.emit('toast:show', {
        zh: '全息手势演示：五指隔空拨树与星尘风场',
        en: 'HOLOGRAM · PALM ORBIT & WIND',
        accent: false
      });
    } else if (normalized === 'PINCH_SQUISH') {
      this.audio?.playGestureConfirm?.('PINCH_DRAG');
      Bus.emit('toast:show', {
        zh: '全息手势演示：双指隔空揉捏奶娃与推拉',
        en: 'HOLOGRAM · PINCH SQUISH & ZOOM',
        accent: false
      });
    }
  }

  /**
   * 归一化模拟手势名称别名
   */
  _normalizeSimType(type) {
    const map = {
      PALM_WAVE: 'PALM_WAVE',
      PALM_MOVE: 'PALM_WAVE',
      PINCH_SQUISH: 'PINCH_SQUISH',
      PINCH_DRAG: 'PINCH_SQUISH',
      FIST_BURST: 'FIST_BURST',
      VICTORY_MORPH: 'VICTORY_MORPH',
      THUMB_SPAWN: 'THUMB_SPAWN',
      OK_SNAPSHOT: 'OK_SNAPSHOT',
      ROCK_DISCO: 'ROCK_DISCO',
      SHAKA_GATHER: 'SHAKA_GATHER',
      POINT_FUSE: 'POINT_FUSE',
      TRIPLE_DROP: 'TRIPLE_DROP',
      DUAL_CARNIVAL: 'DUAL_CARNIVAL'
    };
    return map[String(type || '').toUpperCase()] || 'PALM_WAVE';
  }

  /**
   * 在两套 21 点骨骼姿态间执行平滑插值，并叠加平移、缩放与手腕倾角变换
   */
  _interpolateVirtualPose(poseA, poseB, t, { offsetX = 0, offsetY = 0, scale = 1, tilt = 0 } = {}) {
    const k = easeInOutCubic(clamp(t, 0, 1));
    const pivotX = 0.50;
    const pivotY = 0.62;
    const cosA = Math.cos(tilt);
    const sinA = Math.sin(tilt);

    const out = new Array(21);
    for (let i = 0; i < 21; i++) {
      let x = lerp(poseA[i][0], poseB[i][0], k) - pivotX;
      let y = lerp(poseA[i][1], poseB[i][1], k) - pivotY;
      x *= scale;
      y *= scale;
      const rx = x * cosA - y * sinA;
      const ry = x * sinA + y * cosA;
      out[i] = {
        x: clamp(pivotX + rx + offsetX, 0.04, 0.96),
        y: clamp(pivotY + ry + offsetY, 0.04, 0.96),
        z: 0
      };
    }
    return out;
  }

  /**
   * 推进 1.5 秒虚拟机械几何手动画帧并实时派发对应的空间 Bus 事件
   * @param {number} now
   */
  _stepSimulation(now) {
    const sim = this._sim;
    if (!sim) return;

    const elapsed = now - sim.startTs;
    const t = clamp(elapsed / sim.duration, 0, 1);

    if (sim.type === 'PALM_WAVE') {
      // 五指舒展沿 8 字弧线优雅挥动，实时拨转圣诞树并拂动奶娃
      const wavePhase = t * Math.PI * 2;
      const ox = Math.sin(wavePhase) * 0.21;
      const oy = Math.sin(wavePhase * 2) * 0.055;
      const tilt = Math.sin(wavePhase) * 0.22;

      sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.OPEN, 1, {
        offsetX: ox,
        offsetY: oy,
        scale: 0.96 + Math.sin(t * Math.PI) * 0.06,
        tilt
      });
      this._activeFingerFlags = { thumb: true, index: true, middle: true, ring: true, pinky: true };
      sim.pinching = false;

      const curX = 0.5 + ox;
      const curY = 0.46 + oy;
      const dx = curX - sim.prevSimX;
      const dy = curY - sim.prevSimY;
      sim.prevSimX = curX;
      sim.prevSimY = curY;

      if (elapsed > 25) {
        Bus.emit('gesture:orbit', {
          dx: clamp(dx * 3.8, -0.18, 0.18),
          dy: clamp(dy * 2.4, -0.12, 0.12)
        });
      }
      this._pointerActive = true;
      Bus.emit('gesture:pointer', {
        nx: clamp(sim.landmarks[8].x, 0, 1),
        ny: clamp(sim.landmarks[8].y, 0, 1),
        active: true,
        pinching: false
      });
      this._setCurrentGesture('PALM_MOVE', 0);
    } else if (sim.type === 'PINCH_SQUISH') {
      // 张手 -> 捏合揪住中心奶娃 Q 弹揉捏 + 微距推拉 -> 松手释放
      let pose;
      let isPinch = false;
      if (t < 0.22) {
        pose = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.PINCH, t / 0.22);
      } else if (t < 0.82) {
        isPinch = true;
        const sub = (t - 0.22) / 0.60;
        const ox = Math.sin(sub * Math.PI * 2.5) * 0.10;
        const oy = Math.cos(sub * Math.PI * 2.0) * 0.07;
        const zoomScale = 1 + Math.sin(sub * Math.PI * 2) * 0.12;
        pose = this._interpolateVirtualPose(VIRTUAL_POSES.PINCH, VIRTUAL_POSES.PINCH, 1, {
          offsetX: ox,
          offsetY: oy,
          scale: zoomScale,
          tilt: ox * 0.6
        });

        const zoomDelta = (zoomScale - (1 + sim.prevZoomPhase)) * 1.1;
        sim.prevZoomPhase = zoomScale - 1;
        if (Math.abs(zoomDelta) > 0.002) {
          Bus.emit('gesture:zoom', { delta: clamp(zoomDelta, -0.22, 0.22) });
        }
      } else {
        pose = this._interpolateVirtualPose(VIRTUAL_POSES.PINCH, VIRTUAL_POSES.OPEN, (t - 0.82) / 0.18);
      }

      sim.landmarks = pose;
      sim.pinching = isPinch;
      this._activeFingerFlags = { thumb: true, index: true, middle: false, ring: false, pinky: false };

      const pinchX = (pose[4].x + pose[8].x) * 0.5;
      const pinchY = (pose[4].y + pose[8].y) * 0.5;
      this._pointerActive = true;
      this._isPinching = isPinch;
      Bus.emit('gesture:pointer', {
        nx: clamp(pinchX, 0, 1),
        ny: clamp(pinchY, 0, 1),
        active: true,
        pinching: isPinch
      });
      this._setCurrentGesture('PINCH_DRAG', 0);
    } else if (sim.type === 'FIST_BURST') {
      // 0~0.48: 紧握聚能颤动 -> 0.48: 五指轰然怒放触发星爆谐波
      if (t < 0.48) {
        const sub = t / 0.48;
        const jitterX = this.reducedMotion ? 0 : Math.sin(elapsed * 0.09) * 0.012 * sub;
        const jitterY = this.reducedMotion ? 0 : Math.cos(elapsed * 0.11) * 0.012 * sub;
        sim.landmarks = this._interpolateVirtualPose(
          VIRTUAL_POSES.OPEN,
          VIRTUAL_POSES.FIST,
          clamp(sub * 1.6, 0, 1),
          { offsetX: jitterX, offsetY: jitterY, scale: 1 - sub * 0.08 }
        );
        this._activeFingerFlags = { thumb: false, index: false, middle: false, ring: false, pinky: false };
        sim.chargeProgress = sub;
        this._fistCharging = true;
        Bus.emit('gesture:burst', { charging: true, release: false });
        this._setCurrentGesture('FIST_CHARGE', sub);
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._fistCharging = false;
          this._cooldownUntil.FIST_BURST = 0;
          this._triggerSupernovaBurst(0.5, 0.54);
        }
        const sub = (t - 0.48) / 0.52;
        const burstScale = sub < 0.3 ? lerp(0.92, 1.12, sub / 0.3) : lerp(1.12, 1.0, (sub - 0.3) / 0.7);
        sim.landmarks = this._interpolateVirtualPose(
          VIRTUAL_POSES.FIST,
          VIRTUAL_POSES.BURST,
          clamp(sub * 3.2, 0, 1),
          { scale: burstScale }
        );
        this._activeFingerFlags = { thumb: true, index: true, middle: true, ring: true, pinky: true };
        sim.chargeProgress = 0;
        this._setCurrentGesture('FIST_BURST', 1);
      }
    } else if (sim.type === 'VICTORY_MORPH') {
      // 结成剪刀手比耶 -> 蓄力环满格 -> 真实切换下一个五维空间形态
      if (t < 0.22) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.VICTORY, t / 0.22);
        sim.chargeProgress = 0;
      } else if (t < 0.56) {
        const sub = (t - 0.22) / 0.34;
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.VICTORY, VIRTUAL_POSES.VICTORY, 1);
        sim.chargeProgress = sub;
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._cooldownUntil.VICTORY_MORPH = 0;
          this._executeVictoryMorph(0.49, 0.48);
        }
        const sub = (t - 0.56) / 0.44;
        const nod = Math.sin(sub * Math.PI * 2) * 0.08 * (1 - sub);
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.VICTORY, VIRTUAL_POSES.VICTORY, 1, {
          tilt: nod,
          scale: 1 + Math.sin(sub * Math.PI) * 0.05
        });
        sim.chargeProgress = 0;
      }
      this._activeFingerFlags = { thumb: false, index: true, middle: true, ring: false, pinky: false };
      this._setCurrentGesture('VICTORY_MORPH', sim.chargeProgress);
    } else if (sim.type === 'THUMB_SPAWN') {
      // 竖起大拇指 -> 蓄力环满格 -> 真实喷涌 3 只奶家新伙伴并欢呼
      if (t < 0.22) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.THUMB_UP, t / 0.22);
        sim.chargeProgress = 0;
      } else if (t < 0.54) {
        const sub = (t - 0.22) / 0.32;
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.THUMB_UP, VIRTUAL_POSES.THUMB_UP, 1);
        sim.chargeProgress = sub;
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._cooldownUntil.THUMB_SPAWN = 0;
          this._executeThumbSpawn(0.48, 0.46);
        }
        const sub = (t - 0.54) / 0.46;
        const bounceY = -Math.sin(sub * Math.PI) * 0.06;
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.THUMB_UP, VIRTUAL_POSES.THUMB_UP, 1, {
          offsetY: bounceY,
          scale: 1 + Math.sin(sub * Math.PI) * 0.06
        });
        sim.chargeProgress = 0;
      }
      this._activeFingerFlags = { thumb: true, index: false, middle: false, ring: false, pinky: false };
      this._setCurrentGesture('THUMB_SPAWN', sim.chargeProgress);
    } else if (sim.type === 'OK_SNAPSHOT') {
      // 结成 OK 手势 -> 蓄力环满格 -> 切入立体心阵或触发拍立得快门
      if (t < 0.24) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.OK, t / 0.24);
        sim.chargeProgress = 0;
      } else if (t < 0.60) {
        const sub = (t - 0.24) / 0.36;
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OK, VIRTUAL_POSES.OK, 1);
        sim.chargeProgress = sub;
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._cooldownUntil.OK_SNAPSHOT = 0;
          this._executeOkSnapshot(0.50, 0.48);
        }
        const sub = (t - 0.60) / 0.40;
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OK, VIRTUAL_POSES.OK, 1, {
          scale: 1 + Math.sin(sub * Math.PI) * 0.05
        });
        sim.chargeProgress = 0;
      }
      sim.pinching = t >= 0.20;
      this._activeFingerFlags = { thumb: false, index: false, middle: true, ring: true, pinky: true };
      this._setCurrentGesture('OK_SNAPSHOT', sim.chargeProgress);
    } else if (sim.type === 'ROCK_DISCO') {
      if (t < 0.22) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.ROCK, t / 0.22);
        sim.chargeProgress = 0;
      } else if (t < 0.52) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.ROCK, VIRTUAL_POSES.ROCK, 1);
        sim.chargeProgress = (t - 0.22) / 0.30;
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._cooldownUntil.ROCK_DISCO = 0;
          this._executeRockDisco(0.50, 0.48);
        }
        const sub = (t - 0.52) / 0.48;
        const rockTilt = Math.sin(sub * Math.PI * 4) * 0.16 * (1 - sub * 0.4);
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.ROCK, VIRTUAL_POSES.ROCK, 1, {
          tilt: rockTilt,
          scale: 1.04
        });
        sim.chargeProgress = 0;
      }
      this._activeFingerFlags = { thumb: false, index: true, middle: false, ring: false, pinky: true };
      this._setCurrentGesture('ROCK_DISCO', sim.chargeProgress);
    } else if (sim.type === 'SHAKA_GATHER') {
      if (t < 0.22) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.SHAKA, t / 0.22);
        sim.chargeProgress = 0;
      } else if (t < 0.52) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.SHAKA, VIRTUAL_POSES.SHAKA, 1);
        sim.chargeProgress = (t - 0.22) / 0.30;
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._cooldownUntil.SHAKA_GATHER = 0;
          this._executeShakaGather(0.50, 0.50);
        }
        const sub = (t - 0.52) / 0.48;
        const shake = Math.sin(sub * Math.PI * 3.5) * 0.22 * (1 - sub * 0.3);
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.SHAKA, VIRTUAL_POSES.SHAKA, 1, {
          tilt: shake
        });
        sim.chargeProgress = 0;
      }
      this._activeFingerFlags = { thumb: true, index: false, middle: false, ring: false, pinky: true };
      this._setCurrentGesture('SHAKA_GATHER', sim.chargeProgress);
    } else if (sim.type === 'POINT_FUSE') {
      if (t < 0.22) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.POINT, t / 0.22);
        sim.chargeProgress = 0;
      } else if (t < 0.54) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.POINT, VIRTUAL_POSES.POINT, 1);
        sim.chargeProgress = (t - 0.22) / 0.32;
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._cooldownUntil.POINT_FUSE = 0;
          this._executePointFuse(0.49, 0.42);
        }
        const sub = (t - 0.54) / 0.46;
        const circleX = Math.sin(sub * Math.PI * 2) * 0.08;
        const circleY = -Math.cos(sub * Math.PI * 2) * 0.05;
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.POINT, VIRTUAL_POSES.POINT, 1, {
          offsetX: circleX,
          offsetY: circleY
        });
        sim.chargeProgress = 0;
      }
      this._activeFingerFlags = { thumb: false, index: true, middle: false, ring: false, pinky: false };
      this._setCurrentGesture('POINT_FUSE', sim.chargeProgress);
    } else if (sim.type === 'TRIPLE_DROP') {
      if (t < 0.22) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.TRIPLE, t / 0.22);
        sim.chargeProgress = 0;
      } else if (t < 0.54) {
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.TRIPLE, VIRTUAL_POSES.TRIPLE, 1);
        sim.chargeProgress = (t - 0.22) / 0.32;
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._cooldownUntil.TRIPLE_DROP = 0;
          this._executeTripleDrop(0.50, 0.48);
        }
        const sub = (t - 0.54) / 0.46;
        sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.TRIPLE, VIRTUAL_POSES.TRIPLE, 1, {
          offsetY: Math.sin(sub * Math.PI) * 0.06
        });
        sim.chargeProgress = 0;
      }
      this._activeFingerFlags = { thumb: false, index: true, middle: true, ring: true, pinky: false };
      this._setCurrentGesture('TRIPLE_DROP', sim.chargeProgress);
    } else if (sim.type === 'DUAL_CARNIVAL') {
      const approach = t < 0.48 ? easeInOutCubic(t / 0.48) : 1;
      const spreadX = lerp(0.24, 0.12, approach);
      sim.landmarks = this._interpolateVirtualPose(VIRTUAL_POSES.OPEN, VIRTUAL_POSES.PINCH, approach, {
        offsetX: -spreadX,
        scale: 0.78,
        tilt: 0.22
      });
      sim.secondaryLandmarks = sim.landmarks.map((pt) => ({
        x: clamp(1 - pt.x, 0.04, 0.96),
        y: pt.y,
        z: 0
      }));
      if (t < 0.52) {
        sim.chargeProgress = t / 0.52;
      } else {
        if (!sim.firedAction) {
          sim.firedAction = true;
          this._cooldownUntil.DUAL_CARNIVAL = 0;
          this._executeDualCarnival(0.50, 0.48);
        }
        sim.chargeProgress = 0;
      }
      this._activeFingerFlags = { thumb: true, index: true, middle: true, ring: true, pinky: true };
      this._setCurrentGesture('DUAL_CARNIVAL', sim.chargeProgress);
    }

    // 1.5 秒演示完成收尾
    if (t >= 1) {
      this._releaseActiveSpatialForces();
      this._sim = null;
      if (this._cameraActive) {
        setState('handEngineMode', this._mpHands ? 'mediapipe' : 'optical-flow');
      } else {
        setState('handEngineMode', 'simulated');
        this._setCurrentGesture('NONE', 0);
      }
    }
  }

  // ============================================================================
  // 六、 麦克风吹气起风体感（toggleMicBreeze）
  // ============================================================================

  /**
   * 切换麦克风吹气起风体感开关
   * @param {boolean} [forceState] 可选强制目标布尔值
   * @returns {Promise<boolean>} 当前是否开启
   */
  async toggleMicBreeze(forceState) {
    const target = typeof forceState === 'boolean' ? forceState : !this._micActive;
    if (target) {
      return this.startMicBreeze();
    }
    this.stopMicBreeze();
    return false;
  }

  /**
   * 启动麦克风低频湍流风噪监测
   */
  async startMicBreeze() {
    if (this._micActive) return true;
    if (this._micStarting) return false;

    this._micStarting = true;
    this.audio?.unlock?.();

    try {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        throw new Error('MIC_UNSUPPORTED');
      }

      // 优先关闭回声消除与降噪，保留对着麦克风吹气的真实宽频气流能量
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          },
          video: false
        });
      } catch (firstErr) {
        // 若属权限拒绝直接外抛，若仅属约束不支持则降级为标准 { audio: true }
        if (firstErr?.name === 'NotAllowedError' || firstErr?.name === 'PermissionDeniedError') {
          throw firstErr;
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        throw new Error('AUDIO_CTX_UNSUPPORTED');
      }

      if (!this._micAudioCtx || this._micAudioCtx.state === 'closed') {
        this._micAudioCtx = new AudioCtx();
      }
      if (this._micAudioCtx.state === 'suspended') {
        await this._micAudioCtx.resume();
      }

      const source = this._micAudioCtx.createMediaStreamSource(stream);
      const lowpass = this._micAudioCtx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 1150;
      lowpass.Q.value = 0.65;

      const analyser = this._micAudioCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.54;

      source.connect(lowpass);
      lowpass.connect(analyser);

      this._micStream = stream;
      this._micSource = source;
      this._micFilter = lowpass;
      this._micAnalyser = analyser;
      this._micFreqData = new Uint8Array(analyser.frequencyBinCount);
      this._micTimeData = new Uint8Array(analyser.fftSize);
      this._micNoiseFloor = 0.018;
      this._micCalibratingUntil = performance.now() + 380;
      this._micSmoothedLevel = 0;
      this._micActive = true;

      this._setMicBreezeState(true);
      setState('micWindLevel', 0);

      Bus.emit('toast:show', {
        zh: '吹气体感已开启：试着对麦克风轻轻吹一口气',
        en: 'MIC BREEZE ACTIVE · BLOW GENTLY',
        accent: false
      });
      return true;
    } catch (_) {
      this._cleanupMicNodes();
      this._micActive = false;
      this._setMicBreezeState(false);
      setState('micWindLevel', 0);
      setState('breeze', true);

      Bus.emit('toast:show', {
        zh: '未获取到麦克风权限，已保留自然微风呼吸',
        en: 'MIC UNAVAILABLE · NATURAL BREEZE ON',
        accent: false
      });
      return false;
    } finally {
      this._micStarting = false;
    }
  }

  /**
   * 停止麦克风吹气体感并释放音频轨道
   */
  stopMicBreeze() {
    const wasActive = this._micActive;
    this._micActive = false;
    this._cleanupMicNodes();
    this._micSmoothedLevel = 0;
    this._setMicBreezeState(false);
    setState('micWindLevel', 0);

    if (wasActive) {
      Bus.emit('toast:show', {
        zh: '麦克风吹气体感已关闭',
        en: 'MIC BREEZE · OFF',
        accent: false
      });
    }
  }

  /**
   * 清理麦克风流与 Web Audio 分析节点
   */
  _cleanupMicNodes() {
    if (this._micSource) {
      try {
        this._micSource.disconnect();
      } catch (_) {}
      this._micSource = null;
    }
    if (this._micFilter) {
      try {
        this._micFilter.disconnect();
      } catch (_) {}
      this._micFilter = null;
    }
    this._micAnalyser = null;
    if (this._micStream) {
      this._micStream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch (_) {}
      });
      this._micStream = null;
    }
  }

  /**
   * 每帧采样麦克风低频气流风压并驱动树体风力脉冲
   */
  _stepMicBreeze(now) {
    if (!this._micActive || !this._micAnalyser) return;

    this._micAnalyser.getByteFrequencyData(this._micFreqData);
    this._micAnalyser.getByteTimeDomainData(this._micTimeData);

    // 统计前 24 个频谱槽（约 0 ~ 1100Hz 宽频吹气湍流带）平均幅值
    let lowBandSum = 0;
    const binCount = Math.min(24, this._micFreqData.length);
    for (let i = 1; i < binCount; i++) {
      lowBandSum += this._micFreqData[i] / 255;
    }
    const lowBandEnergy = lowBandSum / Math.max(1, binCount - 1);

    // 统计低通滤波后的时域均方根振幅 RMS 与峰值
    let sqSum = 0;
    let peak = 0;
    const tLen = this._micTimeData.length;
    for (let i = 0; i < tLen; i++) {
      const v = Math.abs((this._micTimeData[i] - 128) / 128);
      sqSum += v * v;
      if (v > peak) peak = v;
    }
    const rms = Math.sqrt(sqSum / tLen);

    const rawSignal = lowBandEnergy * 0.58 + rms * 0.95 + peak * 0.24;

    // 前 0.35s 自适应校准环境静默底噪，之后缓慢追踪静默下界
    if (now < this._micCalibratingUntil) {
      this._micNoiseFloor = lerp(this._micNoiseFloor, rawSignal, 0.25);
      return;
    }
    if (rawSignal < this._micNoiseFloor * 1.22) {
      this._micNoiseFloor = lerp(this._micNoiseFloor, rawSignal, 0.02);
    }

    const threshold = Math.max(0.022, this._micNoiseFloor * 1.38 + 0.010);
    const linearNet = clamp((rawSignal - threshold) / 0.145, 0, 1);
    const netWind = linearNet > 0 ? Math.pow(linearNet, 0.72) : 0;

    // 上升极速跟手掀起大风，回落自然柔顺
    const alpha = netWind > this._micSmoothedLevel ? 0.48 : 0.14;
    this._micSmoothedLevel = lerp(this._micSmoothedLevel, netWind, alpha);
    if (this._micSmoothedLevel < 0.012) {
      this._micSmoothedLevel = 0;
    }

    const quantized = Math.round(this._micSmoothedLevel * 100) / 100;
    if (Math.abs(quantized - AppState.micWindLevel) >= 0.01 || (quantized === 0 && AppState.micWindLevel !== 0)) {
      setState('micWindLevel', quantized);
    }

    if (this._micSmoothedLevel > 0.06) {
      Bus.emit('wind:impulse', { strength: clamp(this._micSmoothedLevel, 0, 1) });
    }
  }

  // ============================================================================
  // 七、 主调度循环与 #handHudCanvas 精密仪器 HUD 渲染器
  // ============================================================================

  /**
   * 启动统一 60fps 追踪与 HUD 渲染循环
   */
  _startLoop() {
    if (typeof window === 'undefined') return;

    const tick = (now) => {
      this._rafId = window.requestAnimationFrame(tick);
      this._lastFrameTs = now;

      // 1. 麦克风吹气体感采样
      if (this._micActive) {
        this._stepMicBreeze(now);
      }

      // 2. 若全息虚拟手势正在演示，优先运行虚拟手势骨骼与空间事件派发
      if (this._sim) {
        this._stepSimulation(now);
      } else if (this._cameraActive) {
        const video = this._getVideoEl();
        if (AppState.handEngineMode === 'mediapipe' && this._mpHands && video && video.readyState >= 2) {
          // 异步驱动 MediaPipe 推理（移动端节流至 ~26fps 释放 WebGL 主线程，杜绝掉帧抖动）
          const minInferInterval = isMobileDevice() ? 38 : 24;
          if (!this._mpBusy && now - this._mpLastSendTs >= minInferInterval) {
            this._mpBusy = true;
            this._mpLastSendTs = now;
            this._mpHands
              .send({ image: video })
              .then(() => {
                this._mpErrorCount = 0;
              })
              .catch(() => {
                this._mpErrorCount += 1;
                // 若运行时 WASM 异常超过 4 次，无缝热切换至原生光流兜底引擎
                if (this._mpErrorCount >= 4 && this._cameraActive) {
                  this._mpHands = null;
                  setState('handEngineMode', 'optical-flow');
                  Bus.emit('toast:show', {
                    zh: '骨骼推理受限，已无缝切换至光流体感引擎',
                    en: 'FALLBACK · OPTICAL-FLOW ENGAGED',
                    accent: false
                  });
                }
              })
              .finally(() => {
                this._mpBusy = false;
              });
          }

          const hasFreshResult = this._mpResultSeq !== this._mpProcessedSeq;
          if (hasFreshResult) {
            this._mpProcessedSeq = this._mpResultSeq;
          }

          if (this._mpLatestLandmarks) {
            this._processLandmarks(this._mpLatestLandmarks, now, hasFreshResult);
          } else if (hasFreshResult) {
            this._releaseActiveSpatialForces();
            if (AppState.currentGesture !== 'NONE') {
              this._setCurrentGesture('NONE', 0);
            }
          }
        } else if (AppState.handEngineMode === 'optical-flow' && video) {
          this._stepOpticalFlow(video, now);
        }
      }

      // 3. 实时绘制 #handHudCanvas 镜像 HUD 视窗
      this._renderHud(now);
    };

    this._rafId = window.requestAnimationFrame(tick);
  }

  /**
   * 在 <canvas id="handHudCanvas" width="280" height="196"> 上绘制 MochiFamily 精密骨骼/光流雷达视窗
   */
  _renderHud(now) {
    const canvas = this._getHudCanvas();
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width || 280;
    const h = canvas.height || 196;
    const hudBodyH = h - 22; // 手部骨骼主取景安全高度，摄像头/雷达底图 100% 铺满全画布

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    const video = this._cameraActive ? this._getVideoEl() : null;
    const showLiveVideo =
      this._cameraActive &&
      !AppState.handPrivacyMask &&
      !this._sim &&
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0;

    // 1. 绘制底层背景（全画布铺满，与外围取景角标无缝融合）：柔和暗调胶片画面 vs 隐私剪影炭黑网格雷达
    if (showLiveVideo) {
      this._drawMirroredFilmVideo(ctx, video, w, h);
    } else {
      this._videoDrawRect = null;
      this._drawPrecisionRadarBase(ctx, w, h, now);
    }

    // 2. 绘制内层微刻度标尺线
    this._drawReticleCorners(ctx, w, hudBodyH);

    // 3. 绘制手部骨骼或光流矢量场
    let centerPoint = { x: w * 0.5, y: hudBodyH * 0.52 };
    let activeChargeProgress = 0;

    if (this._sim && this._sim.landmarks) {
      this._drawHandSkeleton(ctx, this._sim.landmarks, w, hudBodyH, {
        pinching: this._sim.pinching,
        isVirtual: true
      });
      if (this._sim.secondaryLandmarks) {
        this._drawHandSkeleton(ctx, this._sim.secondaryLandmarks, w, hudBodyH, {
          pinching: true,
          isVirtual: true
        });
      }
      const palm = this._computePalmPixelCenter(this._sim.landmarks, w, hudBodyH);
      centerPoint = this._sim.secondaryLandmarks ? { x: w * 0.5, y: palm.y } : palm;
      activeChargeProgress = this._sim.chargeProgress || 0;
    } else if (this._cameraActive && AppState.handEngineMode === 'mediapipe' && this._mpLatestLandmarks) {
      this._drawHandSkeleton(ctx, this._mpLatestLandmarks, w, hudBodyH, {
        pinching: this._isPinching || AppState.currentGesture === 'OK_SNAPSHOT',
        isVirtual: false
      });
      if (this._mpSecondaryLandmarks) {
        this._drawHandSkeleton(ctx, this._mpSecondaryLandmarks, w, hudBodyH, {
          pinching: AppState.currentGesture === 'DUAL_CARNIVAL',
          isVirtual: false
        });
      }
      centerPoint = this._mpSecondaryLandmarks
        ? { x: w * 0.5, y: hudBodyH * 0.5 }
        : this._computePalmPixelCenter(this._mpLatestLandmarks, w, hudBodyH);
      activeChargeProgress = this._fistCharging
        ? clamp((now - this._fistStartTs) / 480, 0.15, 1)
        : this._dwell.progress;
    } else if (this._cameraActive && AppState.handEngineMode === 'optical-flow') {
      this._drawOpticalFlowField(ctx, w, hudBodyH);
      if (this._flowState.hasTarget) {
        centerPoint = {
          x: this._flowState.cx * w,
          y: this._flowState.cy * hudBodyH
        };
      }
    } else if (!this._cameraActive) {
      // 未开启摄像头的待机态：在中心绘制一枚呼吸几何手掌靶环与操作提示
      this._drawStandbyEmblem(ctx, w, hudBodyH, now);
    }

    // 4. 绘制圆形蓄力确认环（Dwell Confirmation Ring）
    if (activeChargeProgress > 0.03) {
      this._drawDwellRing(ctx, centerPoint.x, centerPoint.y, activeChargeProgress);
    }

    // 5. 绘制确认与星爆扩散能量波纹
    this._drawHudPulses(ctx, w, hudBodyH, now);

    // 6. 绘制顶栏引擎徽章、隐私遮罩徽标与右侧麦克风风力电平刻度
    this._drawTopTelemetry(ctx, w, hudBodyH);

    // 7. 绘制底部硬边双语手势状态铭牌栏
    this._drawBottomNameplate(ctx, w, h, now);

    ctx.restore();
  }

  /**
   * 镜像裁剪绘制真人摄像头画面并叠加柔和暗调胶片滤镜
   */
  _drawMirroredFilmVideo(ctx, video, w, h) {
    const vw = video.videoWidth || 320;
    const vh = video.videoHeight || 240;
    const scale = Math.max(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.5;
    // 缓存真实视频裁切映射框，使手机竖屏摄像头画面与 21 点骨骼像素级 1:1 贴合
    this._videoDrawRect = { dx, dy, dw, dh };

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, dx, dy, dw, dh);
    ctx.restore();

    // 柔和暗调胶片滤镜垫底（暖炭黑压暗 + 深夜靛蓝边缘暗角，衬托赭金骨骼）
    ctx.fillStyle = 'rgba(20, 20, 20, 0.40)';
    ctx.fillRect(0, 0, w, h);

    const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.22, w * 0.5, h * 0.5, w * 0.68);
    vignette.addColorStop(0, 'rgba(25, 53, 100, 0.04)');
    vignette.addColorStop(1, 'rgba(20, 20, 20, 0.52)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  /**
   * 绘制 #141414 精密网格雷达底板（用于隐私剪影模式、全息演示与待机状态）
   */
  _drawPrecisionRadarBase(ctx, w, h, now) {
    ctx.fillStyle = HUD_COLORS.bg;
    ctx.fillRect(0, 0, w, h);

    // 20px 瑞士工程细网格
    ctx.strokeStyle = 'rgba(128, 169, 202, 0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 20.5; x < w; x += 20) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 20.5; y < h; y += 20) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // 中心同心测距圆环与十字轴线
    const cx = w * 0.5;
    const cy = h * 0.52;
    ctx.strokeStyle = 'rgba(128, 169, 202, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.moveTo(cx + 62, cy);
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.moveTo(cx - 76, cy);
    ctx.lineTo(cx + 76, cy);
    ctx.moveTo(cx, cy - 68);
    ctx.lineTo(cx, cy + 68);
    ctx.stroke();

    // 低调雷达旋转扫描线
    if (!this.reducedMotion && (this._cameraActive || this._sim)) {
      const angle = (now * 0.0014) % (Math.PI * 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(0, 0, 64, 0);
      grad.addColorStop(0, 'rgba(226, 178, 62, 0.22)');
      grad.addColorStop(1, 'rgba(226, 178, 62, 0.0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(64, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * 绘制四角精密取景框准星
   */
  _drawReticleCorners(ctx, w, h) {
    const pad = 8.5;
    const len = 10;
    ctx.strokeStyle = 'rgba(241, 237, 228, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    // 左上
    ctx.moveTo(pad, pad + len);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + len, pad);
    // 右上
    ctx.moveTo(w - pad - len, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + len);
    // 左下
    ctx.moveTo(pad, h - pad - len);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + len, h - pad);
    // 右下
    ctx.moveTo(w - pad - len, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - len);
    ctx.stroke();
  }

  /**
   * 将归一化骨骼点映射为 HUD 像素坐标（自动对齐手机竖屏/桌面横屏视频裁切视口）
   */
  _mapPointToHud(p, w, h, isVirtual = false) {
    if (!isVirtual && this._videoDrawRect) {
      const r = this._videoDrawRect;
      return {
        x: r.dx + p.x * r.dw,
        y: r.dy + p.y * r.dh
      };
    }
    return { x: p.x * w, y: p.y * h };
  }

  /**
   * 计算手掌像素坐标中心
   */
  _computePalmPixelCenter(lm, w, h) {
    const nx = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5;
    const ny = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;
    return this._mapPointToHud({ x: nx, y: ny }, w, h, Boolean(this._sim));
  }

  /**
   * 绘制 21 点高对比度赭金（#E2B23E）与钢蓝（#80A9CA）发光手部解剖骨骼
   */
  _drawHandSkeleton(ctx, lm, w, h, { pinching = false, isVirtual = false } = {}) {
    const pts = lm.map((p) => this._mapPointToHud(p, w, h, isVirtual));

    // 1. 手掌五边形淡光填充垫底
    ctx.save();
    ctx.fillStyle = isVirtual ? 'rgba(128, 169, 202, 0.11)' : 'rgba(226, 178, 62, 0.09)';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[5].x, pts[5].y);
    ctx.lineTo(pts[9].x, pts[9].y);
    ctx.lineTo(pts[13].x, pts[13].y);
    ctx.lineTo(pts[17].x, pts[17].y);
    ctx.closePath();
    ctx.fill();

    // 2. 手掌基座骨架线（计量钢蓝 #80A9CA）
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = 'rgba(128, 169, 202, 0.28)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (const [a, b] of PALM_CONNECTIONS) {
      ctx.moveTo(pts[a].x, pts[a].y);
      ctx.lineTo(pts[b].x, pts[b].y);
    }
    ctx.stroke();

    ctx.strokeStyle = HUD_COLORS.steel;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 3. 五指三节指骨链（伸直激活手指用提亮暖琥珀金 #E2B23E，收拢手指用钢蓝 #80A9CA）
    for (const [fingerKey, segments] of Object.entries(FINGER_CHAINS)) {
      const active = Boolean(this._activeFingerFlags[fingerKey]);
      ctx.strokeStyle = active ? 'rgba(226, 178, 62, 0.30)' : 'rgba(128, 169, 202, 0.22)';
      ctx.lineWidth = active ? 5.0 : 3.6;
      ctx.beginPath();
      for (const [a, b] of segments) {
        ctx.moveTo(pts[a].x, pts[a].y);
        ctx.lineTo(pts[b].x, pts[b].y);
      }
      ctx.stroke();

      ctx.strokeStyle = active ? HUD_COLORS.gold : HUD_COLORS.steel;
      ctx.lineWidth = active ? 2.1 : 1.5;
      ctx.stroke();
    }

    // 4. 21 个解剖关节点精密几何靶标
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const isTip = FINGERTIP_INDICES.has(i);
      const isWrist = i === 0;

      if (isTip || isWrist) {
        ctx.fillStyle = HUD_COLORS.bg;
        ctx.strokeStyle = HUD_COLORS.gold;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isWrist ? 4.2 : 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = HUD_COLORS.paperSoft;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = HUD_COLORS.bg;
        ctx.strokeStyle = HUD_COLORS.steel;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 5. 若处于捏合或 OK 成环状态，在拇指尖(4)与食指尖(8)间绘制锁定菱形准星
    if (pinching) {
      const mx = (pts[4].x + pts[8].x) * 0.5;
      const my = (pts[4].y + pts[8].y) * 0.5;
      ctx.strokeStyle = HUD_COLORS.gold;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pts[4].x, pts[4].y);
      ctx.lineTo(pts[8].x, pts[8].y);
      ctx.stroke();

      const r = 7;
      ctx.strokeStyle = HUD_COLORS.red;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx, my - r);
      ctx.lineTo(mx + r, my);
      ctx.lineTo(mx, my + r);
      ctx.lineTo(mx - r, my);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 绘制原生光流模式下的实时运动矢量矩阵与质心锁定框
   */
  _drawOpticalFlowField(ctx, w, h) {
    const fs = this._flowState;
    ctx.save();

    // 绘制局部光流微矢量线
    for (const v of fs.vectors) {
      const x = v.nx * w;
      const y = v.ny * h;
      const ex = x + v.vx * 8.5;
      const ey = y + v.vy * 8.5;

      ctx.strokeStyle = `rgba(128, 169, 202, ${0.35 + v.mag * 0.5})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.fillStyle = HUD_COLORS.gold;
      ctx.fillRect(ex - 1, ey - 1, 2, 2);
    }

    // 绘制暖肤色/运动质心硬边锁定靶框
    if (fs.hasTarget) {
      const cx = fs.cx * w;
      const cy = fs.cy * h;
      const boxHalf = clamp(fs.spread * w * 0.55, 18, 56);

      ctx.strokeStyle = HUD_COLORS.gold;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(cx - boxHalf, cy - boxHalf, boxHalf * 2, boxHalf * 2);

      ctx.strokeStyle = 'rgba(226, 178, 62, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - boxHalf - 8, cy);
      ctx.lineTo(cx + boxHalf + 8, cy);
      ctx.moveTo(cx, cy - boxHalf - 8);
      ctx.lineTo(cx, cy + boxHalf + 8);
      ctx.stroke();

      ctx.fillStyle = HUD_COLORS.gold;
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * 绘制待机态精密几何徽标引导
   */
  _drawStandbyEmblem(ctx, w, h, now) {
    const cx = w * 0.5;
    const cy = h * 0.52;
    const pulse = this.reducedMotion ? 1 : 0.94 + Math.sin(now * 0.0025) * 0.06;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    // 包豪斯几何三元靶标呼应（钢蓝圆弧 + 赭金圆环 + 微型硬边内框）
    ctx.strokeStyle = HUD_COLORS.steel;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 20, -Math.PI * 0.75, Math.PI * 0.25);
    ctx.stroke();

    ctx.strokeStyle = HUD_COLORS.gold;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = HUD_COLORS.gold;
    ctx.fillRect(-2.5, -2.5, 5, 5);
    ctx.restore();

    ctx.fillStyle = HUD_COLORS.muted;
    ctx.font = '500 10px "SF Mono", "JetBrains Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CLICK GESTURE KEYS OR ENABLE CAMERA', cx, h - 12);
  }

  /**
   * 绘制圆形蓄力确认进度环（Dwell Progress Ring）
   */
  _drawDwellRing(ctx, x, y, progress) {
    const r = 26;
    const start = -Math.PI * 0.5;
    const end = start + Math.PI * 2 * clamp(progress, 0, 1);

    ctx.save();
    ctx.strokeStyle = 'rgba(241, 237, 228, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = progress >= 0.96 ? HUD_COLORS.red : HUD_COLORS.gold;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(x, y, r, start, end);
    ctx.stroke();

    // 百分比等宽微读数
    ctx.fillStyle = HUD_COLORS.paperSoft;
    ctx.font = '600 9px "SF Mono", "JetBrains Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(progress * 100)}%`, x, y - r - 6);
    ctx.restore();
  }

  /**
   * 绘制扩散几何脉冲波纹
   */
  _drawHudPulses(ctx, w, h, now) {
    if (this._pulses.length === 0) return;

    ctx.save();
    for (let i = this._pulses.length - 1; i >= 0; i--) {
      const p = this._pulses[i];
      const t = (now - p.born) / p.duration;
      if (t >= 1) {
        this._pulses.splice(i, 1);
        continue;
      }
      const alpha = (1 - t) * 0.82;
      const radius = 10 + p.maxRadius * easeInOutCubic(t);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.0 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(p.nx * w, p.ny * h, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * 绘制顶栏引擎模式、隐私剪影状态与麦克风风压柱状条
   */
  _drawTopTelemetry(ctx, w, h) {
    ctx.save();
    const modeMap = {
      mediapipe: { text: 'AI 21-PT SKELETON', color: HUD_COLORS.gold },
      'optical-flow': { text: 'OPTICAL FLOW 60FPS', color: HUD_COLORS.steel },
      simulated: { text: 'HOLOGRAM SIMULATOR', color: HUD_COLORS.gold },
      loading: { text: 'LOADING ENGINE...', color: HUD_COLORS.paper },
      idle: { text: 'RADAR STANDBY', color: HUD_COLORS.muted }
    };
    const badge = modeMap[AppState.handEngineMode] || modeMap.idle;

    // 左上角硬边半透铭牌
    ctx.fillStyle = 'rgba(20, 20, 20, 0.78)';
    ctx.fillRect(10, 10, 122, 18);
    ctx.strokeStyle = HUD_COLORS.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(10.5, 10.5, 121, 17);

    ctx.fillStyle = badge.color;
    ctx.beginPath();
    ctx.arc(18, 19, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = HUD_COLORS.paper;
    ctx.font = '600 9px "SF Mono", "JetBrains Mono", Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(badge.text, 25, 22);

    // 右上角隐私剪影指示徽标
    if (AppState.handPrivacyMask) {
      const pw = 88;
      ctx.fillStyle = 'rgba(20, 20, 20, 0.84)';
      ctx.fillRect(w - pw - 10, 10, pw, 18);
      ctx.strokeStyle = HUD_COLORS.steel;
      ctx.strokeRect(w - pw - 9.5, 10.5, pw - 1, 17);

      ctx.fillStyle = HUD_COLORS.steel;
      ctx.textAlign = 'center';
      ctx.fillText('PRIVACY MASK', w - pw * 0.5 - 10, 22);
    }

    // 若麦克风吹气体感已开启，在右侧绘制实时风压刻度柱
    if (AppState.micBreezeActive) {
      const barX = w - 16;
      const barTop = 36;
      const barH = h - 48;
      ctx.fillStyle = 'rgba(20, 20, 20, 0.76)';
      ctx.fillRect(barX - 2, barTop, 6, barH);
      ctx.strokeStyle = HUD_COLORS.border;
      ctx.strokeRect(barX - 1.5, barTop + 0.5, 5, barH - 1);

      const fillH = Math.round(barH * clamp(AppState.micWindLevel, 0, 1));
      if (fillH > 0) {
        ctx.fillStyle = AppState.micWindLevel > 0.65 ? HUD_COLORS.gold : HUD_COLORS.steel;
        ctx.fillRect(barX - 1, barTop + barH - fillH, 4, fillH);
      }
    }

    ctx.restore();
  }

  /**
   * 绘制底部 22px 半透胶片双语手势铭牌条
   */
  _drawBottomNameplate(ctx, w, h, now) {
    const barH = 22;
    const barY = h - barH;
    const code = AppState.currentGesture || 'NONE';
    const meta = GESTURE_LABELS[code] || GESTURE_LABELS.NONE;
    const isHighEnergy = code === 'FIST_BURST' || now < this._burstFlashUntil;
    const isActive = code !== 'NONE';

    ctx.save();
    ctx.fillStyle = 'rgba(20, 20, 20, 0.82)';
    ctx.fillRect(0, barY, w, barH);

    ctx.strokeStyle = HUD_COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, barY + 0.5);
    ctx.lineTo(w, barY + 0.5);
    ctx.stroke();

    // 左侧 3px 瑞士状态色竖条（空闲铅灰 / 活跃赭金 / 高能焦点朱砂红）
    ctx.fillStyle = isHighEnergy
      ? HUD_COLORS.red
      : isActive
        ? HUD_COLORS.gold
        : HUD_COLORS.border;
    ctx.fillRect(0, barY + 1, 3, barH - 1);

    // 左侧手势代号与右侧中文说明
    ctx.fillStyle = isActive ? HUD_COLORS.gold : HUD_COLORS.muted;
    ctx.font = '600 9px "SF Mono", "JetBrains Mono", Menlo, monospace';
    ctx.textAlign = 'left';
    const shortCode = code === 'NONE' ? 'STANDBY' : code;
    ctx.fillText(shortCode, 9, barY + 14.5);

    ctx.fillStyle = HUD_COLORS.paper;
    ctx.font = '500 9.5px "PingFang SC", "Helvetica Neue", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(meta.zh, w - 8, barY + 14.5);

    ctx.restore();
  }

  /**
   * 销毁手势与麦克风系统，释放全部硬件流与监听器
   */
  destroy() {
    if (this._rafId && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (this._moodRestoreTimer) {
      clearTimeout(this._moodRestoreTimer);
      this._moodRestoreTimer = null;
    }
    this.stopCamera();
    this.stopMicBreeze();
    this._unsubState?.();
    this._unsubSim?.();
    this._unsubToggleCam?.();
    this._unsubToggleMic?.();
  }
}
