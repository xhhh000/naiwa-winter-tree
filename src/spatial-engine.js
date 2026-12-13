/**
 * 奶家冬日空间软体树（MochiFamily 3D Soft-Body Tree）
 * 五维空间 3D 软体渲染引擎、物理流变动力学与强风吹飞粒子剧场
 */

import { drawMochiCharacter } from './mochi-family.js';
import {
  AppState,
  Bus,
  setState,
  MOCHI_SPECIES,
  SPECIES_MAP,
  PALETTES,
  Mochi3DThumbnails,
  getCurrentPalette
} from './state.js';

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

// 隔空点赞与趣味手势专属互动神评弹幕库（零 Emoji · 鲜活网感与冬日治愈氛围）
const COMMENT_BARRAGE_POOLS = {
  thumb: [
    { user: '奶龙本尊', text: '收到大拇指！连夜扛着圆滚滚大肚肚飞上树咯', badge: 'LIKE +1' },
    { user: '西格玛奶娃', text: '真正的西格玛从不回头看雪崩，但一定接住你的赞', badge: 'SIGMA +99' },
    { user: '奶茶绅士', text: '这波点赞甜度满分，全场热奶茶免费加双份黑糖珍珠！', badge: 'CHEERS' },
    { user: '小奶娃气氛组', text: '芜湖起飞——树梢视野最好的那根松枝归我啦！', badge: 'FLY IN' },
    { user: '圆肚质检员', text: '警报：圣诞树承重告急，满树 Q 弹胶原指数突破 999%！', badge: 'MAX Q' },
    { user: '奶狗粘人精', text: '看见镜头前的大拇指，开心得小尾巴都摇成螺旋桨啦', badge: 'WOOF +1' },
    { user: '黄金螺旋团', text: '三层软冰淇淋空降成功！谁说螺旋团子不能当圣诞挂件', badge: 'SWIRL' },
    { user: '奶猫揣手团', text: '被你的赞暖醒了，往旁边挪个窝给新飞来的兄弟腾地儿', badge: 'COZY' },
    { user: '豆奶守信官', text: '今日份点赞已盖上火漆印章，祝你整个冬天好运翻倍！', badge: 'BLESS' },
    { user: '草莓奶粉妹', text: '粉粉嫩嫩的新伙伴列队报到，圣诞氛围感直接拉满～', badge: 'ROSÉ +1' },
    { user: '奶鼠屯粮官', text: '报告指挥部！四路高空航线空投满血奶团子全部挂树完毕！', badge: 'AIRDROP' },
    { user: '奶兔听风者', text: '听见清脆的点赞声，连飘落的雪花都在跟着八音盒跳舞', badge: 'CHIME' },
    { user: '红冠奶鸡', text: '咯咯哒！被夸得太开心，差点在半空中多孵出两颗小奶蛋', badge: 'BONUS' },
    { user: '星海小奶鱼', text: '乘着极光风浪游上圣诞树顶，替你摘下最亮那颗许愿星', badge: 'STAR' },
    { user: '元气小奶瓶', text: '温热奶香补给已送达！愿你新的一年烦恼清零、快乐满格', badge: 'FULL HP' },
    { user: '冬夜树神', text: '好家伙，大拇指一竖直接召唤出千军万马奶家空降团！', badge: 'LEGION' }
  ],
  disco: [
    { user: '摇滚指挥家', text: '摇滚手势确认！极光迪厅灯球已点亮，全树奶娃嗨起来！', badge: 'ROCK ON' },
    { user: 'DJ 西格玛', text: '左手右手一个慢动作，大肚肚跟着八音盒节拍一起摇摆', badge: 'DISCO' },
    { user: '蹦迪小奶娃', text: '把冬夜圣诞树摇成星光音乐节，连姜饼人都跳起来啦！', badge: 'BEAT' },
    { user: '奶茶调酒师', text: '灯光切到最炫极光档，今夜全场不醉不归！', badge: 'VIBES' }
  ],
  shaka: [
    { user: '围炉主理人', text: '666 手势太溜了！篝火已点燃，十二席代表举杯敬你一杯！', badge: '666' },
    { user: '奶茶绅士', text: '冬夜漫漫，快坐到篝火边喝口热茶暖暖手吧～', badge: 'TOAST' },
    { user: '奶家合唱团', text: '祝你六六大顺、万事胜意，新岁平安喜乐常相伴！', badge: 'LUCK 666' }
  ],
  fuse: [
    { user: '仙女棒观测员', text: '单指仙女棒点化成功！两只小团子贴贴合体进化成巨无霸啦', badge: 'FUSION' },
    { user: '炼金小奶蛋', text: '双倍软萌碰撞！头顶自带双星环的稀有闪光奶娃诞生！', badge: 'SSR' }
  ],
  carnival: [
    { user: '双手盛典官', text: '双手同框终极魔法触发！十七全族大团圆 × 水晶穹顶盛典开启', badge: 'GRAND' },
    { user: '奶家全体成员', text: '全员到齐给你比心！愿这棵发光圣诞树照亮你的每一个冬夜', badge: 'LOVE' }
  ]
};

// 飞入角色头顶实时追随的俏皮短对白气泡词库
const MOCHI_HEAD_QUIPS = [
  '收到赞啦！飞咯～',
  '给我留根好树枝！',
  'duang~duang 空降！',
  '接住你的五星好评！',
  '芜湖！空投到位！',
  '今天也是超酷大肚肚',
  '贴贴！圣诞快乐呀',
  '好耶！新伙伴来咯',
  '给你比个超大的赞',
  '稳稳挂住不掉队！',
  '好运 +10086 送给你',
  '挤一挤，我也要上树！'
];

// 颜色解析缓存，避免每帧字符串正则开销并杜绝非法色值拼接
const COLOR_CACHE = new Map();

/**
 * 将十六进制或 rgb/rgba 颜色安全解析为 { r, g, b, a }
 */
function parseColor(input) {
  if (!input || typeof input !== 'string') {
    return { r: 226, g: 178, b: 62, a: 1 };
  }
  if (COLOR_CACHE.has(input)) {
    return COLOR_CACHE.get(input);
  }
  let result = { r: 226, g: 178, b: 62, a: 1 };
  const s = input.trim();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    const num = parseInt(hex.slice(0, 6), 16);
    if (!Number.isNaN(num)) {
      result = {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255,
        a: 1
      };
    }
  } else if (s.startsWith('rgb')) {
    const parts = s.match(/[\d.]+/g);
    if (parts && parts.length >= 3) {
      result = {
        r: Number(parts[0]) || 0,
        g: Number(parts[1]) || 0,
        b: Number(parts[2]) || 0,
        a: parts[3] !== undefined ? Number(parts[3]) : 1
      };
    }
  }
  COLOR_CACHE.set(input, result);
  return result;
}

/**
 * 将任意色值转为指定不透明度的 rgba 字符串
 */
function toRgba(colorStr, alpha = 1) {
  const c = parseColor(colorStr);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${a.toFixed(3)})`;
}

/**
 * 数值钳制辅助函数
 */
function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

/**
 * 线性插值辅助函数
 */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * 平滑三次 Hermite 插值
 */
function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * 气泡弹出微回弹曲线
 */
function easeOutBackSmall(t) {
  const x = clamp(t, 0, 1) - 1;
  const s = 1.65;
  return x * x * ((s + 1) * x + s) + 1;
}

/**
 * 预烘焙 11 幅冬日童话微缩几何插画（用于无用户上传图片时的 3D 悬浮画框画芯）
 */
function createWinterArtworks(count = 11) {
  const canvases = [];
  for (let i = 0; i < count; i++) {
    const cv = document.createElement('canvas');
    cv.width = 108;
    cv.height = 136;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = i % 2 === 0 ? '#FAF7F0' : '#F3EFE6';
    ctx.fillRect(0, 0, 108, 136);

    const variant = i % 6;
    ctx.save();
    if (variant === 0) {
      // 冬夜金色松树与北极星
      ctx.fillStyle = '#1E3A5F';
      ctx.fillRect(14, 16, 80, 90);
      ctx.fillStyle = '#2E8B67';
      for (let t = 0; t < 3; t++) {
        const yTop = 30 + t * 18;
        const halfW = 16 + t * 9;
        ctx.beginPath();
        ctx.moveTo(54, yTop);
        ctx.lineTo(54 - halfW, yTop + 26);
        ctx.lineTo(54 + halfW, yTop + 26);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#F7CB4D';
      ctx.beginPath();
      ctx.arc(54, 25, 5, 0, TAU);
      ctx.fill();
    } else if (variant === 1) {
      // 琥珀满月与远方雪山
      ctx.fillStyle = '#23394D';
      ctx.fillRect(14, 16, 80, 90);
      ctx.fillStyle = '#F7CB4D';
      ctx.beginPath();
      ctx.arc(68, 40, 15, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#E8EEF2';
      ctx.beginPath();
      ctx.moveTo(14, 106);
      ctx.lineTo(42, 62);
      ctx.lineTo(68, 106);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#CBD9E3';
      ctx.beginPath();
      ctx.moveTo(46, 106);
      ctx.lineTo(74, 70);
      ctx.lineTo(94, 106);
      ctx.closePath();
      ctx.fill();
    } else if (variant === 2) {
      // 迷你奶娃剪影肖像卡
      ctx.fillStyle = '#2E8B67';
      ctx.fillRect(14, 16, 80, 90);
      ctx.fillStyle = '#F7CB4D';
      ctx.beginPath();
      ctx.arc(54, 46, 12, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(54, 72, 20, 22, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1C1714';
      ctx.beginPath();
      ctx.arc(49, 44, 2, 0, TAU);
      ctx.arc(59, 44, 2, 0, TAU);
      ctx.fill();
    } else if (variant === 3) {
      // 暖冬蝴蝶结礼物盒
      ctx.fillStyle = '#E86F52';
      ctx.fillRect(24, 38, 60, 58);
      ctx.fillStyle = '#F7CB4D';
      ctx.fillRect(49, 38, 10, 58);
      ctx.fillRect(24, 62, 60, 10);
      ctx.beginPath();
      ctx.arc(47, 33, 8, 0, TAU);
      ctx.arc(61, 33, 8, 0, TAU);
      ctx.fill();
    } else if (variant === 4) {
      // 雪夜暖窗小木屋
      ctx.fillStyle = '#1F2F3D';
      ctx.fillRect(14, 16, 80, 90);
      ctx.fillStyle = '#8C5230';
      ctx.fillRect(30, 60, 48, 40);
      ctx.fillStyle = '#D95D39';
      ctx.beginPath();
      ctx.moveTo(54, 34);
      ctx.lineTo(22, 62);
      ctx.lineTo(86, 62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFE694';
      ctx.fillRect(46, 72, 16, 16);
    } else {
      // 双环星轨与雪花星芒
      ctx.fillStyle = '#1B2E4B';
      ctx.fillRect(14, 16, 80, 90);
      ctx.strokeStyle = '#80A9CA';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(54, 61, 28, 14, -0.45, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#F7CB4D';
      ctx.beginPath();
      ctx.arc(54, 61, 11, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#1C1714';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(14, 114);
    ctx.lineTo(94, 114);
    ctx.stroke();

    ctx.fillStyle = '#3A352F';
    ctx.font = 'bold 8px "SF Mono", "JetBrains Mono", Menlo, monospace';
    const serial = String(i + 1).padStart(2, '0');
    ctx.fillText(`WINTER · ${serial}`, 15, 126);

    canvases.push(cv);
  }
  return canvases;
}

export class SpatialEngine {
  constructor({ stageCanvas, fxCanvas, audio }) {
    this.stageCanvas = stageCanvas;
    this.fxCanvas = fxCanvas;
    this.stageCtx = stageCanvas.getContext('2d');
    this.fxCtx = fxCanvas.getContext('2d');
    this.audio = audio;

    // 尺寸与高分屏 DPR 参数
    this.dpr = 1;
    this.width = window.innerWidth || 1280;
    this.height = window.innerHeight || 800;
    this.cx = this.width * 0.5;
    this.cy = this.height * 0.5;
    this.stageScale = 1;

    // 无障碍减弱动态偏好检测
    this.reducedMotionQuery = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    this.reducedMotion = Boolean(this.reducedMotionQuery?.matches);
    if (this.reducedMotionQuery?.addEventListener) {
      this.reducedMotionQuery.addEventListener('change', (e) => {
        this.reducedMotion = Boolean(e.matches);
      });
    }

    // 全局计时器
    this.time = 0;
    this.lastTimestamp = performance.now();
    this.rafId = null;

    // 3D 轨道相机与第一人称围炉环视机位状态（拉近默认景别让中央圣树饱满挺拔）
    this.camera = {
      yaw: 0.35,
      pitch: 0.12,
      yawVel: 0,
      pitchVel: 0,
      zoomOffset: 0,
      targetZoomOffset: 0,
      dist: 748,
      lookY: -2,
      // 第一人称沉浸环视平滑混合系数 0 (轨道) -> 1 (围炉圆桌席位)
      fpBlend: 0,
      fpYaw: 0,
      fpPitch: 0.05,
      fpYawVel: 0,
      fpPitchVel: 0,
      // 每帧预计算的通用透视相机基向量
      pos: { x: 0, y: 0, z: 748 },
      fwd: { x: 0, y: 0, z: -1 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      focal: 780
    };

    // 指针与手势交互状态
    this.pointer = {
      isDown: false,
      pointerId: null,
      downX: 0,
      downY: 0,
      lastX: 0,
      lastY: 0,
      downTime: 0,
      moved: false,
      hoverX: -9999,
      hoverY: -9999,
      activeTouches: new Map(),
      lastPinchSpan: 0
    };

    // 隔空摄像头手势星尘准星与揉捏吸附状态
    this.gestureCursor = {
      x: this.cx,
      y: this.cy,
      targetX: this.cx,
      targetY: this.cy,
      active: false,
      pinching: false,
      fadeAlpha: 0,
      lastActiveTime: -10,
      lastSquishAudioTime: 0,
      pinchedMochi: null,
      trail: []
    };

    // 星爆聚能、谐波波浪与麦克风/手动强风吹飞状态
    this.burstCharge = 0;
    this.targetBurstCharge = 0;
    this.windForce = 0;
    this.windTarget = 0;
    this.manualGust = 0;
    this.windStreaks = []; // 强风掠屏高速气流线粒子
    this.waves = []; // { startTime, intensity, radial }
    this.lakeRipples = []; // { x, z, radius, maxRadius, alpha }
    this.meteors = []; // 星夜镜湖流星光弧

    // 双员贴贴融合奇遇剧场状态
    this.fusionEvent = null;

    // 围炉聚会干杯动画脉冲计时器
    this.toastFlash = 0;

    // 11 个树上画框资产（内置冬日童话微缩画芯 + 用户上传图片异步缓存）
    this.defaultArtworks = createWinterArtworks(11);
    this.userArtworkCache = Array.from({ length: 11 }, () => ({ raw: null, img: null }));
    this.focusedArtworkIndex = -1;

    // 深空微光背景星点（视差远景）
    this.bgStars = Array.from({ length: 84 }, (_, i) => ({
      nx: ((i * 73.13) % 100) / 100,
      ny: ((i * 41.79) % 100) / 100,
      size: 0.7 + (i % 4) * 0.45,
      phase: i * 0.83,
      tint: i % 5 === 0 ? '#E2B23E' : i % 3 === 0 ? '#80A9CA' : '#FAF7F0'
    }));

    // 实体集合初始化
    this.mochis = [];
    this.ornaments = [];
    this.artworkFrames = [];
    this.hearthSeatMochiIds = [];

    // 前景特效粒子集合（#fxCanvas）
    this.weatherParticles = [];
    this.fxBursts = []; // 几何纸屑、星芒、音符粒子
    this.fxRings = []; // 冲击波环与融合爱心涟漪
    this.floatingComments = []; // 流光飞入互动神评弹幕条
    this.mochiBubbles = []; // 绑定在奶娃头顶实时追随的短评气泡
    this._commentCursor = 0;
    this.discoTimer = 0; // 摇滚手势触发的全树节拍蹦迪计时器

    // 深度排序渲染队列与真 3D (.glb PBR) 前/后分层实例化引擎
    this.renderQueue = [];
    this._back3DMochis = [];
    this._front3DMochis = [];
    // 先极速探测 WebGL 可用性并立即亮起首帧飘雪圣诞树舞台（0 黑屏等待），异步秒载 Three.js 3D 引擎分包
    this.mochi3D = null;
    this.webglSupported = (() => {
      try {
        const c = document.createElement('canvas');
        return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
      } catch (_) {
        return false;
      }
    })();
    if (this.webglSupported) {
      import('./mochi-3d-renderer.js')
        .then(({ Mochi3DRenderer }) => {
          this.mochi3D = new Mochi3DRenderer();
          this.mochi3D.resize(this.width, this.height, this.dpr);
        })
        .catch((err) => {
          console.warn('[SpatialEngine] 3D 分包加载异常，降级为 2D 模式:', err);
          this.webglSupported = false;
        });
    }

    // 初始化尺寸、64 只全族实体、挂饰、画框与天气粒子
    this.handleResize();
    this.initEntities();
    this.initWeatherParticles(AppState.weather);
    this.bindEvents();
    this.bindBusEvents();

    // 启动 60fps 空间渲染主循环
    this.loop = this.loop.bind(this);
    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * 同步双全屏高分屏（上限 2x DPR）画布尺寸
   */
  handleResize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, window.innerWidth || 1280);
    this.height = Math.max(320, window.innerHeight || 800);
    this.cx = this.width * 0.5;
    this.cy = this.height * 0.486;
    this.stageScale = clamp(Math.min(this.width, this.height) / 722, 0.72, 1.74);

    for (const canvas of [this.stageCanvas, this.fxCanvas]) {
      if (!canvas) continue;
      canvas.width = Math.round(this.width * this.dpr);
      canvas.height = Math.round(this.height * this.dpr);
      canvas.style.width = `${this.width}px`;
      canvas.style.height = `${this.height}px`;
    }
    this.stageCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.fxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.mochi3D?.resize(this.width, this.height, this.dpr);
  }

  /**
   * 初始化 64 只《奶家族谱》全员软体实体、树体几何挂饰与 11 座悬浮发光画框
   */
  initEntities() {
    this.mochis = [];
    const initialCount = AppState.mochiCount || 64;
    for (let i = 0; i < initialCount; i++) {
      const sp = MOCHI_SPECIES[i % MOCHI_SPECIES.length];
      this.mochis.push(this.createMochiEntity(i, sp.id, false));
    }

    // 30 枚穿插树冠的精致几何挂饰（14 枚钻石棱晶吊坠 + 16 枚高光双色球）
    this.ornaments = [];
    for (let i = 0; i < 36; i++) {
      const kind = i % 3 === 0 ? 'snowflake' : i % 3 === 1 ? 'bauble' : 'diamond';
      this.ornaments.push({
        index: i,
        kind,
        x: (Math.random() - 0.5) * 220,
        y: (Math.random() - 0.5) * 320,
        z: (Math.random() - 0.5) * 220,
        tx: 0,
        ty: 0,
        tz: 0,
        phase: i * 1.17,
        size: kind === 'snowflake' ? 12 + (i % 3) * 2.0 : 10 + (i % 4) * 2.0
      });
    }

    // 15 件 3D 立体圣诞主题挂饰槽位（姜饼人、拐杖糖、金铃铛、圣诞礼盒、圣诞袜、松针花环；若用户上传图片则化作花环圆章）
    this.artworkFrames = Array.from({ length: 15 }, (_, i) => ({
      index: i,
      x: 0,
      y: 0,
      z: 0,
      tx: 0,
      ty: 0,
      tz: 0,
      phase: i * 0.92,
      focusBlend: 0,
      lastProj: null
    }));

    // 预选 12 只不同品种代表用于围炉夜话席位
    this.refreshHearthRepresentatives();

    // 计算初始形态目标坐标并直接就位
    this.updateFormationTargets(0, true);
  }

  /**
   * 创建单只软体奶家实体对象
   */
  createMochiEntity(index, speciesId, fromDispenser = false) {
    const validId = SPECIES_MAP[speciesId]
      ? speciesId
      : MOCHI_SPECIES[index % MOCHI_SPECIES.length].id;
    const displayId =
      AppState.activeSpeciesFilter !== 'all' && SPECIES_MAP[AppState.activeSpeciesFilter]
        ? AppState.activeSpeciesFilter
        : validId;

    // 若来自右侧物理挤出机，则出生点设在空间右上方挤出喷口并带向左上方抛射初速度
    const spawnX = fromDispenser ? 440 : (Math.random() - 0.5) * 160;
    const spawnY = fromDispenser ? 95 + (Math.random() - 0.5) * 40 : -200 + Math.random() * 400;
    const spawnZ = fromDispenser ? 140 + (Math.random() - 0.5) * 70 : (Math.random() - 0.5) * 160;

    return {
      uid: `mochi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
      index,
      speciesId: displayId,
      originalSpeciesId: validId,
      pendingSpeciesId: null,
      morphTimer: 0,

      // 三维空间位置、速度与形态目标位置
      x: spawnX,
      y: spawnY,
      z: spawnZ,
      vx: fromDispenser ? -420 - Math.random() * 140 : 0,
      vy: fromDispenser ? 240 + Math.random() * 110 : 0,
      vz: fromDispenser ? -90 + (Math.random() - 0.5) * 140 : 0,
      tx: 0,
      ty: 0,
      tz: 0,

      // 抛射入场与坍缩散落参数
      dispenseFlight: fromDispenser ? 0.62 : 0,
      collapseRadius: 55 + Math.random() * 215,
      collapseAngle: Math.random() * TAU,
      collapseRoll: (Math.random() - 0.5) * 0.85,

      // 软体流变与几何形变状态
      baseRadius: 27.2 + (index % 5) * 1.15,
      isRareFusion: false,
      squash: fromDispenser ? 0.36 : 0,
      squashVel: fromDispenser ? -7.5 : 0,
      phase: Math.random() * TAU,
      swayAngle: 0,
      swayVel: 0,

      // 强风吹脱树枝漫天飘飞物理属性（树梢与外层轻盈奶娃先起飞，成片随风吹走）
      windThreshold: 0.13 + (((index * 37) % 100) / 100) * 0.42,
      gustAirborne: false,
      gustHoldTimer: 0,
      gustRoll: 0,
      windLiftSeed: (Math.random() - 0.28) * 1.45,

      // 眨眼、受击惊讶、围炉捧杯与高亮感应
      blinkTimer: 1.2 + Math.random() * 4.8,
      blinkProgress: -1,
      surprisedTimer: fromDispenser ? 0.65 : 0,
      holdingCup: false,
      toastJumpOffset: 0,
      toastJumpVel: 0,
      highlight: fromDispenser ? 0.9 : 0,

      // 最近一帧屏幕投影缓存（供精准点击与手势碰撞拾取）
      screenX: 0,
      screenY: 0,
      screenRadius: 0,
      depth: 9999,
      visible: false
    };
  }

  /**
   * 遴选 12 只涵盖不同品种（优先包含奶茶绅士、西格玛奶娃、奶娃、小奶娃、奶狗等）的围炉圆桌代表
   */
  refreshHearthRepresentatives() {
    const preferredOrder = [
      'naicha',
      'sigma',
      'naiwa',
      'xiaonaiwa',
      'naigou',
      'naifen',
      'naishi',
      'dounai',
      'naitu',
      'naimao',
      'naiji',
      'naiyu'
    ];
    const picked = [];
    const usedIds = new Set();

    // 先按代表品种各挑一只
    for (const spId of preferredOrder) {
      const found = this.mochis.find(
        (m) => !usedIds.has(m.uid) && (m.speciesId === spId || m.originalSpeciesId === spId)
      );
      if (found) {
        picked.push(found.uid);
        usedIds.add(found.uid);
      }
      if (picked.length >= 12) break;
    }

    // 不足 12 只时从队列补齐
    for (const m of this.mochis) {
      if (picked.length >= 12) break;
      if (!usedIds.has(m.uid)) {
        picked.push(m.uid);
        usedIds.add(m.uid);
      }
    }

    this.hearthSeatMochiIds = picked;
  }

  /**
   * 根据当前五维空间形态（mode）× 三种排列阵型（arrangement）× 围炉状态解算全体 3D 目标坐标
   */
  updateFormationTargets(time = 0, snapImmediately = false) {
    const mode = AppState.mode || 'tree';
    const arrangement = AppState.arrangement || 'organic';
    const hearthActive = Boolean(AppState.hearthActive);
    const seatMap = new Map();
    if (hearthActive) {
      this.hearthSeatMochiIds.forEach((uid, seatIdx) => {
        seatMap.set(uid, seatIdx);
      });
    }

    const tempoFactor = (0.35 + (AppState.tempo / 100) * 0.95) * (this.reducedMotion ? 0.35 : 1);
    const total = Math.max(1, this.mochis.length);

    // 非围炉代表角色在队列中的紧凑序号
    let activeIdx = 0;
    const activeTotal = Math.max(1, total - seatMap.size);

    for (let i = 0; i < total; i++) {
      const m = this.mochis[i];
      m.index = i;

      // 若该成员正处于围炉夜话 12 席位中，排布于底部篝火圆桌（正面 +Z 留出第一人称主宾席）
      if (hearthActive && seatMap.has(m.uid)) {
        const seatIdx = seatMap.get(m.uid);
        // 分布在 [-150°, +150°] 的温暖圆弧席位上，半径 198，面向中央篝火
        const arcSpan = Math.PI * 1.66;
        const angle = -arcSpan * 0.5 + (seatIdx / 11) * arcSpan + Math.PI;
        const tableR = 198;
        m.tx = Math.sin(angle) * tableR;
        m.ty = -212 + m.toastJumpOffset;
        m.tz = -Math.cos(angle) * tableR;
        m.holdingCup = true;
        if (snapImmediately) {
          m.x = m.tx;
          m.y = m.ty;
          m.z = m.tz;
        }
        continue;
      }

      m.holdingCup = false;
      const k = activeIdx++;
      const u = activeTotal > 1 ? k / (activeTotal - 1) : 0.5;
      let tx = 0;
      let ty = 0;
      let tz = 0;

      if (mode === 'tree') {
        if (arrangement === 'tower') {
          // 叠罗汉高塔柱：围绕中央发光树芯筑起 8 根垂直叠罗汉软体高塔柱，随微风悬臂摇摆
          const numTowers = 8;
          const col = k % numTowers;
          const level = Math.floor(k / numTowers);
          const colAngle = (col / numTowers) * TAU + 0.22;
          const baseR = 182 + (col % 2) * 20;
          const towerSway =
            (AppState.breeze ? 1 : 0.25) *
            Math.pow(level + 1, 1.55) *
            (2.8 * Math.sin(time * 1.5 * tempoFactor + col * 0.9) + this.windForce * 6.5);

          tx = Math.cos(colAngle) * baseR + towerSway;
          ty = -210 + level * 41;
          tz = Math.sin(colAngle) * baseR + towerSway * 0.35;
        } else if (arrangement === 'grid') {
          // 对称矩阵：分 8 层精密等距圆锥环带排布
          const tiers = 8;
          const tier = Math.min(tiers - 1, Math.floor(u * tiers));
          const tierV = tier / (tiers - 1);
          // 计算该层容量与层内序号
          const startIdx = Math.floor((tier / tiers) * activeTotal);
          const endIdx = Math.max(startIdx + 1, Math.floor(((tier + 1) / tiers) * activeTotal));
          const slotInTier = k - startIdx;
          const countInTier = Math.max(1, endIdx - startIdx);
          const angle = (slotInTier / countInTier) * TAU + (tier % 2) * (Math.PI / countInTier);
          const radius = (1 - Math.pow(tierV, 0.88)) * 212 + 24;

          tx = Math.cos(angle) * radius;
          ty = -200 + tierV * 415;
          tz = Math.sin(angle) * radius;
        } else {
          // 经典黄金螺旋圆锥圣诞树（organic 有机悬挂）
          const hNorm = Math.pow(u, 0.92);
          const coneR = (1 - hNorm) * 222 + 20 + Math.sin(k * 1.9) * 8;
          const theta = k * GOLDEN_ANGLE;
          tx = Math.cos(theta) * coneR;
          ty = -205 + hNorm * 425;
          tz = Math.sin(theta) * coneR;
        }
      } else if (mode === 'heart') {
        // 饱满立体搏动的 3D 爱心参数曲面阵列
        const beat = 1 + (this.reducedMotion ? 0.012 : 0.042) * Math.pow(Math.max(0, Math.sin(time * 2.7 * tempoFactor)), 3);
        let tParam;
        let layerZ;
        if (arrangement === 'grid') {
          const rings = 4;
          const ring = k % rings;
          const idxInRing = Math.floor(k / rings);
          const ringCount = Math.max(1, Math.ceil(activeTotal / rings));
          tParam = (idxInRing / ringCount) * TAU;
          layerZ = ((ring / (rings - 1)) - 0.5) * 2;
        } else if (arrangement === 'tower') {
          const cols = 10;
          const col = k % cols;
          const row = Math.floor(k / cols);
          tParam = ((col + 0.5) / cols) * TAU;
          layerZ = ((row % 3) - 1) * 0.72;
        } else {
          tParam = k * GOLDEN_ANGLE;
          layerZ = Math.sin(k * 0.77) * 0.88;
        }

        const sinT = Math.sin(tParam);
        const hx = 16 * sinT * sinT * sinT;
        const hy =
          13 * Math.cos(tParam) -
          5 * Math.cos(2 * tParam) -
          2 * Math.cos(3 * tParam) -
          Math.cos(4 * tParam);
        // 内部填充系数使立体桃心内外饱满圆润
        const shell = arrangement === 'grid' ? 0.95 : 0.72 + 0.28 * ((k * 19) % 11) / 10;
        const thickness = 74 * Math.sqrt(Math.max(0.08, 1 - Math.abs(hx) / 18.5));

        tx = hx * 13.8 * shell * beat;
        ty = (hy * 13.4 * shell + 24) * beat;
        tz = layerZ * thickness * beat;
      } else if (mode === 'scatter') {
        // Mirror Lake 星夜镜湖：错落漂浮在 y = -182 动态同心涟漪镜湖水面上方
        if (arrangement === 'grid') {
          const cols = Math.ceil(Math.sqrt(activeTotal));
          const row = Math.floor(k / cols);
          const col = k % cols;
          const rows = Math.max(1, Math.ceil(activeTotal / cols));
          tx = ((col / Math.max(1, cols - 1)) - 0.5) * 480;
          tz = ((row / Math.max(1, rows - 1)) - 0.5) * 440;
          const dist = Math.hypot(tx, tz);
          ty = -152 + Math.sin(dist * 0.032 - time * 2.1 * tempoFactor) * 14;
        } else if (arrangement === 'tower') {
          const pillars = 7;
          const p = k % pillars;
          const lv = Math.floor(k / pillars);
          const ang = (p / pillars) * TAU + time * 0.08 * tempoFactor;
          const rad = 175;
          tx = Math.cos(ang) * rad;
          tz = Math.sin(ang) * rad;
          ty = -162 + lv * 37;
        } else {
          const r = 46 + Math.sqrt(u) * 265;
          const swimOffset = m.speciesId === 'naiyu' ? time * 0.45 * tempoFactor : time * 0.08 * tempoFactor;
          const theta = k * GOLDEN_ANGLE + swimOffset;
          tx = Math.cos(theta) * r;
          tz = Math.sin(theta) * r;
          const bob = Math.sin(r * 0.03 - time * 1.9 * tempoFactor + m.phase) * 16;
          ty = -152 + ((k % 4) * 18) + bob;
        }
      } else if (mode === 'nebula') {
        // Constellation 深空星图：三维星座聚落球壳
        if (arrangement === 'grid') {
          const side = Math.max(2, Math.ceil(Math.cbrt(activeTotal)));
          const gx = k % side;
          const gy = Math.floor(k / side) % side;
          const gz = Math.floor(k / (side * side));
          tx = ((gx / (side - 1)) - 0.5) * 390;
          ty = ((gy / (side - 1)) - 0.5) * 360;
          tz = ((gz / Math.max(1, side - 1)) - 0.5) * 360;
        } else {
          // 5 大星座星团分布
          const cluster = k % 5;
          const clusterCenters = [
            { x: -155, y: 110, z: -70 },
            { x: 165, y: 95, z: 65 },
            { x: -135, y: -95, z: 110 },
            { x: 145, y: -105, z: -95 },
            { x: 0, y: 15, z: 15 }
          ];
          const center = clusterCenters[cluster];
          const localIdx = Math.floor(k / 5);
          const phi = Math.acos(1 - 2 * (((localIdx * 0.618034) % 1 + 1) % 1));
          const theta = localIdx * GOLDEN_ANGLE * 2.1;
          const spread = arrangement === 'tower' ? 68 : 118 + (localIdx % 3) * 28;

          tx = center.x + Math.sin(phi) * Math.cos(theta) * spread;
          ty = center.y + Math.cos(phi) * spread * (arrangement === 'tower' ? 1.65 : 1) + Math.sin(time * 0.9 * tempoFactor + k) * 9;
          tz = center.z + Math.sin(phi) * Math.sin(theta) * spread;
        }
      } else if (mode === 'vortex') {
        // Orbit 双环星轨：沿两条大倾角（+33° 与 -35°）交叉椭圆行星轨道匀速环绕中央星核公转
        const ringIndex = k % 2;
        const idxInRing = Math.floor(k / 2);
        const countInRing = Math.max(1, Math.ceil(activeTotal / 2));
        const orbitSpeed = (ringIndex === 0 ? 0.36 : -0.31) * tempoFactor;
        const baseTheta = (idxInRing / countInRing) * TAU + time * orbitSpeed;

        const rx = ringIndex === 0 ? 295 : 265;
        const rz = ringIndex === 0 ? 235 : 215;
        const tilt = ringIndex === 0 ? 0.58 : -0.62;
        const yawRot = ringIndex === 0 ? 0.32 : -0.46;

        // 椭圆平面坐标
        let ox = Math.cos(baseTheta) * rx;
        let oy =
          arrangement === 'tower'
            ? ((idxInRing % 3) - 1) * 32
            : arrangement === 'grid'
              ? 0
              : Math.sin(baseTheta * 3 + k) * 16;
        let oz = Math.sin(baseTheta) * rz;

        // 倾角旋转
        const yTilted = oy * Math.cos(tilt) - oz * Math.sin(tilt);
        const zTilted = oy * Math.sin(tilt) + oz * Math.cos(tilt);

        tx = ox * Math.cos(yawRot) + zTilted * Math.sin(yawRot);
        ty = yTilted;
        tz = -ox * Math.sin(yawRot) + zTilted * Math.cos(yawRot);
      }

      // 握拳聚能星爆蓄力收缩效果（向舞台星核微缩聚能并高频颤动）
      if (this.burstCharge > 0.005) {
        const shrink = 1 - this.burstCharge * 0.48;
        const jitter = this.burstCharge * 5.5;
        tx = tx * shrink + Math.sin(time * 42 + i * 3.1) * jitter;
        ty = ty * shrink + Math.cos(time * 46 + i * 2.7) * jitter;
        tz = tz * shrink + Math.sin(time * 39 + i * 4.3) * jitter;
      }

      m.tx = tx;
      m.ty = ty;
      m.tz = tz;

      if (snapImmediately) {
        m.x = tx;
        m.y = ty;
        m.z = tz;
      }
    }

    // 同步解算 30 枚挂饰目标位置
    for (let i = 0; i < this.ornaments.length; i++) {
      const orn = this.ornaments[i];
      const u = (i + 0.5) / this.ornaments.length;
      if (mode === 'tree') {
        const h = Math.pow(u, 0.88);
        const r = (1 - h) * 234 + 26;
        const ang = i * GOLDEN_ANGLE * 1.7 + 0.9;
        orn.tx = Math.cos(ang) * r;
        orn.ty = -195 + h * 415;
        orn.tz = Math.sin(ang) * r;
      } else if (mode === 'heart') {
        const t = u * TAU;
        const st = Math.sin(t);
        orn.tx = 16 * st * st * st * 14.8;
        orn.ty = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 14.2 + 24;
        orn.tz = Math.sin(i * 1.7) * 45;
      } else if (mode === 'scatter') {
        const ang = u * TAU + time * 0.05 * tempoFactor;
        const r = 110 + (i % 5) * 42;
        orn.tx = Math.cos(ang) * r;
        orn.ty = 35 + (i % 4) * 38 + Math.sin(time * 1.3 + i) * 10;
        orn.tz = Math.sin(ang) * r;
      } else if (mode === 'nebula') {
        const ang = i * GOLDEN_ANGLE;
        const r = 160 + (i % 4) * 52;
        orn.tx = Math.cos(ang) * r;
        orn.ty = (u - 0.5) * 360;
        orn.tz = Math.sin(ang) * r;
      } else {
        const ang = u * TAU - time * 0.24 * tempoFactor;
        const r = 335;
        orn.tx = Math.cos(ang) * r;
        orn.ty = Math.sin(ang) * 95;
        orn.tz = Math.sin(ang) * r * 0.76;
      }

      if (this.burstCharge > 0.005) {
        const s = 1 - this.burstCharge * 0.45;
        orn.tx *= s;
        orn.ty *= s;
        orn.tz *= s;
      }

      if (snapImmediately) {
        orn.x = orn.tx;
        orn.y = orn.ty;
        orn.z = orn.tz;
      }
    }

    // 同步解算 11 座 3D 悬浮发光画框目标位置
    for (let i = 0; i < this.artworkFrames.length; i++) {
      const frame = this.artworkFrames[i];
      const u = (i + 0.5) / this.artworkFrames.length;
      if (mode === 'tree') {
        const h = 0.1 + u * 0.78;
        const r = (1 - h) * 248 + 44;
        const ang = i * GOLDEN_ANGLE * 2.2 + 0.45;
        frame.tx = Math.cos(ang) * r;
        frame.ty = -175 + h * 370;
        frame.tz = Math.sin(ang) * r;
      } else if (mode === 'scatter') {
        // 星夜镜湖上方悬停画廊弧阵
        const ang = (u - 0.5) * Math.PI * 1.5 + time * 0.04 * tempoFactor;
        const r = 250;
        frame.tx = Math.sin(ang) * r;
        frame.ty = 55 + (i % 3) * 44 + Math.sin(time * 1.2 + i) * 8;
        frame.tz = -Math.cos(ang) * r * 0.65;
      } else if (mode === 'heart') {
        const t = u * TAU;
        const st = Math.sin(t);
        frame.tx = 16 * st * st * st * 15.6;
        frame.ty = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 15.0 + 24;
        frame.tz = (i % 2 === 0 ? 1 : -1) * 68;
      } else if (mode === 'nebula') {
        const ang = i * GOLDEN_ANGLE * 1.5;
        const r = 230 + (i % 2) * 50;
        frame.tx = Math.cos(ang) * r;
        frame.ty = (u - 0.5) * 290;
        frame.tz = Math.sin(ang) * r;
      } else {
        const ang = u * TAU + time * 0.19 * tempoFactor;
        frame.tx = Math.cos(ang) * 345;
        frame.ty = Math.sin(ang * 2) * 75;
        frame.tz = Math.sin(ang) * 285;
      }

      if (snapImmediately) {
        frame.x = frame.tx;
        frame.y = frame.ty;
        frame.z = frame.tz;
      }
    }
  }

  /**
   * 初始化或切换 4 种前景粒子天气（#fxCanvas）
   * 0: 静谧初雪 | 1: 琥珀微尘 | 2: 森之萤火虫 | 3: 凛冬暴雪
   */
  initWeatherParticles(weatherType = 0) {
    const counts = [105, 92, 64, 195];
    const count = counts[weatherType] || 100;
    this.weatherParticles = Array.from({ length: count }, (_, i) =>
      this.spawnWeatherParticle(weatherType, true, i)
    );
  }

  /**
   * 生成单颗天气粒子
   */
  spawnWeatherParticle(weatherType, randomScreen = true, seed = 0) {
    const w = this.width;
    const h = this.height;
    if (weatherType === 1) {
      // 琥珀微尘
      return {
        type: 1,
        x: Math.random() * w,
        y: randomScreen ? Math.random() * h : h + 15,
        vx: (Math.random() - 0.5) * 18,
        vy: -12 - Math.random() * 24,
        size: 1.2 + Math.random() * 2.6,
        alpha: 0.25 + Math.random() * 0.55,
        phase: Math.random() * TAU
      };
    }
    if (weatherType === 2) {
      // 森之萤火虫
      return {
        type: 2,
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 32,
        vy: (Math.random() - 0.5) * 26,
        size: 2.2 + Math.random() * 2.8,
        alpha: 0.3 + Math.random() * 0.65,
        phase: Math.random() * TAU,
        warm: seed % 3 !== 0
      };
    }
    if (weatherType === 3) {
      // 凛冬暴雪
      return {
        type: 3,
        x: Math.random() * (w + 240) - 120,
        y: randomScreen ? Math.random() * h : -20 - Math.random() * 60,
        vx: 150 + Math.random() * 190,
        vy: 230 + Math.random() * 220,
        size: 1.5 + Math.random() * 3.2,
        alpha: 0.35 + Math.random() * 0.55,
        phase: Math.random() * TAU
      };
    }
    // 默认 0: 静谧初雪
    return {
      type: 0,
      x: Math.random() * w,
      y: randomScreen ? Math.random() * h : -15,
      vx: (Math.random() - 0.5) * 22,
      vy: 28 + Math.random() * 44,
      size: 1.4 + Math.random() * 3.1,
      alpha: 0.32 + Math.random() * 0.56,
      phase: Math.random() * TAU
    };
  }

  /**
   * 绑定画布鼠标、触屏拖拽旋转、滚轮缩放与点击拾取事件
   */
  bindEvents() {
    window.addEventListener('resize', () => this.handleResize());

    const cv = this.stageCanvas;
    if (!cv) return;
    cv.style.touchAction = 'none';
    cv.style.cursor = 'grab';

    cv.addEventListener('pointerdown', (e) => {
      this.audio?.unlock?.();
      this.pointer.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.pointer.activeTouches.size === 2) {
        const pts = [...this.pointer.activeTouches.values()];
        this.pointer.lastPinchSpan = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.pointer.moved = true;
        return;
      }

      this.pointer.isDown = true;
      this.pointer.pointerId = e.pointerId;
      this.pointer.downX = e.clientX;
      this.pointer.downY = e.clientY;
      this.pointer.lastX = e.clientX;
      this.pointer.lastY = e.clientY;
      this.pointer.downTime = performance.now();
      this.pointer.moved = false;
      cv.style.cursor = 'grabbing';
      try {
        cv.setPointerCapture(e.pointerId);
      } catch (_) {
        // 忽略合成测试事件未绑定活跃 pointerId 的情况
      }
    });

    cv.addEventListener('pointermove', (e) => {
      const rect = cv.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      this.pointer.hoverX = lx;
      this.pointer.hoverY = ly;

      if (this.pointer.activeTouches.has(e.pointerId)) {
        this.pointer.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // 双指触屏缩放
      if (this.pointer.activeTouches.size === 2) {
        const pts = [...this.pointer.activeTouches.values()];
        const span = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.pointer.lastPinchSpan > 10) {
          const delta = (this.pointer.lastPinchSpan - span) * 2.1;
          this.camera.targetZoomOffset = clamp(this.camera.targetZoomOffset + delta, -360, 480);
        }
        this.pointer.lastPinchSpan = span;
        return;
      }

      if (!this.pointer.isDown || e.pointerId !== this.pointer.pointerId) {
        this.updateHoverCursor(lx, ly);
        return;
      }

      const dx = e.clientX - this.pointer.lastX;
      const dy = e.clientY - this.pointer.lastY;
      this.pointer.lastX = e.clientX;
      this.pointer.lastY = e.clientY;

      if (Math.hypot(e.clientX - this.pointer.downX, e.clientY - this.pointer.downY) > 6) {
        this.pointer.moved = true;
      }

      if (this.pointer.moved) {
        this.applyOrbitDelta(dx, dy);
      }
    });

    const endPointer = (e) => {
      this.pointer.activeTouches.delete(e.pointerId);
      if (e.pointerId !== this.pointer.pointerId) return;

      const elapsed = performance.now() - this.pointer.downTime;
      const wasClick = !this.pointer.moved && elapsed < 420;
      this.pointer.isDown = false;
      this.pointer.pointerId = null;

      const rect = cv.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      this.updateHoverCursor(lx, ly);

      if (wasClick) {
        this.handleStageTap(lx, ly);
      }
    };

    cv.addEventListener('pointerup', endPointer);
    cv.addEventListener('pointercancel', endPointer);
    cv.addEventListener('pointerleave', () => {
      this.pointer.hoverX = -9999;
      this.pointer.hoverY = -9999;
    });

    // 滚轮丝滑缩放相机距离
    cv.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const step = clamp(e.deltaY, -120, 120) * 0.92;
        this.camera.targetZoomOffset = clamp(this.camera.targetZoomOffset + step, -360, 480);
      },
      { passive: false }
    );
  }

  /**
   * 驱动轨道相机或第一人称机位平滑旋转
   */
  applyOrbitDelta(dx, dy) {
    if (AppState.firstPerson) {
      this.camera.fpYaw += dx * 0.0052;
      this.camera.fpPitch = clamp(this.camera.fpPitch - dy * 0.0042, -0.45, 0.72);
      this.camera.fpYawVel = dx * 0.0022;
      this.camera.fpPitchVel = -dy * 0.0016;
    } else {
      this.camera.yaw -= dx * 0.0058;
      this.camera.pitch = clamp(this.camera.pitch + dy * 0.0044, -0.62, 0.75);
      this.camera.yawVel = -dx * 0.0026;
      this.camera.pitchVel = dy * 0.0018;
    }
  }

  /**
   * 鼠标悬停命中检测与手型光标更新
   */
  updateHoverCursor(lx, ly) {
    if (this.pointer.isDown) return;
    const hitMochi = this.pickMochiAt(lx, ly);
    const hitFrame = !hitMochi ? this.pickArtworkFrameAt(lx, ly) : null;
    this.stageCanvas.style.cursor = hitMochi || hitFrame ? 'pointer' : 'grab';
  }

  /**
   * 拾取屏幕坐标下最靠前的奶家角色
   */
  pickMochiAt(lx, ly) {
    let best = null;
    let bestDepth = Infinity;
    for (const m of this.mochis) {
      if (!m.visible) continue;
      const hitR = Math.max(14, m.screenRadius * 1.08);
      const d = Math.hypot(lx - m.screenX, ly - m.screenY);
      if (d <= hitR && m.depth < bestDepth) {
        best = m;
        bestDepth = m.depth;
      }
    }
    return best;
  }

  /**
   * 拾取屏幕坐标下最靠前的 3D 悬浮画框
   */
  pickArtworkFrameAt(lx, ly) {
    let best = null;
    let bestDepth = Infinity;
    for (const frame of this.artworkFrames) {
      const p = frame.lastProj;
      if (!p || !p.visible) continue;
      if (
        Math.abs(lx - p.sx) <= p.halfW * 1.08 &&
        Math.abs(ly - p.sy) <= p.halfH * 1.08 &&
        p.depth < bestDepth
      ) {
        best = frame;
        bestDepth = p.depth;
      }
    }
    return best;
  }

  /**
   * 处理点击舞台：命中奶娃 Q 弹受击挤压、命中画框放大检视、或收起已放大画框
   */
  handleStageTap(lx, ly) {
    // 优先检测是否点击在已放大的画框或其它画框上
    const hitFrame = this.pickArtworkFrameAt(lx, ly);
    if (this.focusedArtworkIndex !== -1) {
      if (hitFrame && hitFrame.index !== this.focusedArtworkIndex) {
        this.focusedArtworkIndex = hitFrame.index;
        this.audio?.playSquish?.(1.32, 0.5);
      } else {
        this.focusedArtworkIndex = -1;
      }
      return;
    }

    // 检测是否戳中单只奶家成员
    const hitMochi = this.pickMochiAt(lx, ly);
    if (hitMochi) {
      const sp = SPECIES_MAP[hitMochi.speciesId] || MOCHI_SPECIES[0];
      hitMochi.squash = -0.34;
      hitMochi.squashVel = -13.5 * (sp.bounceScale || 1);
      hitMochi.vy += 88;
      hitMochi.surprisedTimer = 0.62;
      hitMochi.highlight = 1.0;
      this.audio?.playSquish?.(sp.pitch, 0.92);
      const spokenLine = this.audio?.playTapVoice?.(hitMochi.speciesId, sp.pitch);
      if (spokenLine) {
        this.mochiBubbles = this.mochiBubbles.filter((b) => b.mochi !== hitMochi);
        this.mochiBubbles.push({
          mochi: hitMochi,
          text: spokenLine,
          accent: '#C99A2E',
          life: 0,
          maxLife: 1.95
        });
      }

      // 在戳中位置溅出精致赭金微星芒
      this.spawnStarBurst2D(hitMochi.screenX, hitMochi.screenY, 7, false);

      // 若处于星夜镜湖模式则在水面激起一圈涟漪
      if (AppState.mode === 'scatter') {
        this.lakeRipples.push({
          x: hitMochi.x,
          z: hitMochi.z,
          radius: 12,
          maxRadius: 175,
          alpha: 0.72
        });
      }
      return;
    }

    // 检测是否点击树上 3D 圣诞主题大挂饰触发星尘欢庆与放大欣赏
    if (hitFrame) {
      this.focusedArtworkIndex = hitFrame.index;
      this.audio?.playToastChime?.();
      if (hitFrame.lastProj) {
        this.spawnStarBurst2D(hitFrame.lastProj.sx, hitFrame.lastProj.sy, 10, true);
      }
      const xmasNames = [
        { zh: '香甜姜饼人挂饰 · 再次点击归位', en: 'GINGERBREAD ORNAMENT · TAP TO RETURN' },
        { zh: '红白拐杖糖挂饰 · 洒下甜蜜星尘', en: 'CANDY CANE ORNAMENT · TAP TO RETURN' },
        { zh: '叮铃铃～摇响了鎏金冬青圣诞铃铛', en: 'GOLDEN JINGLE BELL · TAP TO RETURN' },
        { zh: '圣诞丝带惊喜礼盒 · 再次点击归位', en: 'HOLIDAY GIFT BOX · TAP TO RETURN' },
        { zh: '雪绒圣诞红短袜 · 装满冬夜好运', en: 'CHRISTMAS STOCKING · TAP TO RETURN' },
        { zh: '翠绿松针圣诞花环 · 再次点击归位', en: 'CHRISTMAS HOLLY WREATH · TAP TO RETURN' }
      ];
      const msg = xmasNames[hitFrame.index % xmasNames.length];
      Bus.emit('toast:show', {
        zh: msg.zh,
        en: msg.en,
        accent: false
      });
      Bus.emit('artwork:select', { index: hitFrame.index });
    }
  }

  /**
   * 绑定全部 Bus 事件契约
   */
  bindBusEvents() {
    // 1. 响应全局状态变化
    Bus.on('state:change', ({ key, value }) => {
      if (key === 'weather') {
        this.initWeatherParticles(value);
      } else if (key === 'mode') {
        this.focusedArtworkIndex = -1;
        // 形态切换时赋予全体柔和流变脉冲
        for (const m of this.mochis) {
          m.squashVel += (Math.random() - 0.3) * 4.5;
        }
        if (value === 'scatter' && this.lakeRipples.length < 3) {
          this.lakeRipples.push({ x: 0, z: 0, radius: 18, maxRadius: 290, alpha: 0.65 });
        }
      } else if (key === 'arrangement') {
        for (const m of this.mochis) {
          m.squashVel -= 3.8;
        }
      } else if (key === 'hearthActive') {
        this.applyHearthState(Boolean(value));
      } else if (key === 'collapsed') {
        this.applyCollapseImpulse(Boolean(value));
      } else if (key === 'activeSpeciesFilter') {
        this.applySpeciesFilter(value);
      }
    });

    // 2. 物理挤出机 / 大拇指空投大军喷射新成员
    Bus.on('mochi:dispense', ({ count = 1, speciesId = null, multiStream = false, withComments = false, combo = 1 } = {}) => {
      this.dispense(count, speciesId, { multiStream, withComments, combo });
    });

    // 2b. 独立触发流光神评弹幕与头顶对白气泡雨
    Bus.on('comments:burst', (payload = {}) => {
      this.spawnCommentBarrage(payload);
    });

    // 2c. 摇滚手势触发全树幻彩蹦迪狂欢节拍
    Bus.on('stage:disco', () => {
      this.triggerDiscoParty();
    });

    // 3. 族谱品种全局滤镜切换
    Bus.on('mochi:speciesFilter', ({ speciesId = 'all' } = {}) => {
      setState('activeSpeciesFilter', speciesId);
      this.applySpeciesFilter(speciesId);
    });

    // 4. 双员贴贴融合奇遇
    Bus.on('mochi:fuse', () => {
      this.triggerFusion();
    });

    // 5. 谐波律动波浪
    Bus.on('stage:wave', ({ intensity = 1.0 } = {}) => {
      this.triggerHarmonicWave(intensity);
    });

    // 6. 重力坍缩与归位
    Bus.on('stage:collapse', (payload = {}) => {
      const next =
        typeof payload.collapsed === 'boolean' ? payload.collapsed : !AppState.collapsed;
      if (AppState.collapsed === next) {
        this.applyCollapseImpulse(next);
      } else {
        setState('collapsed', next);
      }
    });

    // 7. 围炉夜话聚会、举杯干杯庆祝与第一人称视角切换
    Bus.on('stage:gather', (payload = {}) => {
      const next =
        typeof payload.active === 'boolean' ? payload.active : !AppState.hearthActive;
      if (AppState.hearthActive === next) {
        this.applyHearthState(next);
      } else {
        setState('hearthActive', next);
      }
    });

    Bus.on('stage:toast', () => {
      this.triggerHearthToast();
    });

    Bus.on('stage:firstPerson', (payload = {}) => {
      const next =
        typeof payload.active === 'boolean' ? payload.active : !AppState.firstPerson;
      if (next && !AppState.hearthActive) {
        setState('hearthActive', true);
      }
      setState('firstPerson', next);
      if (next) {
        this.camera.fpYaw = 0;
        this.camera.fpPitch = 0.05;
      }
    });

    // 8. 摄像头隔空手势与麦克风吹气体感事件
    Bus.on('gesture:orbit', ({ dx = 0, dy = 0 } = {}) => {
      // 兼容归一化位移或像素级位移
      const scaleX = Math.abs(dx) <= 1.2 ? dx * 310 : dx;
      const scaleY = Math.abs(dy) <= 1.2 ? dy * 240 : dy;
      this.applyOrbitDelta(scaleX, scaleY);
    });

    Bus.on('gesture:zoom', ({ delta = 0 } = {}) => {
      // 手掌靠近摄像头时 delta > 0，对应推近微距镜头（减小相机距离）
      const step = Math.abs(delta) <= 2 ? -delta * 240 : delta;
      this.camera.targetZoomOffset = clamp(this.camera.targetZoomOffset + step, -360, 480);
    });

    Bus.on('gesture:pointer', ({ nx = 0.5, ny = 0.5, active = false, pinching = false } = {}) => {
      this.handleGesturePointer({ nx, ny, active, pinching });
    });

    Bus.on('gesture:burst', ({ charging = false, release = false } = {}) => {
      if (charging) {
        this.targetBurstCharge = 1.0;
      }
      if (release) {
        this.targetBurstCharge = 0;
        this.burstCharge = 0;
        this.triggerSupernovaRelease();
      }
      if (!charging && !release) {
        this.targetBurstCharge = 0;
      }
    });

    Bus.on('wind:impulse', ({ strength = 0 } = {}) => {
      const val = clamp(Number(strength) || 0, 0, 2.2);
      this.windTarget = Math.max(this.windTarget, val * 2.15);
      this.audio?.playWindVoice?.(this.windTarget);
    });

    // 当某个新切换角色的 3D 模型刚刚加载完成时，强制同步当前筛选角色并赋予 Q 弹变身脉冲
    Bus.on('models3d:thumbReady', ({ speciesId } = {}) => {
      if (!speciesId) return;
      const curFilter = AppState.activeSpeciesFilter;
      for (const m of this.mochis) {
        if (curFilter === speciesId && m.speciesId !== speciesId) {
          m.speciesId = speciesId;
          m.pendingSpeciesId = null;
        } else if (curFilter === 'all' && m.originalSpeciesId === speciesId && m.speciesId !== speciesId) {
          m.speciesId = speciesId;
          m.pendingSpeciesId = null;
        }
        if (m.speciesId === speciesId || m.pendingSpeciesId === speciesId) {
          m.squash = -0.24;
          m.squashVel = 11.0;
          m.highlight = 0.7;
        }
      }
    });

    // 首屏真 3D 奶娃模型刚加载完毕瞬间，赋予全树一次灵动 Q 弹绽放入场脉冲
    Bus.on('models3d:primaryReady', () => {
      for (const m of this.mochis) {
        m.squash = -0.24;
        m.squashVel = 11.2;
        m.highlight = 0.55;
      }
    });

    // 支持按住界面「吹风」键或空格键直接掀起持续强风
    Bus.on('wind:manual', ({ strength = 0 } = {}) => {
      this.manualGust = clamp(Number(strength) || 0, 0, 2.2);
      if (this.manualGust > 0) {
        this.windTarget = Math.max(this.windTarget, this.manualGust);
        this.audio?.playWindVoice?.(this.windTarget);
      }
    });
  }

  /**
   * 公开方法：从挤出机或四面八方高空航线飞入新奶家成员，支持大规模点赞空投与实时神评弹幕
   */
  dispense(count = 1, speciesId = null, opts = {}) {
    const { multiStream = false, withComments = false, combo = 1 } = opts;
    const safeCount = clamp(Math.round(count) || 1, 1, 32);
    const maxLimit = 280;

    // 若已达 280 只上限且为手势互动召唤，循环淘汰最早入场的普通非围炉个体，确保新大军永远能震撼飞入！
    if (this.mochis.length + safeCount > maxLimit) {
      const overflow = this.mochis.length + safeCount - maxLimit;
      let removed = 0;
      for (let i = 0; i < this.mochis.length && removed < overflow; i++) {
        if (!this.mochis[i].holdingCup && !this.mochis[i].isRareFusion) {
          this.mochis.splice(i, 1);
          i--;
          removed++;
        }
      }
      // 重新编排索引以确保阵型平滑
      for (let i = 0; i < this.mochis.length; i++) {
        this.mochis[i].index = i;
      }
    }

    const actualAdd = Math.min(safeCount, Math.max(0, maxLimit - this.mochis.length));
    if (actualAdd <= 0) {
      if (withComments) {
        this.spawnCommentBarrage({ theme: 'thumb', newlySpawned: [], combo });
      }
      return;
    }

    let lastPitch = 1.0;
    const newlySpawned = [];

    for (let c = 0; c < actualAdd; c++) {
      let chosenId = speciesId;
      if (!chosenId || chosenId === 'random' || !SPECIES_MAP[chosenId]) {
        if (multiStream && c % 3 !== 0) {
          // 大拇指狂欢飞入时混入丰富多彩的家族人气角色前来助阵，热闹非凡！
          const randSp = MOCHI_SPECIES[Math.floor(Math.random() * MOCHI_SPECIES.length)];
          chosenId = randSp.id;
        } else if (AppState.dispenseSpecies && AppState.dispenseSpecies !== 'random' && SPECIES_MAP[AppState.dispenseSpecies]) {
          chosenId = AppState.dispenseSpecies;
        } else {
          const randSp = MOCHI_SPECIES[Math.floor(Math.random() * MOCHI_SPECIES.length)];
          chosenId = randSp.id;
        }
      }

      const entity = this.createMochiEntity(this.mochis.length, chosenId, true);

      if (multiStream) {
        // 四路立体高空彩虹航线（左上、右上、左中翼、右中翼），错开入场弧度与飞行时长
        const lane = c % 4;
        const waveTier = Math.floor(c / 4);
        const fromLeft = lane === 0 || lane === 2;
        const highAlt = lane === 0 || lane === 1;
        const dirSign = fromLeft ? -1 : 1;

        entity.x = dirSign * (470 + waveTier * 55 + Math.random() * 45);
        entity.y = (highAlt ? 185 : -15) + (Math.random() - 0.5) * 90;
        entity.z = 135 + ((c % 5) - 2) * 48;

        entity.vx = -dirSign * (440 + waveTier * 38 + Math.random() * 95);
        entity.vy = (highAlt ? 165 : 295) + Math.random() * 90;
        entity.vz = -80 + (Math.random() - 0.5) * 150;
        entity.dispenseFlight = 0.68 + waveTier * 0.08;
      } else {
        // 右侧挤出机单侧喷泉弧线
        entity.vx -= c * 36;
        entity.vy += (c % 3) * 45;
        entity.vz += ((c % 5) - 2) * 35;
      }

      this.mochis.push(entity);
      newlySpawned.push(entity);
      lastPitch = SPECIES_MAP[entity.speciesId]?.pitch || 1.0;
    }

    // 立即刷新一次目标位，让新飞入的奶娃精准奔向各自树冠挂点
    this.updateFormationTargets(0, false);
    setState('mochiCount', this.mochis.length);
    this.audio?.playDispense?.(lastPitch);

    if (multiStream) {
      // 左右双翼同时绽放璀璨星尘礼花与扩散金色光环
      this.spawnStarBurst2D(this.width * 0.14, this.height * 0.36, 12, true);
      this.spawnStarBurst2D(this.width * 0.86, this.height * 0.36, 12, true);
      this.fxRings.push({
        x: this.cx,
        y: this.cy,
        radius: 36,
        maxRadius: Math.min(this.width, this.height) * 0.44,
        alpha: 0.75,
        color: '#E2B23E',
        heart: false
      });
    } else {
      this.spawnStarBurst2D(this.width - 78, this.height * 0.46, 8, false);
    }

    if (withComments) {
      this.spawnCommentBarrage({ theme: 'thumb', newlySpawned, combo });
    }
  }

  /**
   * 发射高颜值流光神评弹幕雨 + 奶娃头顶实时追随对白小气泡
   */
  spawnCommentBarrage({ theme = 'thumb', newlySpawned = [], combo = 1, count = 0 } = {}) {
    const pool = COMMENT_BARRAGE_POOLS[theme] || COMMENT_BARRAGE_POOLS.thumb;
    const totalBarrage = count > 0 ? count : clamp(7 + combo * 2, 8, 13);
    const lanes = 7;
    const accentPalette = ['#E2B23E', '#E8431F', '#52B788', '#80A9CA'];

    // 1. 生成横向滑翔的流光神评弹幕条（分 7 条垂直错位轨道，防止文字重叠）
    for (let i = 0; i < totalBarrage; i++) {
      const item = pool[(this._commentCursor + i) % pool.length];
      const laneIdx = (this._commentCursor + i * 2) % lanes;
      const yNorm = 0.14 + (laneIdx / (lanes - 1)) * 0.54 + (Math.random() - 0.5) * 0.025;
      const fromRight = i % 5 !== 3; // 主流自右向左滑入，穿插少量反向流光更有层次
      const staggerPx = Math.floor(i / 2) * 185 + (i % 2) * 75 + Math.random() * 45;
      const speed = (this.reducedMotion ? 85 : 138 + (i % 4) * 24) * (fromRight ? -1 : 1);

      const badgeText =
        combo > 1 && i < 2 ? `COMBO ×${combo}` : item.badge || 'LIKE +1';

      this.floatingComments.push({
        user: item.user,
        text: item.text,
        badge: badgeText,
        accent: combo > 1 && i === 0 ? '#E8431F' : accentPalette[(i + laneIdx) % accentPalette.length],
        x: fromRight ? this.width + 30 + staggerPx : -340 - staggerPx,
        y: clamp(yNorm * this.height, 74, this.height - 130),
        vx: speed,
        life: 0,
        maxLife: 8.5,
        alpha: 0
      });
    }
    this._commentCursor = (this._commentCursor + totalBarrage) % pool.length;

    // 限制同屏弹幕上限保障 60fps 极致丝滑
    if (this.floatingComments.length > 26) {
      this.floatingComments.splice(0, this.floatingComments.length - 26);
    }

    // 2. 给刚刚飞入的新奶娃代表 + 树上前排活跃奶娃挂上头顶实时追随对白气泡！
    const bubbleTargets = [];
    const stepNew = Math.max(1, Math.floor(newlySpawned.length / 4));
    for (let i = 0; i < newlySpawned.length && bubbleTargets.length < 4; i += stepNew) {
      bubbleTargets.push(newlySpawned[i]);
    }

    // 再从树上正面可见的奶娃中挑 3 只一起互动冒气泡回赞
    const frontMochis = this.mochis.filter(
      (m) => m.dispenseFlight <= 0 && m.z > 20 && !bubbleTargets.includes(m)
    );
    for (let k = 0; k < 3 && frontMochis.length > 0; k++) {
      const pick = frontMochis[Math.floor(Math.random() * frontMochis.length)];
      if (pick && !bubbleTargets.includes(pick)) {
        bubbleTargets.push(pick);
        pick.squashVel -= 9.5;
        pick.highlight = 0.95;
      }
    }

    const accentColors = ['#E8431F', '#C99A2E', '#2E8B67', '#193564'];
    bubbleTargets.forEach((target, idx) => {
      const quip = MOCHI_HEAD_QUIPS[(this._commentCursor + idx * 3) % MOCHI_HEAD_QUIPS.length];
      // 移除该实体旧气泡避免叠字
      this.mochiBubbles = this.mochiBubbles.filter((b) => b.mochi !== target);
      this.mochiBubbles.push({
        mochi: target,
        text: quip,
        accent: accentColors[idx % accentColors.length],
        life: -idx * 0.12, // 错峰 Q 弹冒出
        maxLife: 3.35
      });
    });

    if (this.mochiBubbles.length > 12) {
      this.mochiBubbles.splice(0, this.mochiBubbles.length - 12);
    }
  }

  /**
   * 摇滚手势专属：触发 4.2 秒全树极光幻彩蹦迪派对（切换色板 + 节拍摇摆 + 音符彩屑雨 + 蹦迪弹幕）
   */
  triggerDiscoParty() {
    this.discoTimer = 4.2;
    const nextPalette = (AppState.paletteIndex + 1) % PALETTES.length;
    setState('paletteIndex', nextPalette);
    this.triggerHarmonicWave(1.22);

    // 在树冠四周喷洒欢庆音符与几何彩屑
    for (let k = 0; k < 3; k++) {
      const bx = this.cx + (k - 1) * 145;
      const by = this.cy - 60 + (k % 2) * 70;
      this.spawnStarBurst2D(bx, by, 12, true);
      for (let n = 0; n < 5; n++) {
        this.fxBursts.push({
          kind: 'note',
          x: bx + (Math.random() - 0.5) * 60,
          y: by + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 190,
          vy: -130 - Math.random() * 140,
          gravity: 120,
          rot: (Math.random() - 0.5) * 0.4,
          rotVel: (Math.random() - 0.5) * 1.4,
          size: 8 + Math.random() * 4,
          color: n % 2 === 0 ? '#E2B23E' : '#E8431F',
          life: 0,
          maxLife: 1.6 + Math.random() * 0.7
        });
      }
    }

    this.spawnCommentBarrage({ theme: 'disco', count: 5 });
  }

  /**
   * 全场角色品种优雅波浪变身或恢复 16 种全族混排
   */
  applySpeciesFilter(speciesId = 'all') {
    const isAll = !speciesId || speciesId === 'all' || !SPECIES_MAP[speciesId];
    const total = this.mochis.length;
    for (let i = 0; i < total; i++) {
      const m = this.mochis[i];
      const targetId = isAll ? m.originalSpeciesId : speciesId;
      // 自下而上赋予 0.02 ~ 0.44s 波浪变身延迟
      m.pendingSpeciesId = targetId;
      m.morphTimer = 0.02 + (i / Math.max(1, total)) * 0.42;
    }
  }

  /**
   * 公开方法：挑选两只奶家成员飞向舞台前方贴贴碰撞，合体诞生巨型稀有闪光成员
   */
  triggerFusion() {
    if (this.fusionEvent) return;
    if (this.mochis.length < 4) {
      this.dispense(2);
    }

    // 优先挑选两只非围炉主席且非巨型融合态的普通成员
    const candidates = this.mochis.filter((m) => !m.holdingCup && !m.isRareFusion);
    const pool = candidates.length >= 2 ? candidates : this.mochis;
    if (pool.length < 2) return;

    const idxA = Math.floor(Math.random() * pool.length);
    let idxB = (idxA + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    if (idxB === idxA) idxB = (idxA + 1) % pool.length;

    const mochiA = pool[idxA];
    const mochiB = pool[idxB];

    const rareRoster = ['sigma', 'naicha', 'naishi', 'naiyu', 'naifen', 'naiwa'];
    const rareId = rareRoster[Math.floor(Math.random() * rareRoster.length)];

    this.fusionEvent = {
      mochiA,
      mochiB,
      rareId,
      elapsed: 0,
      duration: 0.92,
      startA: { x: mochiA.x, y: mochiA.y, z: mochiA.z },
      startB: { x: mochiB.x, y: mochiB.y, z: mochiB.z }
    };

    mochiA.surprisedTimer = 1.0;
    mochiB.surprisedTimer = 1.0;
    this.audio?.playSquish?.(1.18, 0.75);
  }

  /**
   * 完成双员贴贴碰撞：绽放赭金/朱砂几何星芒与爱心涟漪，合成大号稀有闪光成员
   */
  completeFusion() {
    if (!this.fusionEvent) return;
    const { mochiA, mochiB, rareId } = this.fusionEvent;
    this.fusionEvent = null;

    // 移除被合并的 mochiB，将 mochiA 晋升为巨型稀有闪光奶家成员
    const removeIdx = this.mochis.indexOf(mochiB);
    if (removeIdx !== -1 && this.mochis.length > 12) {
      this.mochis.splice(removeIdx, 1);
    }

    const rareSp = SPECIES_MAP[rareId] || SPECIES_MAP.sigma;
    mochiA.originalSpeciesId = rareSp.id;
    mochiA.speciesId =
      AppState.activeSpeciesFilter !== 'all' && SPECIES_MAP[AppState.activeSpeciesFilter]
        ? AppState.activeSpeciesFilter
        : rareSp.id;
    mochiA.isRareFusion = true;
    mochiA.baseRadius = 41;
    mochiA.x = 0;
    mochiA.y = 18;
    mochiA.z = 210;
    mochiA.vx = 0;
    mochiA.vy = 135;
    mochiA.vz = 40;
    mochiA.squash = -0.45;
    mochiA.squashVel = 15.5;
    mochiA.highlight = 1.0;
    mochiA.surprisedTimer = 0.7;

    this.refreshHearthRepresentatives();
    setState('mochiCount', this.mochis.length);

    // 投影碰撞中心用于前景星芒、纸屑与融合爱心能量涟漪爆发
    const centerProj = this.projectPoint(0, 18, 210);
    const bx = centerProj.visible ? centerProj.sx : this.cx;
    const by = centerProj.visible ? centerProj.sy : this.cy * 0.92;

    this.fxRings.push({
      x: bx,
      y: by,
      radius: 16,
      maxRadius: 230,
      alpha: 0.95,
      heart: true,
      color: '#E8431F'
    });
    this.fxRings.push({
      x: bx,
      y: by,
      radius: 8,
      maxRadius: 170,
      alpha: 0.9,
      heart: false,
      color: '#E2B23E'
    });
    this.spawnStarBurst2D(bx, by, 28, true);

    this.audio?.playToastChime?.();
    this.audio?.playSquish?.(rareSp.pitch * 0.85, 1.0);
    this.audio?.playNaiwaClip?.('ganbatte', { priority: 3, volume: 0.94, cooldownMs: 500 });

    Bus.emit('toast:show', {
      zh: `贴贴融合奇遇：闪光大号「${rareSp.name}」诞生！`,
      en: `FUSION BORN · RADIANT ${rareSp.en.toUpperCase()}`,
      accent: true
    });
  }

  /**
   * 公开方法：触发自下而上（或自中心向外）传播的正弦弹跳谐波波浪
   */
  triggerHarmonicWave(intensity = 1.0) {
    const safeIntensity = clamp(Number(intensity) || 1.0, 0.3, 2.0);
    const radial = AppState.mode === 'scatter' || AppState.mode === 'vortex';
    this.waves.push({
      startTime: this.time,
      intensity: safeIntensity,
      radial
    });
    if (this.waves.length > 4) {
      this.waves.shift();
    }

    if (AppState.mode === 'scatter') {
      this.lakeRipples.push({
        x: 0,
        z: 0,
        radius: 15,
        maxRadius: 340,
        alpha: 0.85
      });
    }

    this.audio?.playWaveChord?.();
  }

  /**
   * 应用重力坍缩或反冲飞回树冠冲量
   */
  applyCollapseImpulse(collapsed) {
    if (collapsed) {
      for (const m of this.mochis) {
        m.collapseAngle = Math.atan2(m.z, m.x) + (Math.random() - 0.5) * 0.6;
        m.collapseRadius = clamp(Math.hypot(m.x, m.z) * (0.75 + Math.random() * 0.6), 45, 275);
        m.vx += (Math.random() - 0.5) * 140;
        m.vy = Math.min(m.vy, 60 + Math.random() * 80);
        m.vz += (Math.random() - 0.5) * 140;
      }
      this.audio?.playSquish?.(0.78, 0.9);
      this.audio?.playNaiwaClip?.('andy', { priority: 3, volume: 0.94, cooldownMs: 500 });
    } else {
      for (const m of this.mochis) {
        m.vy = 260 + Math.random() * 190;
        m.squash = 0.28;
        m.squashVel = -9.5;
      }
      this.audio?.playWaveChord?.();
      this.audio?.playNaiwaClip?.('ganbatte', { priority: 3, volume: 0.92, cooldownMs: 500 });
    }
  }

  /**
   * 应用围炉夜话开启/关闭状态
   */
  applyHearthState(active) {
    if (active) {
      this.refreshHearthRepresentatives();
      for (const uid of this.hearthSeatMochiIds) {
        const m = this.mochis.find((item) => item.uid === uid);
        if (m) {
          m.squashVel = -8.5;
          m.highlight = 0.7;
        }
      }
    } else {
      if (AppState.firstPerson) {
        setState('firstPerson', false);
      }
      for (const m of this.mochis) {
        m.holdingCup = false;
      }
    }
  }

  /**
   * 围炉举杯干杯庆祝：12 只代表齐齐向上弹跳举杯、冒出金色星芒与音符粒子并奏响干杯钟声
   */
  triggerHearthToast() {
    if (!AppState.hearthActive) {
      setState('hearthActive', true);
    }
    this.toastFlash = 1.0;
    this.audio?.playToastChime?.();
    this.audio?.playNaiwaClip?.('laugh_solo', { priority: 2, volume: 0.88, cooldownMs: 900 });

    const seatSet = new Set(this.hearthSeatMochiIds);
    for (const m of this.mochis) {
      if (seatSet.has(m.uid)) {
        m.toastJumpVel = 245 + Math.random() * 45;
        m.squash = 0.3;
        m.squashVel = -11.5;
        m.highlight = 1.0;

        if (m.visible) {
          this.spawnToastNotesAndStars(m.screenX, m.screenY - m.screenRadius * 1.15);
        }
      }
    }

    // 篝火中心升起温暖金色庆典光环
    const fireProj = this.projectPoint(0, -195, 0);
    if (fireProj.visible) {
      this.fxRings.push({
        x: fireProj.sx,
        y: fireProj.sy,
        radius: 18,
        maxRadius: 185,
        alpha: 0.88,
        heart: false,
        color: '#E2B23E'
      });
    }
  }

  /**
   * 处理隔空手势指尖准星、斥力风场与捏合拉伸变形
   */
  handleGesturePointer({ nx, ny, active, pinching }) {
    const px = nx <= 1.5 && nx >= -0.5 ? nx * this.width : nx;
    const py = ny <= 1.5 && ny >= -0.5 ? ny * this.height : ny;

    this.gestureCursor.targetX = clamp(px, 0, this.width);
    this.gestureCursor.targetY = clamp(py, 0, this.height);
    this.gestureCursor.active = Boolean(active);

    if (!active) {
      if (this.gestureCursor.pinchedMochi) {
        this.releasePinchedMochi();
      }
      this.gestureCursor.pinching = false;
      return;
    }

    this.gestureCursor.lastActiveTime = this.time;
    this.gestureCursor.x = lerp(this.gestureCursor.x, this.gestureCursor.targetX, 0.45);
    this.gestureCursor.y = lerp(this.gestureCursor.y, this.gestureCursor.targetY, 0.45);

    // 追加指尖金色星尘拖尾节点
    this.gestureCursor.trail.push({
      x: this.gestureCursor.x,
      y: this.gestureCursor.y,
      alpha: 0.95,
      size: pinching ? 5.5 : 4.2
    });
    if (this.gestureCursor.trail.length > 26) {
      this.gestureCursor.trail.shift();
    }

    // 状态 A：拇指食指捏合 —— 吸附最近的一只奶娃跟随指尖拉伸揉捏变形
    if (pinching) {
      if (!this.gestureCursor.pinchedMochi) {
        let nearest = null;
        let minDist = 115;
        for (const m of this.mochis) {
          if (!m.visible) continue;
          const d = Math.hypot(m.screenX - this.gestureCursor.x, m.screenY - this.gestureCursor.y);
          if (d < minDist) {
            minDist = d;
            nearest = m;
          }
        }
        if (nearest) {
          this.gestureCursor.pinchedMochi = nearest;
          const sp = SPECIES_MAP[nearest.speciesId] || MOCHI_SPECIES[0];
          this.audio?.playSquish?.(sp.pitch * 1.08, 0.72);
          this.audio?.playNaiwaClip?.('hora', {
            rate: this.audio?._resolveVoiceRate?.(nearest.speciesId, sp.pitch) || 1.0,
            priority: 2,
            volume: 0.88,
            cooldownMs: 900
          });
        }
      }

      const target = this.gestureCursor.pinchedMochi;
      if (target) {
        const dxScreen = this.gestureCursor.x - target.screenX;
        const dyScreen = this.gestureCursor.y - target.screenY;
        const invScale = Math.max(0.6, target.depth / Math.max(240, this.camera.focal));

        // 沿相机右轴与上轴将团子向指尖柔和牵引并产生高弹性揉捏形变
        const r = this.camera.right;
        const u = this.camera.up;
        target.vx += (r.x * dxScreen - u.x * dyScreen) * invScale * 9.5;
        target.vy += (r.y * dxScreen - u.y * dyScreen) * invScale * 9.5;
        target.vz += (r.z * dxScreen - u.z * dyScreen) * invScale * 9.5;

        const stretch = clamp((Math.abs(dyScreen) - Math.abs(dxScreen)) * 0.008, -0.42, 0.48);
        target.squash = lerp(target.squash, stretch, 0.38);
        target.surprisedTimer = 0.25;
        target.highlight = 1.0;
      }
      this.gestureCursor.pinching = true;
      return;
    }

    // 从捏合松开瞬间：触发果冻回弹与音效
    if (this.gestureCursor.pinching && !pinching) {
      this.releasePinchedMochi();
    }
    this.gestureCursor.pinching = false;

    // 状态 B：五指张开隔空拂过 —— 产生柔和斥力风场推得那一片团子 Q 弹摇晃
    const fieldRadius = 96;
    let touchedMochi = null;
    for (const m of this.mochis) {
      if (!m.visible) continue;
      const dx = m.screenX - this.gestureCursor.x;
      const dy = m.screenY - this.gestureCursor.y;
      const dist = Math.hypot(dx, dy);
      if (dist < fieldRadius) {
        const falloff = 1 - dist / fieldRadius;
        const nxDir = dist > 1 ? dx / dist : 0.5;
        const nyDir = dist > 1 ? dy / dist : -0.5;
        const push = falloff * 135;
        const r = this.camera.right;
        const u = this.camera.up;
        m.vx += (r.x * nxDir - u.x * nyDir) * push;
        m.vy += (r.y * nxDir - u.y * nyDir) * push;
        m.vz += (r.z * nxDir - u.z * nyDir) * push;
        m.squashVel -= falloff * 5.2;
        m.swayVel += nxDir * falloff * 3.5;
        m.highlight = Math.max(m.highlight, falloff * 0.75);
        if (!touchedMochi && falloff > 0.55) {
          touchedMochi = m;
        }
      }
    }

    if (touchedMochi && this.time - this.gestureCursor.lastSquishAudioTime > 0.19) {
      this.gestureCursor.lastSquishAudioTime = this.time;
      const sp = SPECIES_MAP[touchedMochi.speciesId] || MOCHI_SPECIES[0];
      this.audio?.playSquish?.(sp.pitch, 0.34);
      this.audio?.playNaiwaClip?.('boing_pop', {
        rate: this.audio?._resolveVoiceRate?.(touchedMochi.speciesId, sp.pitch) || 1.0,
        priority: 1,
        volume: 0.68,
        cooldownMs: 750
      });
    }
  }

  /**
   * 释放被手势捏住的奶家成员，产生果冻回弹
   */
  releasePinchedMochi() {
    const m = this.gestureCursor.pinchedMochi;
    if (m) {
      m.squashVel = -m.squash * 24 - 6.5;
      m.surprisedTimer = 0.35;
      const sp = SPECIES_MAP[m.speciesId] || MOCHI_SPECIES[0];
      this.audio?.playSquish?.(sp.pitch, 0.85);
    }
    this.gestureCursor.pinchedMochi = null;
  }

  /**
   * 握拳怒放星爆释放：全场径向弹射 + 漫天包豪斯几何彩色纸屑
   */
  triggerSupernovaRelease() {
    for (const m of this.mochis) {
      const len = Math.max(1, Math.hypot(m.x, m.y, m.z));
      m.vx += (m.x / len) * 280;
      m.vy += (m.y / len) * 260 + 65;
      m.vz += (m.z / len) * 280;
      m.squash = -0.36;
      m.squashVel = 14.0;
      m.highlight = 0.95;
    }

    this.fxRings.push({
      x: this.cx,
      y: this.cy,
      radius: 20,
      maxRadius: Math.min(this.width, this.height) * 0.48,
      alpha: 0.92,
      heart: false,
      color: '#E2B23E'
    });
    this.spawnStarBurst2D(this.cx, this.cy, 44, true);
  }

  /**
   * 在前景 #fxCanvas 爆发星芒与瑞士包豪斯几何彩屑（零 Emoji，纯硬边几何折片）
   */
  spawnStarBurst2D(x, y, count = 16, includeConfetti = true) {
    const palette = getCurrentPalette();
    const colors = [
      '#E2B23E',
      '#FAF7F0',
      palette.primary,
      '#80A9CA',
      '#193564',
      '#E8431F'
    ];

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * TAU + (Math.random() - 0.5) * 0.4;
      const spd = 75 + Math.random() * (includeConfetti ? 290 : 145);
      const isStar = !includeConfetti || i % 3 === 0;
      // 严格控制朱砂红占比
      const color = i % 9 === 0 ? '#E8431F' : colors[i % (colors.length - 1)];

      this.fxBursts.push({
        kind: isStar ? 'star' : 'confetti',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (includeConfetti ? 75 : 25),
        gravity: includeConfetti ? 260 : 90,
        size: isStar ? 5 + Math.random() * 5 : 4.5 + Math.random() * 5.5,
        rot: Math.random() * TAU,
        rotVel: (Math.random() - 0.5) * 9,
        color,
        life: 0,
        maxLife: includeConfetti ? 0.85 + Math.random() * 0.65 : 0.45 + Math.random() * 0.25
      });
    }
  }

  /**
   * 围炉干杯专属：生成金色锐角星芒与线性几何八分音符粒子
   */
  spawnToastNotesAndStars(x, y) {
    for (let i = 0; i < 4; i++) {
      const isNote = i % 2 === 0;
      this.fxBursts.push({
        kind: isNote ? 'note' : 'star',
        x: x + (Math.random() - 0.5) * 22,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 48,
        vy: -55 - Math.random() * 55,
        gravity: -12,
        size: isNote ? 8.5 : 6.2,
        rot: (Math.random() - 0.5) * 0.35,
        rotVel: (Math.random() - 0.5) * 1.2,
        color: i === 0 ? '#E2B23E' : i === 1 ? '#FAF7F0' : '#80A9CA',
        life: 0,
        maxLife: 0.95 + Math.random() * 0.35
      });
    }
  }

  /**
   * 更新通用 3D 相机矩阵（无缝融合 3 种 framing 轨道机位与第一人称围炉环视机位）
   */
  updateCamera(dt) {
    const cam = this.camera;
    const tempoScale = this.reducedMotion ? 0.2 : 0.35 + (AppState.tempo / 100) * 0.75;

    // 3 种镜头机位基准预设（大幅放大中央主舞台占比并留出上下呼吸边界）：0 标准全景 | 1 仰视剧场 Low Angle | 2 微距特写 Macro
    let presetDist = 748;
    let presetPitch = 0.12;
    let presetLookY = -2;
    if (AppState.framing === 1) {
      presetDist = 655;
      presetPitch = -0.24;
      presetLookY = 12;
    } else if (AppState.framing === 2) {
      presetDist = 435;
      presetPitch = 0.06;
      presetLookY = 6;
    }

    // 跟踪上一帧机位切换，机位按钮变更时平滑过渡到对应仰俯角
    if (this._lastFraming !== AppState.framing) {
      this._lastFraming = AppState.framing;
      this._targetFramingPitch = presetPitch;
      this._framingPitchBlend = 1.0;
    }
    if (this._framingPitchBlend > 0.005) {
      cam.pitch = lerp(cam.pitch, this._targetFramingPitch, Math.min(1, dt * 6.5));
      this._framingPitchBlend *= Math.pow(0.08, dt);
    }

    cam.zoomOffset = lerp(cam.zoomOffset, cam.targetZoomOffset, Math.min(1, dt * 8.5));
    const targetDist = clamp(presetDist + cam.zoomOffset, 275, 1380);
    cam.dist = lerp(cam.dist, targetDist, Math.min(1, dt * 7.5));
    cam.lookY = lerp(cam.lookY, presetLookY, Math.min(1, dt * 6.0));

    // 轨道惯性与轻柔自动巡航旋转
    if (!this.pointer.isDown) {
      const autoSpin = AppState.firstPerson ? 0 : 0.11 * tempoScale;
      cam.yaw += (cam.yawVel + autoSpin * dt);
      cam.pitch = clamp(cam.pitch + cam.pitchVel, -0.62, 0.75);
      cam.yawVel *= Math.pow(0.03, dt);
      cam.pitchVel *= Math.pow(0.03, dt);

      cam.fpYaw += cam.fpYawVel;
      cam.fpPitch = clamp(cam.fpPitch + cam.fpPitchVel, -0.45, 0.72);
      cam.fpYawVel *= Math.pow(0.04, dt);
      cam.fpPitchVel *= Math.pow(0.04, dt);
    }

    // 第一人称沉浸围炉席位平滑插值
    const targetFp = AppState.firstPerson ? 1 : 0;
    cam.fpBlend = lerp(cam.fpBlend, targetFp, Math.min(1, dt * 5.2));
    const b = smoothstep(cam.fpBlend);

    // 第三人称相机位置与前向向量
    const cosP3 = Math.cos(cam.pitch);
    const sinP3 = Math.sin(cam.pitch);
    const cosY3 = Math.cos(cam.yaw);
    const sinY3 = Math.sin(cam.yaw);
    const fwd3 = {
      x: -sinY3 * cosP3,
      y: -sinP3,
      z: -cosY3 * cosP3
    };
    const pos3 = {
      x: -fwd3.x * cam.dist,
      y: cam.lookY - fwd3.y * cam.dist,
      z: -fwd3.z * cam.dist
    };

    // 第一人称围炉圆桌席位（置于正南方主宾席，平视篝火与周围 12 位眨眼捧杯的奶家伙伴）
    const cosP1 = Math.cos(cam.fpPitch);
    const sinP1 = Math.sin(cam.fpPitch);
    const cosY1 = Math.cos(cam.fpYaw);
    const sinY1 = Math.sin(cam.fpYaw);
    const fwd1 = {
      x: sinY1 * cosP1,
      y: sinP1,
      z: -cosY1 * cosP1
    };
    const pos1 = {
      x: 0,
      y: -176,
      z: 226
    };

    cam.pos.x = lerp(pos3.x, pos1.x, b);
    cam.pos.y = lerp(pos3.y, pos1.y, b);
    cam.pos.z = lerp(pos3.z, pos1.z, b);

    const fx = lerp(fwd3.x, fwd1.x, b);
    const fy = lerp(fwd3.y, fwd1.y, b);
    const fz = lerp(fwd3.z, fwd1.z, b);
    const fLen = Math.hypot(fx, fy, fz) || 1;
    cam.fwd.x = fx / fLen;
    cam.fwd.y = fy / fLen;
    cam.fwd.z = fz / fLen;

    // right = normalize(fwd × worldUp(0,1,0)) = normalize(-fz, 0, fx)
    const rxRaw = -cam.fwd.z;
    const rzRaw = cam.fwd.x;
    const rLen = Math.hypot(rxRaw, rzRaw) || 1;
    cam.right.x = rxRaw / rLen;
    cam.right.y = 0;
    cam.right.z = rzRaw / rLen;

    // up = right × fwd
    cam.up.x = cam.right.y * cam.fwd.z - cam.right.z * cam.fwd.y;
    cam.up.y = cam.right.z * cam.fwd.x - cam.right.x * cam.fwd.z;
    cam.up.z = cam.right.x * cam.fwd.y - cam.right.y * cam.fwd.x;

    cam.focal = lerp(780, 620, b) * this.stageScale;
  }

  /**
   * 将三维世界坐标投影至屏幕高分屏画布坐标
   */
  projectPoint(wx, wy, wz) {
    const cam = this.camera;
    const dx = wx - cam.pos.x;
    const dy = wy - cam.pos.y;
    const dz = wz - cam.pos.z;

    const depth = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
    if (depth < 36) {
      return { visible: false, sx: 0, sy: 0, scale: 0, depth };
    }

    const cxSpace = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
    const cySpace = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
    const scale = cam.focal / depth;

    return {
      visible: true,
      sx: this.cx + cxSpace * scale,
      sy: this.cy - cySpace * scale,
      scale,
      depth
    };
  }

  /**
   * 步进全体软体实体物理动力学、谐波波浪、融合动画与前景粒子
   */
  stepSimulation(dt) {
    this.time += dt;

    // 1. 风力与聚能蓄力平滑演化（麦吹适度吹动树冠与奶娃迎风摇晃，不吹离树枝）
    const rawMic = AppState.micBreezeActive ? clamp(Number(AppState.micWindLevel) || 0, 0, 1) : 0;
    const micWind = rawMic * 1.02;
    const combinedWind = Math.max(micWind, clamp(this.manualGust, 0, 1.05));
    this.windTarget = Math.max(this.windTarget * Math.pow(0.18, dt), combinedWind);
    this.windForce = lerp(this.windForce, this.windTarget, Math.min(1, dt * 8.2));
    this.burstCharge = lerp(this.burstCharge, this.targetBurstCharge, Math.min(1, dt * 7.0));
    if (this.toastFlash > 0) {
      this.toastFlash = Math.max(0, this.toastFlash - dt * 1.1);
    }

    // 2. 更新相机与当前空间形态目标坐标
    this.updateCamera(dt);
    this.updateFormationTargets(this.time, false);

    // 3. 流变学弹簧刚度与阻尼（由 AppState.elasticity 15~100 与 AppState.tempo 10~100 驱动）
    const elastNorm = clamp((AppState.elasticity - 15) / 85, 0, 1);
    const tempoNorm = clamp((AppState.tempo - 10) / 90, 0, 1);
    const posStiffness = 26 + tempoNorm * 28;
    const posDamping = Math.pow(0.055 - elastNorm * 0.032, dt);
    const squashOmega = 95 + elastNorm * 105;
    const squashDecay = Math.pow(0.16 - elastNorm * 0.135, dt);
    const breezeAmp = (AppState.breeze ? 1 : 0.15) * (this.reducedMotion ? 0.25 : 1);

    // 清理已完成的谐波波浪
    this.waves = this.waves.filter((w) => this.time - w.startTime < 2.2);

    // 双员融合飞行动画推进
    if (this.fusionEvent) {
      const fe = this.fusionEvent;
      fe.elapsed += dt;
      const p = clamp(fe.elapsed / fe.duration, 0, 1);
      const ease = smoothstep(p);
      const swirl = (1 - ease) * 95;
      const swirlAng = p * Math.PI * 2.5;

      fe.mochiA.x = lerp(fe.startA.x, -Math.cos(swirlAng) * swirl, ease);
      fe.mochiA.y = lerp(fe.startA.y, 18 + Math.sin(swirlAng) * 24 * (1 - ease), ease);
      fe.mochiA.z = lerp(fe.startA.z, 210, ease);
      fe.mochiA.squash = Math.sin(p * 18) * 0.18;

      fe.mochiB.x = lerp(fe.startB.x, Math.cos(swirlAng) * swirl, ease);
      fe.mochiB.y = lerp(fe.startB.y, 18 - Math.sin(swirlAng) * 24 * (1 - ease), ease);
      fe.mochiB.z = lerp(fe.startB.z, 210, ease);
      fe.mochiB.squash = -Math.sin(p * 18) * 0.18;

      if (p >= 1) {
        this.completeFusion();
      }
    }

    if (this.discoTimer > 0) {
      this.discoTimer = Math.max(0, this.discoTimer - dt);
    }

    // 4. 逐只更新软体奶家实体
    for (let i = 0; i < this.mochis.length; i++) {
      const m = this.mochis[i];
      const sp = SPECIES_MAP[m.speciesId] || MOCHI_SPECIES[0];
      const bounceScale = sp.bounceScale || 1.0;

      // 品种波浪变身计时
      if (m.pendingSpeciesId) {
        m.morphTimer -= dt;
        if (m.morphTimer <= 0) {
          m.speciesId = m.pendingSpeciesId;
          m.pendingSpeciesId = null;
          m.squash = -0.28;
          m.squashVel = 11.5 * bounceScale;
          m.highlight = 0.75;
        }
      }

      // 跳过正在执行双员融合特写飞行的两只角色常规位移积分
      const inFusion =
        this.fusionEvent && (m === this.fusionEvent.mochiA || m === this.fusionEvent.mochiB);

      if (!inFusion) {
        // 围炉干杯欢跳重力积分
        if (m.toastJumpOffset > 0 || m.toastJumpVel !== 0) {
          m.toastJumpOffset += m.toastJumpVel * dt;
          m.toastJumpVel -= 680 * dt;
          if (m.toastJumpOffset <= 0) {
            m.toastJumpOffset = 0;
            if (Math.abs(m.toastJumpVel) > 65) {
              m.toastJumpVel = -m.toastJumpVel * 0.34;
              m.squashVel -= 7.5;
            } else {
              m.toastJumpVel = 0;
            }
          }
        }

        if (m.dispenseFlight > 0) {
          // 挤出机喷射抛物线飞行阶段
          m.dispenseFlight -= dt;
          m.vy -= 520 * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.z += m.vz * dt;
          // 接近入列时平滑切入弹簧吸引
          if (m.dispenseFlight <= 0.18) {
            m.vx += (m.tx - m.x) * 12 * dt;
            m.vy += (m.ty - m.y) * 12 * dt;
            m.vz += (m.tz - m.z) * 12 * dt;
          }
        } else if (AppState.collapsed) {
          // 重力坍缩状态：自由落体掉落到底部圆盘弹跳翻滚
          const floorY = -222 + m.baseRadius * 0.55;
          const targetCX = Math.cos(m.collapseAngle) * m.collapseRadius;
          const targetCZ = Math.sin(m.collapseAngle) * m.collapseRadius;

          m.vx += (targetCX - m.x) * 6.5 * dt;
          m.vz += (targetCZ - m.z) * 6.5 * dt;
          m.vy -= 860 * dt;

          m.vx *= Math.pow(0.18, dt);
          m.vz *= Math.pow(0.18, dt);

          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.z += m.vz * dt;

          if (m.y < floorY) {
            m.y = floorY;
            if (Math.abs(m.vy) > 48) {
              const impact = Math.min(1, Math.abs(m.vy) / 420);
              m.vy = -m.vy * (0.42 + elastNorm * 0.28);
              m.squash = -0.35 * impact * bounceScale;
              m.squashVel = -10 * impact;
            } else {
              m.vy = 0;
            }
          }
        } else {
          // 麦吹弹性受风摇曳：明显吹动整棵树与奶娃迎风弯腰晃动、Q 弹轻颤，但稳稳留在树枝上吹不走
          m.gustAirborne = false;
          m.gustRoll = 0;

          const heightFactor = clamp((m.ty + 220) / 450, 0, 1);
          const windBendX = this.windForce * (20 + Math.pow(heightFactor, 1.25) * 66);
          const windShakeX =
            this.windForce * Math.sin(this.time * 10.2 + m.phase * 1.9) * (6 + heightFactor * 12);
          const windShakeY =
            -this.windForce * heightFactor * 10 +
            this.windForce * Math.cos(this.time * 8.6 + m.phase * 1.4) * (3.5 + heightFactor * 6.5);
          const windShakeZ =
            this.windForce * Math.sin(this.time * 7.5 + m.phase * 2.1) * (4.5 + heightFactor * 8.5);
          const breathY =
            breezeAmp * Math.sin(this.time * (1.5 + tempoNorm * 1.6) + m.phase) * 4.5;

          const goalX = m.tx + windBendX + windShakeX;
          const goalY = m.ty + breathY + windShakeY;
          const goalZ = m.tz + windShakeZ;

          m.vx += (goalX - m.x) * posStiffness * dt;
          m.vy += (goalY - m.y) * posStiffness * dt;
          m.vz += (goalZ - m.z) * posStiffness * dt;

          m.vx *= posDamping;
          m.vy *= posDamping;
          m.vz *= posDamping;

          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.z += m.vz * dt;

          // 吹气风压引起软肚皮轻微 Q 弹抖动
          if (this.windForce > 0.1) {
            m.squashVel += Math.sin(this.time * 12.5 + m.phase * 2.3) * this.windForce * 11 * dt;
          }
        }
      }

      // 叠加谐波波浪正弦弹跳力
      for (const w of this.waves) {
        const age = this.time - w.startTime;
        const coord = w.radial
          ? Math.hypot(m.x, m.z) / 340
          : clamp((m.y + 230) / 480, 0, 1);
        const waveFront = age * 1.35;
        const diff = waveFront - coord;
        if (diff > 0 && diff < 0.36) {
          const pulse = Math.sin((diff / 0.36) * Math.PI) * w.intensity;
          const radialLen = Math.max(1, Math.hypot(m.x, m.z));
          m.vx += (m.x / radialLen) * pulse * 210 * dt;
          m.vy += pulse * 240 * dt;
          m.vz += (m.z / radialLen) * pulse * 210 * dt;
          m.squashVel += pulse * 26 * bounceScale * dt;
          m.highlight = Math.max(m.highlight, pulse * 0.65);
        }
      }

      // 二阶欠阻尼软体果冻形变谐振子
      if (this.gestureCursor.pinchedMochi !== m) {
        m.squashVel += -m.squash * squashOmega * dt;
        m.squashVel *= squashDecay;
        m.squash = clamp(m.squash + m.squashVel * dt, -0.46, 0.52);
      }

      // 钟摆微风摇摆角 + 摇滚蹦迪节拍律动
      const hFactor = clamp((m.ty + 220) / 450, 0, 1);
      const discoSwing =
        this.discoTimer > 0
          ? Math.sin(this.time * 11.5 + (m.index % 2 === 0 ? 0 : Math.PI)) * 0.28 * Math.min(1, this.discoTimer)
          : 0;
      if (this.discoTimer > 0 && Math.sin(this.time * 11.5 + m.index) > 0.94) {
        m.squashVel += 18 * bounceScale * dt;
      }
      const targetSway = AppState.collapsed
        ? m.collapseRoll
        : discoSwing +
          this.windForce * (0.24 + hFactor * 0.22) +
          this.windForce * Math.sin(this.time * 9.6 + m.phase * 1.5) * 0.11 +
          breezeAmp * Math.sin(this.time * (1.4 + tempoNorm * 1.3) + m.phase) * 0.065;
      m.swayVel += (targetSway - m.swayAngle) * 34 * dt;
      m.swayVel *= Math.pow(0.08, dt);
      m.swayAngle = clamp(m.swayAngle + m.swayVel * dt, -0.78, 0.78);

      // 自然随机眨眼定时器
      if (m.blinkProgress >= 0) {
        m.blinkProgress += dt * 6.8;
        if (m.blinkProgress >= 1) {
          m.blinkProgress = -1;
          m.blinkTimer = 2.0 + Math.random() * 4.8;
        }
      } else {
        m.blinkTimer -= dt;
        if (m.blinkTimer <= 0) {
          m.blinkProgress = 0;
        }
      }

      if (m.surprisedTimer > 0) {
        m.surprisedTimer = Math.max(0, m.surprisedTimer - dt);
      }
      if (m.highlight > 0) {
        m.highlight = Math.max(0, m.highlight - dt * 1.6);
      }
    }

    // 5. 平滑更新挂饰与悬浮 3D 画框坐标（与树冠同幅度迎风摇曳）
    const propLerp = Math.min(1, dt * 5.8);
    for (const orn of this.ornaments) {
      const targetY = AppState.collapsed ? -228 : orn.ty;
      const hRatio = clamp((orn.ty + 220) / 450, 0, 1);
      orn.x = lerp(orn.x, orn.tx + this.windForce * (20 + Math.pow(hRatio, 1.25) * 66), propLerp);
      orn.y = lerp(orn.y, targetY + this.windForce * 9 * Math.sin(this.time * 6 + orn.phase), propLerp);
      orn.z = lerp(orn.z, orn.tz, propLerp);
    }

    for (const frame of this.artworkFrames) {
      const isFocused = frame.index === this.focusedArtworkIndex;
      frame.focusBlend = lerp(frame.focusBlend, isFocused ? 1 : 0, Math.min(1, dt * 7.5));

      const fRatio = clamp((frame.ty + 200) / 420, 0, 1);
      let gx = frame.tx + this.windForce * (18 + Math.pow(fRatio, 1.25) * 60);
      let gy = AppState.collapsed ? -190 + (frame.index % 3) * 14 : frame.ty;
      let gz = frame.tz;

      // 若该画框处于点击特写高亮态，则丝滑飞抵镜头正前方聚光检视位
      if (frame.focusBlend > 0.005) {
        const focusDist = 285;
        const focusWorldX = this.camera.pos.x + this.camera.fwd.x * focusDist;
        const focusWorldY = this.camera.pos.y + this.camera.fwd.y * focusDist;
        const focusWorldZ = this.camera.pos.z + this.camera.fwd.z * focusDist;
        const fb = smoothstep(frame.focusBlend);
        gx = lerp(gx, focusWorldX, fb);
        gy = lerp(gy, focusWorldY, fb);
        gz = lerp(gz, focusWorldZ, fb);
      }

      frame.x = lerp(frame.x, gx, isFocused ? Math.min(1, dt * 11) : propLerp);
      frame.y = lerp(frame.y, gy, isFocused ? Math.min(1, dt * 11) : propLerp);
      frame.z = lerp(frame.z, gz, isFocused ? Math.min(1, dt * 11) : propLerp);
    }

    // 6. 星夜镜湖动态涟漪与流星更新
    if (AppState.mode === 'scatter') {
      if (Math.random() < dt * 1.4 && this.lakeRipples.length < 7) {
        this.lakeRipples.push({
          x: (Math.random() - 0.5) * 340,
          z: (Math.random() - 0.5) * 320,
          radius: 8,
          maxRadius: 120 + Math.random() * 140,
          alpha: 0.5
        });
      }
      if (!this.reducedMotion && Math.random() < dt * 0.45 && this.meteors.length < 2) {
        this.meteors.push({
          x: this.width * (0.15 + Math.random() * 0.65),
          y: this.height * (0.06 + Math.random() * 0.2),
          vx: 360 + Math.random() * 180,
          vy: 135 + Math.random() * 80,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.35
        });
      }
    }
    for (let i = this.lakeRipples.length - 1; i >= 0; i--) {
      const rp = this.lakeRipples[i];
      rp.radius += dt * 78;
      rp.alpha = (1 - rp.radius / rp.maxRadius) * 0.58;
      if (rp.radius >= rp.maxRadius) {
        this.lakeRipples.splice(i, 1);
      }
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const mt = this.meteors[i];
      mt.life += dt;
      mt.x += mt.vx * dt;
      mt.y += mt.vy * dt;
      if (mt.life >= mt.maxLife) {
        this.meteors.splice(i, 1);
      }
    }

    // 7. 推进前景天气粒子与爆发特效粒子
    this.stepFxParticles(dt);
  }

  /**
   * 步进 #fxCanvas 前景天气粒子、指尖星尘光轨与爆发彩屑
   */
  stepFxParticles(dt) {
    const motionMul = this.reducedMotion ? 0.35 : 1.0;
    const windPx = this.windForce * 360;

    // 柔和清透的微风丝线（windStreaks）：吹气时轻轻掠过点缀风感，不夸张遮挡视线
    if (this.windForce > 0.14 && !this.reducedMotion) {
      const spawnRate = Math.min(14, Math.ceil(this.windForce * 11));
      if (this.windStreaks.length < 18 && Math.random() < dt * spawnRate) {
        this.windStreaks.push({
          x: -120 - Math.random() * 140,
          y: this.height * (0.16 + Math.random() * 0.68),
          vx: 680 + this.windForce * 620 + Math.random() * 240,
          vy: (Math.random() - 0.5) * 85,
          len: 65 + this.windForce * 75 + Math.random() * 55,
          amp: 8 + Math.random() * 14,
          freq: 3.0 + Math.random() * 2.5,
          phase: Math.random() * TAU,
          alpha: 0.12 + Math.min(0.20, this.windForce * 0.15),
          gold: Math.random() < 0.35
        });
      }
    }

    for (let i = this.windStreaks.length - 1; i >= 0; i--) {
      const ws = this.windStreaks[i];
      ws.x += ws.vx * dt;
      ws.y += (ws.vy + Math.sin(this.time * ws.freq + ws.phase) * ws.amp) * dt;
      if (ws.x - ws.len > this.width + 80) {
        this.windStreaks.splice(i, 1);
      }
    }

    for (let i = 0; i < this.weatherParticles.length; i++) {
      const p = this.weatherParticles[i];
      if (p.type !== AppState.weather) {
        this.weatherParticles[i] = this.spawnWeatherParticle(AppState.weather, true, i);
        continue;
      }

      if (p.type === 0) {
        // 静谧初雪
        p.x += (p.vx + Math.sin(this.time * 1.4 + p.phase) * 16 + windPx) * dt * motionMul;
        p.y += p.vy * dt * motionMul;
        if (p.y > this.height + 16) {
          p.y = -12;
          p.x = Math.random() * this.width;
        }
        if (p.x > this.width + 20) p.x = -15;
        if (p.x < -20) p.x = this.width + 15;
      } else if (p.type === 1) {
        // 琥珀微尘
        p.x += (p.vx + Math.cos(this.time * 1.1 + p.phase) * 14 + windPx * 0.7) * dt * motionMul;
        p.y += p.vy * dt * motionMul;
        if (p.y < -16) {
          p.y = this.height + 12;
          p.x = Math.random() * this.width;
        }
        if (p.x > this.width + 20) p.x = -15;
      } else if (p.type === 2) {
        // 森之萤火虫
        p.x += (Math.sin(this.time * 0.9 + p.phase) * 28 + windPx * 0.45) * dt * motionMul;
        p.y += Math.cos(this.time * 0.75 + p.phase * 1.3) * 22 * dt * motionMul;
        if (p.x < -30) p.x = this.width + 20;
        if (p.x > this.width + 30) p.x = -20;
        if (p.y < -30) p.y = this.height + 20;
        if (p.y > this.height + 30) p.y = -20;
      } else {
        // 凛冬暴雪
        p.x += (p.vx + windPx * 1.4) * dt * motionMul;
        p.y += p.vy * dt * motionMul;
        if (p.y > this.height + 24 || p.x > this.width + 120) {
          p.x = Math.random() * (this.width + 240) - 220;
          p.y = -18 - Math.random() * 40;
        }
      }
    }

    // 指尖准星透明度与拖尾衰减
    const pointerIdle = this.time - this.gestureCursor.lastActiveTime;
    const targetFade = this.gestureCursor.active || pointerIdle < 0.35 ? 1 : 0;
    this.gestureCursor.fadeAlpha = lerp(this.gestureCursor.fadeAlpha, targetFade, Math.min(1, dt * 9));
    for (let i = this.gestureCursor.trail.length - 1; i >= 0; i--) {
      const tr = this.gestureCursor.trail[i];
      tr.alpha -= dt * 2.4;
      tr.size *= Math.pow(0.45, dt);
      if (tr.alpha <= 0.02) {
        this.gestureCursor.trail.splice(i, 1);
      }
    }

    // 爆发几何纸屑、星芒与干杯音符
    for (let i = this.fxBursts.length - 1; i >= 0; i--) {
      const b = this.fxBursts[i];
      b.life += dt;
      b.vy += b.gravity * dt;
      b.x += (b.vx + windPx * 0.35) * dt;
      b.y += b.vy * dt;
      b.rot += b.rotVel * dt;
      if (b.life >= b.maxLife) {
        this.fxBursts.splice(i, 1);
      }
    }

    // 扩散能量光环与融合爱心涟漪
    for (let i = this.fxRings.length - 1; i >= 0; i--) {
      const r = this.fxRings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 5.2) + 45 * dt;
      r.alpha -= dt * 1.15;
      if (r.alpha <= 0.01 || r.radius >= r.maxRadius) {
        this.fxRings.splice(i, 1);
      }
    }

    // 更新横向飞入的流光神评弹幕轨道
    for (let i = this.floatingComments.length - 1; i >= 0; i--) {
      const c = this.floatingComments[i];
      c.life += dt;
      c.x += c.vx * dt;
      const enterFade = clamp(c.life / 0.28, 0, 1);
      const exitFade = clamp((c.maxLife - c.life) / 0.65, 0, 1);
      c.alpha = Math.min(enterFade, exitFade);
      const outLeft = c.vx < 0 && c.x < -560;
      const outRight = c.vx > 0 && c.x > this.width + 560;
      if (c.life >= c.maxLife || outLeft || outRight) {
        this.floatingComments.splice(i, 1);
      }
    }

    // 更新绑定在奶娃头顶的对白小气泡生命周期
    for (let i = this.mochiBubbles.length - 1; i >= 0; i--) {
      const b = this.mochiBubbles[i];
      b.life += dt;
      if (b.life >= b.maxLife || !b.mochi) {
        this.mochiBubbles.splice(i, 1);
      }
    }
  }

  /**
   * 渲染 #stageCanvas 主舞台：暖炭黑剧场基底 + 星云光晕 + 底座/镜湖 + 深度排序全部 3D 实体 + 水晶穹顶
   */
  renderStage() {
    const ctx = this.stageCtx;
    const w = this.width;
    const h = this.height;
    const palette = getCurrentPalette();
    const brilliance = clamp(AppState.brilliance / 100, 0.2, 1.0);

    // 1. 深邃剧场暖炭黑基底（严禁 #000000 刺眼死黑或廉价蓝紫渐变）
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, w, h);

    // 2. 叠合当前高定色板柔和星云径向光晕
    const breathe = 1 + (this.reducedMotion ? 0 : Math.sin(this.time * 0.85) * 0.05);
    const glowR = Math.max(w, h) * 0.56 * breathe;
    const nebGrad = ctx.createRadialGradient(
      this.cx,
      this.cy * 0.94,
      16,
      this.cx,
      this.cy * 0.94,
      glowR
    );
    const glowParsed = parseColor(palette.glow);
    const baseGlowAlpha = clamp(glowParsed.a * (0.58 + brilliance * 0.62), 0.12, 0.65);
    nebGrad.addColorStop(0, `rgba(${glowParsed.r}, ${glowParsed.g}, ${glowParsed.b}, ${baseGlowAlpha.toFixed(3)})`);
    nebGrad.addColorStop(0.46, toRgba(palette.primary, 0.11 * brilliance));
    nebGrad.addColorStop(0.78, toRgba(palette.secondary, 0.045 * brilliance));
    nebGrad.addColorStop(1, 'rgba(20, 20, 20, 0)');
    ctx.fillStyle = nebGrad;
    ctx.fillRect(0, 0, w, h);

    // 围炉激活时底部叠加温暖篝火微光晕染
    if (AppState.hearthActive) {
      const fireProj = this.projectPoint(0, -210, 0);
      if (fireProj.visible) {
        const fireR = Math.min(w, h) * (0.34 + this.toastFlash * 0.14);
        const fGrad = ctx.createRadialGradient(
          fireProj.sx,
          fireProj.sy,
          6,
          fireProj.sx,
          fireProj.sy,
          fireR
        );
        fGrad.addColorStop(0, `rgba(226, 178, 62, ${(0.22 + this.toastFlash * 0.18).toFixed(3)})`);
        fGrad.addColorStop(0.5, 'rgba(232, 67, 31, 0.065)');
        fGrad.addColorStop(1, 'rgba(20, 20, 20, 0)');
        ctx.fillStyle = fGrad;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // 3. 绘制远景视差微星点与精密剧场地平线微刻度
    this.drawBackdropStars(ctx, brilliance);

    // 4. 绘制底部发光仪式圆环底座（或星夜镜湖水面与水下倒影）
    if (AppState.mode === 'scatter') {
      this.drawMirrorLakeSurfaceAndReflections(ctx, palette, brilliance);
    } else {
      this.drawCeremonialPedestal(ctx, palette, brilliance);
    }

    // 5. 若为深空星图模式（nebula），先绘制三维邻近星座几何连线网
    if (AppState.mode === 'nebula') {
      this.drawConstellationLinks(ctx, palette, brilliance);
    }

    // 6. 若为双环星轨模式（vortex），绘制两条倾斜行星椭圆轨道虚线环
    if (AppState.mode === 'vortex') {
      this.drawOrbitGuideRings(ctx, palette, brilliance);
    }

    // 7. 组装 Painter's Algorithm 全景 3D 深度排序队列 + WebGL 真 3D (.glb) 前/后深度分层批
    const queue = this.renderQueue;
    queue.length = 0;

    this.mochi3D?.syncCamera(this.camera, this.width, this.height, this.cx, this.cy);
    const centerProj = this.projectPoint(0, -10, 0);
    const splitDepth = centerProj.visible ? centerProj.depth : this.camera.dist;
    const frontInsertDepth = splitDepth - (AppState.mode === 'tree' ? 146 : 175);
    const back3DMochis = this._back3DMochis;
    const front3DMochis = this._front3DMochis;
    back3DMochis.length = 0;
    front3DMochis.length = 0;

    // 7a. 奶家全员实体入队（若该角色真 3D .glb 已就绪则走硬件 InstancedMesh 真 360° 管线）
    for (let i = 0; i < this.mochis.length; i++) {
      const m = this.mochis[i];
      const proj = this.projectPoint(m.x, m.y, m.z);
      m.visible = proj.visible;
      if (!proj.visible) continue;

      m.depth = proj.depth;
      m.screenX = proj.sx;
      m.screenY = proj.sy;
      m.screenRadius = m.baseRadius * proj.scale * 1.15;

      // 只要当前设备支持 3D WebGL：
      // - 已加载任意 3D 模型时，100% 走真 3D 硬件管线（子角色未下完前暂由 3D 主角平滑过渡，绝不露出 2D 扁平假替身）；
      // - 首屏首个 3D 模型下载中的 ~1 秒内，仅渲染晶莹金色星尘微光聚拢球，下载完毕瞬间 Q 弹绽放！
      const use3DPipeline = this.mochi3D ? this.mochi3D.supported : this.webglSupported;
      if (use3DPipeline) {
        if (this.mochi3D?.resolveRenderableSpeciesId(m.speciesId)) {
          const isHovered =
            !this.pointer.isDown &&
            Math.hypot(this.pointer.hoverX - proj.sx, this.pointer.hoverY - proj.sy) < m.screenRadius * 1.05;
          m._renderHighlight = clamp((m.highlight || 0) + (isHovered ? 0.35 : 0), 0, 1);

          const item3D = { entity: m, proj };
          if (proj.depth > splitDepth) {
            back3DMochis.push(item3D);
          } else {
            front3DMochis.push(item3D);
          }
        } else {
          queue.push({
            kind: 'mochiLoadingOrb',
            depth: proj.depth,
            entity: m,
            proj
          });
        }
      } else {
        queue.push({
          kind: 'mochi',
          depth: proj.depth,
          entity: m,
          proj
        });
      }
    }

    // 7b. 树体专属空间光轴、双股盘旋流光丝带、树顶立体四角星环与信笺微光吊牌
    if (AppState.mode === 'tree') {
      this.enqueueTreeArchitecture(queue, palette, brilliance);
    }

    // 7c. 双环星轨中央璀璨多层发光星核
    if (AppState.mode === 'vortex') {
      const coreProj = this.projectPoint(0, 0, 0);
      if (coreProj.visible) {
        queue.push({
          kind: 'starCore',
          depth: coreProj.depth,
          proj: coreProj
        });
      }
    }

    // 7d. 穿插其间的钻石棱晶吊坠与高光双色球挂饰
    for (const orn of this.ornaments) {
      const proj = this.projectPoint(orn.x, orn.y, orn.z);
      if (!proj.visible) continue;
      queue.push({
        kind: 'ornament',
        depth: proj.depth,
        orn,
        proj
      });
    }

    // 7e. 11 座悬浮 3D 发光画框
    for (const frame of this.artworkFrames) {
      const proj = this.projectPoint(frame.x, frame.y, frame.z);
      if (!proj.visible) {
        frame.lastProj = null;
        continue;
      }
      const zoomBoost = 1 + frame.focusBlend * 1.15;
      const halfW = 22 * proj.scale * zoomBoost;
      const halfH = 27.5 * proj.scale * zoomBoost;
      frame.lastProj = {
        visible: true,
        sx: proj.sx,
        sy: proj.sy,
        halfW,
        halfH,
        depth: proj.depth
      };
      queue.push({
        kind: 'artwork',
        depth: frame.focusBlend > 0.2 ? 40 : proj.depth,
        frame,
        proj,
        halfW,
        halfH
      });
    }

    // 7f. 树冠悬挂的冬日祝福信笺微光吊牌（绑定 AppState.notes）
    const notes = AppState.notes || [];
    for (let i = 0; i < notes.length; i++) {
      const notePos = this.getNoteWorldPosition(i, notes.length);
      const proj = this.projectPoint(notePos.x, notePos.y, notePos.z);
      if (!proj.visible) continue;
      queue.push({
        kind: 'noteTag',
        depth: proj.depth,
        note: notes[i],
        index: i,
        proj
      });
    }

    // 7g. 围炉聚会篝火圆桌与 12 席位光垫
    if (AppState.hearthActive) {
      this.enqueueHearthElements(queue);
    }

    // 8. 严格按相机空间深度从远到近排序（Painter's Algorithm）
    queue.sort((a, b) => b.depth - a.depth);

    const batchOpts = {
      time: this.time,
      windForce: this.windForce,
      mode: AppState.mode || 'tree',
      collapsed: Boolean(AppState.collapsed),
      brilliance
    };
    let back3DDrawn = back3DMochis.length === 0;
    let front3DDrawn = front3DMochis.length === 0;

    // 9. 依次渲染全部 3D 图元，并在远/近深度分界处无缝嵌入后半球与前半球真 3D 奶娃层
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (!back3DDrawn && item.depth <= splitDepth) {
        this.draw3DMochiBatch(ctx, back3DMochis, batchOpts);
        back3DDrawn = true;
      }
      if (!front3DDrawn && item.depth <= frontInsertDepth) {
        this.draw3DMochiBatch(ctx, front3DMochis, batchOpts);
        front3DDrawn = true;
      }
      switch (item.kind) {
        case 'mochi':
          this.drawMochiItem(ctx, item.entity, item.proj, brilliance);
          break;
        case 'mochiLoadingOrb':
          this.drawMochiLoadingOrb(ctx, item.entity, item.proj, brilliance);
          break;
        case 'trunkNode':
          this.drawTrunkNode(ctx, item, palette, brilliance);
          break;
        case 'ribbonSeg':
          this.drawRibbonSegment(ctx, item, palette, brilliance);
          break;
        case 'treeTopper':
          this.drawTreeTopperStar(ctx, item.proj, palette, brilliance);
          break;
        case 'starCore':
          this.drawVortexStarCore(ctx, item.proj, palette, brilliance);
          break;
        case 'ornament':
          this.drawOrnamentItem(ctx, item.orn, item.proj, palette, brilliance);
          break;
        case 'artwork':
          this.drawArtworkFrameItem(ctx, item.frame, item.proj, item.halfW, item.halfH, palette, brilliance);
          break;
        case 'noteTag':
          this.drawNoteTagItem(ctx, item.note, item.index, item.proj, brilliance);
          break;
        case 'hearthSeat':
          this.drawHearthSeatPad(ctx, item.proj, item.seatIdx);
          break;
        case 'hearthFire':
          this.drawHearthBonfire(ctx, item.proj);
          break;
        default:
          break;
      }
    }

    if (!back3DDrawn) {
      this.draw3DMochiBatch(ctx, back3DMochis, batchOpts);
    }
    if (!front3DDrawn) {
      this.draw3DMochiBatch(ctx, front3DMochis, batchOpts);
    }

    // 10. 握拳聚能蓄力时在星核绘制金色坍缩聚焦刻度环
    if (this.burstCharge > 0.02) {
      this.drawBurstChargeCore(ctx, palette);
    }

    // 11. 水晶穹顶（Crystal Dome）半透明玻璃折射弧光与金属阶梯底座罩
    if (AppState.crystalDome && this.camera.fpBlend < 0.5) {
      this.drawCrystalDomeOverlay(ctx, palette, brilliance);
    }
  }

  /**
   * 绘制远景视差深空微星点
   */
  drawBackdropStars(ctx, brilliance) {
    const shiftX = Math.sin(this.camera.yaw) * 28;
    const shiftY = Math.sin(this.camera.pitch) * 18;

    for (let i = 0; i < this.bgStars.length; i++) {
      const st = this.bgStars[i];
      const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 1.3 + st.phase));
      const sx = ((st.nx * this.width + shiftX) % this.width + this.width) % this.width;
      const sy = ((st.ny * this.height + shiftY) % this.height + this.height) % this.height;

      ctx.fillStyle = toRgba(st.tint, twinkle * brilliance * 0.72);
      ctx.beginPath();
      ctx.arc(sx, sy, st.size, 0, TAU);
      ctx.fill();
    }

    // 星夜镜湖模式下的天际流星光弧
    if (AppState.mode === 'scatter' && this.meteors.length > 0) {
      for (const mt of this.meteors) {
        const p = mt.life / mt.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.85;
        const tailX = mt.x - mt.vx * 0.16;
        const tailY = mt.y - mt.vy * 0.16;
        const grad = ctx.createLinearGradient(tailX, tailY, mt.x, mt.y);
        grad.addColorStop(0, 'rgba(250, 247, 240, 0)');
        grad.addColorStop(0.65, toRgba('#E2B23E', alpha * 0.65));
        grad.addColorStop(1, toRgba('#FAF7F0', alpha));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(mt.x, mt.y);
        ctx.stroke();
      }
    }
  }

  /**
   * 绘制底部发光仪式圆环底座（3D 透视投影多边形环）
   */
  drawCeremonialPedestal(ctx, palette, brilliance) {
    const baseY = -238;
    const drawRing3D = (radius, strokeStyle, lineWidth, dashed = false) => {
      const segs = 56;
      ctx.save();
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      if (dashed) ctx.setLineDash([5, 7]);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        const p = this.projectPoint(Math.cos(a) * radius, baseY, Math.sin(a) * radius);
        if (!p.visible) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.sx, p.sy);
          started = true;
        } else {
          ctx.lineTo(p.sx, p.sy);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    // 底部柔和光盘垫层
    const cProj = this.projectPoint(0, baseY, 0);
    if (cProj.visible) {
      const rx = 285 * cProj.scale;
      const ry = Math.max(24, rx * 0.34);
      const pGrad = ctx.createRadialGradient(cProj.sx, cProj.sy, 4, cProj.sx, cProj.sy, rx);
      pGrad.addColorStop(0, toRgba(palette.secondary, 0.14 * brilliance));
      pGrad.addColorStop(0.55, toRgba(palette.primary, 0.07 * brilliance));
      pGrad.addColorStop(1, 'rgba(20, 20, 20, 0)');
      ctx.save();
      ctx.translate(cProj.sx, cProj.sy);
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    drawRing3D(258, 'rgba(52, 50, 46, 0.85)', 1.5, false);
    drawRing3D(226, toRgba(palette.secondary, 0.38 * brilliance), 1.4, false);
    drawRing3D(168, toRgba(palette.primary, 0.28 * brilliance), 1.1, true);

    // 12 个精密方位刻度点
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + this.time * 0.04;
      const p = this.projectPoint(Math.cos(a) * 258, baseY, Math.sin(a) * 258);
      if (p.visible) {
        ctx.fillStyle = i % 3 === 0 ? toRgba('#E2B23E', 0.78) : 'rgba(241, 237, 228, 0.35)';
        ctx.fillRect(p.sx - 1.8, p.sy - 1.8, 3.6, 3.6);
      }
    }
  }

  /**
   * 星夜镜湖专属：绘制动态同心水波涟漪与奶家成员实时镜面水下倒影
   */
  drawMirrorLakeSurfaceAndReflections(ctx, palette, brilliance) {
    const lakeY = -188;
    const cProj = this.projectPoint(0, lakeY, 0);
    if (cProj.visible) {
      const rx = 380 * cProj.scale;
      const lakeGrad = ctx.createRadialGradient(cProj.sx, cProj.sy, 10, cProj.sx, cProj.sy, rx);
      lakeGrad.addColorStop(0, toRgba(palette.primary, 0.2 * brilliance));
      lakeGrad.addColorStop(0.55, 'rgba(25, 53, 100, 0.16)');
      lakeGrad.addColorStop(1, 'rgba(20, 20, 20, 0)');
      ctx.save();
      ctx.translate(cProj.sx, cProj.sy);
      ctx.scale(1, 0.34);
      ctx.fillStyle = lakeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 绘制水波同心涟漪
    for (const rp of this.lakeRipples) {
      const segs = 40;
      ctx.strokeStyle = toRgba(palette.accent, rp.alpha * brilliance);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        const p = this.projectPoint(
          rp.x + Math.cos(a) * rp.radius,
          lakeY,
          rp.z + Math.sin(a) * rp.radius
        );
        if (!p.visible) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.sx, p.sy);
          started = true;
        } else {
          ctx.lineTo(p.sx, p.sy);
        }
      }
      ctx.stroke();
    }

    // 绘制奶家成员柔和半透明镜面水下倒影
    ctx.save();
    ctx.globalAlpha = 0.22 * brilliance;
    for (let i = 0; i < this.mochis.length; i += 1) {
      const m = this.mochis[i];
      const reflY = lakeY - (m.y - lakeY) * 0.72 - 14;
      const proj = this.projectPoint(
        m.x + Math.sin(this.time * 2.4 + m.phase) * 4,
        reflY,
        m.z
      );
      if (!proj.visible) continue;
      const r = m.baseRadius * proj.scale * 0.88;
      if (r < 3) continue;

      if (this.mochi3D ? this.mochi3D.supported : this.webglSupported) {
        const thumb = Mochi3DThumbnails.get(m.speciesId) || Mochi3DThumbnails.get('naiwa');
        if (thumb) {
          ctx.save();
          ctx.translate(proj.sx, proj.sy);
          ctx.rotate(-m.swayAngle * 0.5);
          ctx.scale(1.04, -0.76);
          const sz = r * 2.35;
          ctx.drawImage(thumb, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        continue;
      }

      drawMochiCharacter(ctx, {
        speciesId: m.speciesId,
        x: proj.sx,
        y: proj.sy,
        radius: r,
        scaleX: 1.06,
        scaleY: -0.78,
        rotation: -m.swayAngle * 0.5,
        glazeId: AppState.glaze,
        mood: AppState.mood,
        blink: 0,
        time: this.time,
        showHook: false,
        holdingCup: false,
        highlight: 0,
        brilliance: brilliance * 0.6,
        showShadow: false
      });
    }
    ctx.restore();
  }

  /**
   * 深空星图专属：在邻近奶家节点之间绘制细腻的半透明星图几何连线
   */
  drawConstellationLinks(ctx, palette, brilliance) {
    const maxDistSq = 128 * 128;
    ctx.save();
    ctx.lineWidth = 1.1;

    for (let i = 0; i < this.mochis.length; i++) {
      const a = this.mochis[i];
      const pa = this.projectPoint(a.x, a.y, a.z);
      if (!pa.visible) continue;

      let linksCount = 0;
      for (let j = i + 1; j < this.mochis.length && linksCount < 3; j++) {
        const b = this.mochis[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dz = a.z - b.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < maxDistSq) {
          const pb = this.projectPoint(b.x, b.y, b.z);
          if (!pb.visible) continue;
          const strength = (1 - Math.sqrt(dSq) / 128) * 0.42 * brilliance;
          ctx.strokeStyle = toRgba(palette.primary, strength);
          ctx.beginPath();
          ctx.moveTo(pa.sx, pa.sy);
          ctx.lineTo(pb.sx, pb.sy);
          ctx.stroke();

          // 连线中点精密刻度微光点
          if ((i + j) % 3 === 0) {
            const pulse = (this.time * 0.45 + i * 0.17) % 1;
            const mx = lerp(pa.sx, pb.sx, pulse);
            const my = lerp(pa.sy, pb.sy, pulse);
            ctx.fillStyle = toRgba('#E2B23E', strength * 1.6);
            ctx.fillRect(mx - 1.3, my - 1.3, 2.6, 2.6);
          }
          linksCount++;
        }
      }
    }
    ctx.restore();
  }

  /**
   * 双环星轨专属：绘制两条大倾角交叉椭圆行星轨道参考线
   */
  drawOrbitGuideRings(ctx, palette, brilliance) {
    for (let ringIndex = 0; ringIndex < 2; ringIndex++) {
      const rx = ringIndex === 0 ? 295 : 265;
      const rz = ringIndex === 0 ? 235 : 215;
      const tilt = ringIndex === 0 ? 0.58 : -0.62;
      const yawRot = ringIndex === 0 ? 0.32 : -0.46;
      const segs = 64;

      ctx.save();
      ctx.strokeStyle = toRgba(
        ringIndex === 0 ? palette.primary : palette.secondary,
        0.28 * brilliance
      );
      ctx.lineWidth = 1.25;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      let started = false;
      for (let s = 0; s <= segs; s++) {
        const theta = (s / segs) * TAU;
        const ox = Math.cos(theta) * rx;
        const oz = Math.sin(theta) * rz;
        const yTilted = -oz * Math.sin(tilt);
        const zTilted = oz * Math.cos(tilt);
        const wx = ox * Math.cos(yawRot) + zTilted * Math.sin(yawRot);
        const wy = yTilted;
        const wz = -ox * Math.sin(yawRot) + zTilted * Math.cos(yawRot);

        const p = this.projectPoint(wx, wy, wz);
        if (!p.visible) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.sx, p.sy);
          started = true;
        } else {
          ctx.lineTo(p.sx, p.sy);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * 将螺旋圣树内部发光树干柱、双股盘旋上升流光丝带与树顶立体四角星环加入 3D 深度排序队列
   */
  enqueueTreeArchitecture(queue, palette, brilliance) {
    if (AppState.collapsed) return;

    // 1. 内部柔和发光树干光柱分段（10 段垂直发光柱节，随吹气柔和迎风弯曲）
    for (let s = 0; s < 10; s++) {
      const y0 = -225 + s * 46;
      const y1 = y0 + 48;
      const r0 = s / 10;
      const r1 = (s + 1) / 10;
      const wind0 = this.windForce * Math.pow(r0, 1.35) * 74;
      const wind1 = this.windForce * Math.pow(r1, 1.35) * 74;
      const p0 = this.projectPoint(wind0, y0, 0);
      const p1 = this.projectPoint(wind1, y1, 0);
      if (p0.visible && p1.visible) {
        queue.push({
          kind: 'trunkNode',
          depth: (p0.depth + p1.depth) * 0.5,
          p0,
          p1,
          ratio: s / 10
        });
      }
    }

    // 2. 双股盘旋上升的流光丝带（每股 44 段，与树冠奶娃同步迎风摇曳）
    const tempoScale = 0.4 + (AppState.tempo / 100) * 0.85;
    const segCount = 44;
    for (let strand = 0; strand < 2; strand++) {
      const phaseOffset = strand * Math.PI;
      let prevProj = null;
      for (let s = 0; s <= segCount; s++) {
        const u = s / segCount;
        const wy = -212 + u * 452;
        const radius = (1 - Math.pow(u, 0.88)) * 238 + 18;
        const angle = u * TAU * 3.15 - this.time * 0.55 * tempoScale + phaseOffset;
        const flutter = this.windForce > 0.08 ? Math.sin(this.time * 8.5 + u * 7 + strand) * this.windForce * 9 : 0;
        const windBend = this.windForce * (20 + Math.pow(u, 1.25) * 68) + Math.sin(this.time * 1.6 + u * 5) * 4 + flutter;
        const wx = Math.cos(angle) * radius + windBend;
        const wz = Math.sin(angle) * radius;

        const proj = this.projectPoint(wx, wy, wz);
        if (prevProj && prevProj.visible && proj.visible) {
          queue.push({
            kind: 'ribbonSeg',
            depth: (prevProj.depth + proj.depth) * 0.5,
            p0: prevProj,
            p1: proj,
            strand,
            u
          });
        }
        prevProj = proj;
      }
    }

    // 3. 树顶旋转发光立体四角星环（Tree Topper，随树梢迎风弹性轻摆）
    const topperWind = this.windForce * 84;
    const topperDropY = 268 - Math.min(18, this.windForce * 11);
    const topProj = this.projectPoint(topperWind, topperDropY, 0);
    if (topProj.visible) {
      queue.push({
        kind: 'treeTopper',
        depth: topProj.depth,
        proj: topProj
      });
    }
  }

  /**
   * 围炉聚会专属：将篝火中心与 12 个发光圆桌席位加入 3D 深度排序队列
   */
  enqueueHearthElements(queue) {
    const fireProj = this.projectPoint(0, -220, 0);
    if (fireProj.visible) {
      queue.push({
        kind: 'hearthFire',
        depth: fireProj.depth,
        proj: fireProj
      });
    }

    const arcSpan = Math.PI * 1.66;
    for (let seatIdx = 0; seatIdx < 12; seatIdx++) {
      const angle = -arcSpan * 0.5 + (seatIdx / 11) * arcSpan + Math.PI;
      const sx = Math.sin(angle) * 198;
      const sz = -Math.cos(angle) * 198;
      const proj = this.projectPoint(sx, -234, sz);
      if (proj.visible) {
        queue.push({
          kind: 'hearthSeat',
          depth: proj.depth + 8,
          proj,
          seatIdx
        });
      }
    }
  }

  /**
   * 计算第 i 枚冬日信笺微光吊牌的三维世界位置
   */
  getNoteWorldPosition(index, totalNotes) {
    const mode = AppState.mode;
    const u = (index + 0.5) / Math.max(1, totalNotes);
    if (mode === 'tree') {
      const h = 0.18 + u * 0.66;
      const r = (1 - h) * 242 + 34;
      const ang = index * 1.85 + 1.2;
      return {
        x: Math.cos(ang) * r + this.windForce * 24,
        y: AppState.collapsed ? -215 : -190 + h * 390,
        z: Math.sin(ang) * r
      };
    }
    const ang = u * TAU + this.time * 0.12;
    return {
      x: Math.cos(ang) * 255,
      y: AppState.collapsed ? -215 : -30 + (index % 3) * 45,
      z: Math.sin(ang) * 235
    };
  }

  /**
   * 首屏 3D .glb 模型下载途中的 ~0.4 秒过渡光球（晶莹暖金星尘微光，彻底告别“先显示 2D 假人再变 3D”）
   */
  drawMochiLoadingOrb(ctx, m, proj, brilliance) {
    const r = Math.max(4, m.baseRadius * proj.scale * 0.72);
    const pulse = 0.78 + Math.sin(this.time * 5.2 + m.phase) * 0.22;
    ctx.save();
    const grad = ctx.createRadialGradient(proj.sx, proj.sy, 0, proj.sx, proj.sy, r * 1.35);
    grad.addColorStop(0, `rgba(255, 250, 230, ${(0.82 * pulse * brilliance).toFixed(3)})`);
    grad.addColorStop(0.38, `rgba(247, 203, 77, ${(0.42 * pulse * brilliance).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(226, 178, 62, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(proj.sx, proj.sy, r * 1.35, 0, TAU);
    ctx.fill();
    this.drawFourPointStar(ctx, proj.sx, proj.sy, Math.max(2.6, r * 0.28 * pulse), '#FFF9E2');
    ctx.restore();
  }

  /**
   * 批量合成一层真 3D (.glb PBR) 奶家实例至主舞台画布（含脚底柔和接触托影与稀有融合星环）
   */
  draw3DMochiBatch(ctx, items, batchOpts) {
    if (!items || items.length === 0 || !this.mochi3D) return;

    // 1. 绘制脚底柔和空间接触阴影与稀有双员融合背光光环
    for (let i = 0; i < items.length; i++) {
      const { entity: m, proj } = items[i];
      const r = m.baseRadius * proj.scale;
      if (r < 2) continue;

      if (!m.gustAirborne) {
        const sx = Math.max(3, r * 0.78);
        const sy = Math.max(1.5, r * 0.24);
        const footY = proj.sy + r * 1.12;
        ctx.save();
        ctx.translate(proj.sx, footY);
        ctx.scale(1, sy / sx);
        const shGrad = ctx.createRadialGradient(0, 0, sx * 0.08, 0, 0, sx);
        shGrad.addColorStop(0, 'rgba(10, 8, 6, 0.42)');
        shGrad.addColorStop(0.58, 'rgba(14, 12, 10, 0.18)');
        shGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.arc(0, 0, sx, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      if (m.isRareFusion) {
        ctx.save();
        const auraGrad = ctx.createRadialGradient(proj.sx, proj.sy, r * 0.3, proj.sx, proj.sy, r * 1.8);
        auraGrad.addColorStop(0, 'rgba(226, 178, 62, 0.42)');
        auraGrad.addColorStop(0.65, 'rgba(232, 67, 31, 0.14)');
        auraGrad.addColorStop(1, 'rgba(226, 178, 62, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(proj.sx, proj.sy, r * 1.8, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. WebGL 硬件实例化渲染该批次全部 32k 面真 3D 奶娃并合成至 #stageCanvas
    const glCanvas = this.mochi3D.renderEntitiesBatch(items, batchOpts);
    if (glCanvas) {
      ctx.drawImage(glCanvas, 0, 0, this.width, this.height);
    }
  }

  /**
   * 绘制单只《奶家族谱》2D 矢量兜底软体实体（仅在首屏 .glb 异步加载最初数帧作为平滑过渡）
   */
  drawMochiItem(ctx, m, proj, brilliance) {
    const r = m.baseRadius * proj.scale;
    if (r < 1.8) return;

    // 软体体积近似守恒：scaleY 拉伸时 scaleX 收缩，反之横向鼓起
    const scaleY = clamp(1 + m.squash, 0.56, 1.55);
    const scaleX = clamp(1 / Math.sqrt(scaleY), 0.68, 1.44);

    // 眨眼平滑三角脉冲 0 -> 1 -> 0
    let blinkVal = 0;
    if (m.blinkProgress >= 0) {
      blinkVal = m.blinkProgress < 0.5 ? m.blinkProgress * 2 : (1 - m.blinkProgress) * 2;
    }

    const activeMood = m.surprisedTimer > 0 ? 'surprised' : AppState.mood;
    const isHovered =
      !this.pointer.isDown &&
      Math.hypot(this.pointer.hoverX - proj.sx, this.pointer.hoverY - proj.sy) < r * 1.05;
    const highlight = clamp(m.highlight + (isHovered ? 0.35 : 0), 0, 1);

    // 稀有融合大号闪光成员背光光环
    if (m.isRareFusion) {
      ctx.save();
      const auraGrad = ctx.createRadialGradient(proj.sx, proj.sy, r * 0.3, proj.sx, proj.sy, r * 1.65);
      auraGrad.addColorStop(0, 'rgba(226, 178, 62, 0.38)');
      auraGrad.addColorStop(0.65, 'rgba(232, 67, 31, 0.12)');
      auraGrad.addColorStop(1, 'rgba(226, 178, 62, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(proj.sx, proj.sy, r * 1.65, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    drawMochiCharacter(ctx, {
      speciesId: m.speciesId,
      x: proj.sx,
      y: proj.sy,
      radius: r,
      scaleX,
      scaleY,
      rotation: m.swayAngle,
      glazeId: AppState.glaze,
      mood: activeMood,
      blink: blinkVal,
      time: this.time + m.phase,
      showHook: false,
      holdingCup: m.holdingCup,
      highlight,
      brilliance,
      festiveSeed: (m.index ?? 0) + 1
    });

    // 稀有融合角色头顶环绕两颗金色微星芒
    if (m.isRareFusion) {
      for (let s = 0; s < 2; s++) {
        const a = this.time * 2.2 + s * Math.PI;
        const sx = proj.sx + Math.cos(a) * r * 1.05;
        const sy = proj.sy - r * 1.08 + Math.sin(a) * r * 0.22;
        this.drawFourPointStar(ctx, sx, sy, Math.max(3.5, r * 0.18), '#E2B23E');
      }
    }
  }

  /**
   * 绘制树体内部柔和发光树干光柱节点
   */
  drawTrunkNode(ctx, item, palette, brilliance) {
    const { p0, p1, ratio } = item;
    const width = Math.max(2, (14 - ratio * 9) * p0.scale);
    const grad = ctx.createLinearGradient(p0.sx, p0.sy, p1.sx, p1.sy);
    grad.addColorStop(0, toRgba(palette.secondary, 0.26 * brilliance));
    grad.addColorStop(1, toRgba(palette.primary, 0.18 * brilliance));

    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 绘制双股盘旋流光丝带分段
   */
  drawRibbonSegment(ctx, item, palette, brilliance) {
    const { p0, p1, strand, u } = item;
    const shimmer = 0.55 + 0.45 * Math.sin(u * 14 - this.time * 3.2 + strand * 2.1);
    const baseColor = strand === 0 ? palette.ribbon : palette.secondary;
    const alpha = (0.28 + shimmer * 0.46) * brilliance * (1 - u * 0.15);
    const thickness = Math.max(1.2, (5.4 - u * 2.4) * p0.scale);

    ctx.save();
    ctx.strokeStyle = toRgba(baseColor, alpha);
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 绘制树顶旋转发光立体四角星环（Tree Topper）
   */
  drawTreeTopperStar(ctx, proj, palette, brilliance) {
    const r = 34 * proj.scale;
    const rot = this.time * (this.reducedMotion ? 0.25 : 0.85);

    ctx.save();
    ctx.translate(proj.sx, proj.sy);

    // 柔和日冕光晕
    const halo = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 2.4);
    halo.addColorStop(0, toRgba('#FAF7F0', 0.65 * brilliance));
    halo.addColorStop(0.38, toRgba('#E2B23E', 0.36 * brilliance));
    halo.addColorStop(1, 'rgba(226, 178, 62, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.4, 0, TAU);
    ctx.fill();

    // 正交双层精密金属星环
    ctx.strokeStyle = toRgba('#E2B23E', 0.85 * brilliance);
    ctx.lineWidth = Math.max(1.2, 2.0 * proj.scale);
    ctx.save();
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.18, r * 0.44, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = toRgba(palette.primary, 0.72 * brilliance);
    ctx.save();
    ctx.rotate(-rot * 0.75 + 0.8);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.38, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // 中央立体锐角四角主星与副星芒
    this.drawFourPointStar(ctx, 0, 0, r * 0.98, '#E2B23E');
    ctx.save();
    ctx.rotate(Math.PI * 0.25);
    this.drawFourPointStar(ctx, 0, 0, r * 0.52, '#FAF7F0');
    ctx.restore();

    ctx.restore();
  }

  /**
   * 绘制双环星轨中心悬浮的多层璀璨发光星核
   */
  drawVortexStarCore(ctx, proj, palette, brilliance) {
    const r = 48 * proj.scale;
    const rot = this.time * (this.reducedMotion ? 0.2 : 0.7);

    ctx.save();
    ctx.translate(proj.sx, proj.sy);

    const corona = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 2.6);
    corona.addColorStop(0, toRgba('#FAF7F0', 0.9 * brilliance));
    corona.addColorStop(0.28, toRgba('#E2B23E', 0.62 * brilliance));
    corona.addColorStop(0.62, toRgba(palette.primary, 0.26 * brilliance));
    corona.addColorStop(1, 'rgba(20, 20, 20, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.6, 0, TAU);
    ctx.fill();

    // 三层陀螺仪赤道刻度环
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.rotate(rot * (k % 2 === 0 ? 1 : -1.2) + k * 1.05);
      ctx.strokeStyle = toRgba(k === 0 ? '#E2B23E' : palette.primary, (0.78 - k * 0.15) * brilliance);
      ctx.lineWidth = Math.max(1.2, (2.2 - k * 0.3) * proj.scale);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (1.1 + k * 0.24), r * (0.38 + k * 0.12), 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 炽热实体核心球与十字星芒
    const coreBall = ctx.createRadialGradient(-r * 0.15, -r * 0.15, r * 0.05, 0, 0, r * 0.58);
    coreBall.addColorStop(0, '#FAF7F0');
    coreBall.addColorStop(0.55, '#E2B23E');
    coreBall.addColorStop(1, '#C99A2E');
    ctx.fillStyle = coreBall;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, TAU);
    ctx.fill();

    this.drawFourPointStar(ctx, 0, 0, r * 0.92, '#FAF7F0');
    ctx.restore();
  }

  /**
   * 绘制圣诞冰晶雪花、琉璃圣诞红绿金彩球或星芒棱晶小挂饰
   */
  drawOrnamentItem(ctx, orn, proj, palette, brilliance) {
    const r = orn.size * proj.scale;
    if (r < 1.5) return;

    ctx.save();
    ctx.translate(proj.sx, proj.sy);

    if (orn.kind === 'snowflake') {
      // 发光立体六角冰晶圣诞雪花吊坠
      const rot = this.time * 0.45 + orn.phase;
      if (AppState.mode === 'tree' && !AppState.collapsed) {
        ctx.strokeStyle = 'rgba(245, 212, 118, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.35);
        ctx.lineTo(0, -r * 0.85);
        ctx.stroke();
      }
      ctx.rotate(rot);
      const glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.35);
      glow.addColorStop(0, 'rgba(255, 252, 240, 0.55)');
      glow.addColorStop(0.55, 'rgba(182, 232, 255, 0.22)');
      glow.addColorStop(1, 'rgba(182, 232, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.35, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = toRgba('#FFFDF6', 0.88 * brilliance);
      ctx.lineWidth = Math.max(1.0, 1.5 * proj.scale);
      ctx.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.58);
        ctx.lineTo(-r * 0.24, -r * 0.78);
        ctx.moveTo(0, -r * 0.58);
        ctx.lineTo(r * 0.24, -r * 0.78);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#FFE999';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.2, r * 0.2), 0, TAU);
      ctx.fill();
    } else if (orn.kind === 'diamond') {
      // 圣诞暖金/冰蓝八面体星芒水晶吊坠
      const spin = Math.sin(this.time * 1.6 + orn.phase) * 0.32;
      const w = r * (0.72 + Math.abs(spin) * 0.32);
      const h = r * 1.32;

      if (AppState.mode === 'tree' && !AppState.collapsed) {
        ctx.strokeStyle = 'rgba(226, 178, 62, 0.48)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -h - 6 * proj.scale);
        ctx.lineTo(0, -h);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(w, 0);
      ctx.lineTo(0, h);
      ctx.lineTo(-w, 0);
      ctx.closePath();
      ctx.fillStyle = toRgba('#FFF6D6', 0.82 * brilliance);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(w, 0);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = toRgba(orn.index % 2 === 0 ? '#E8431F' : palette.primary, 0.45 * brilliance);
      ctx.fill();

      ctx.strokeStyle = toRgba('#FAF7F0', 0.85 * brilliance);
      ctx.lineWidth = Math.max(0.8, 1.05 * proj.scale);
      ctx.stroke();
    } else {
      // 经典高光琉璃圣诞三色彩球（圣诞红、松林祖母绿、香槟鎏金）
      const xmasColors = [
        { hi: '#FF9E8A', mid: '#DC2F1E', deep: '#6E0E06' }, // 圣诞红
        { hi: '#9EE8BE', mid: '#268758', deep: '#0E3B24' }, // 圣诞松林绿
        { hi: '#FFF6BA', mid: '#E6AE2E', deep: '#754D08' }  // 香槟暖金
      ];
      const scheme = xmasColors[orn.index % xmasColors.length];
      const grad = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, 0, 0, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.22, scheme.hi);
      grad.addColorStop(0.62, scheme.mid);
      grad.addColorStop(1, scheme.deep);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();

      // 彩球腰线金纹装饰与顶部金属挂帽
      ctx.strokeStyle = 'rgba(255, 236, 168, 0.55)';
      ctx.lineWidth = Math.max(0.7, r * 0.1);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0.25, Math.PI - 0.25);
      ctx.stroke();

      ctx.fillStyle = '#E2B23E';
      ctx.fillRect(-r * 0.24, -r * 1.16, r * 0.48, r * 0.24);
    }

    ctx.restore();
  }

  /**
   * 同步解析并缓存 AppState.artworks[index] 中的用户主动上传图片（未上传时返回 null，使用 3D 圣诞主题挂饰）
   */
  resolveArtworkSource(index) {
    const raw = AppState.artworks?.[index];
    if (!raw) {
      return null;
    }
    if (raw instanceof HTMLImageElement || raw instanceof HTMLCanvasElement) {
      return raw;
    }

    const srcStr =
      typeof raw === 'string'
        ? raw
        : raw.dataUrl || raw.src || raw.url || null;
    if (!srcStr) {
      return null;
    }

    const slot = this.userArtworkCache[index % this.userArtworkCache.length];
    if (slot.raw !== srcStr) {
      slot.raw = srcStr;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = srcStr;
      slot.img = img;
    }
    if (slot.img && slot.img.complete && slot.img.naturalWidth > 0) {
      return slot.img;
    }
    return null;
  }

  /**
   * 绘制 6 种高精度 3D 立体圣诞主题大挂饰（彻底取代原有的白色方形相框！）
   * 0: 姜饼人 | 1: 红白拐杖糖 | 2: 鎏金双铃铛配冬青果 | 3: 立体蝴蝶结圣诞礼盒 | 4: 雪绒圣诞红短袜 | 5: 翠绿松针圣诞花环
   * 若用户主动上传了自定义图片，则以圣诞金色松针花环圆章包裹展示
   */
  drawArtworkFrameItem(ctx, frame, proj, halfW, halfH, palette, brilliance) {
    if (halfW < 3) return;
    const sway = Math.sin(this.time * 1.5 + frame.phase) * 0.08 * (1 - frame.focusBlend) + this.windForce * 0.18;
    const userImg = this.resolveArtworkSource(frame.index);
    const r = halfW * 1.05;

    ctx.save();
    ctx.translate(proj.sx, proj.sy);
    ctx.rotate(sway);

    // 顶部金色圣诞挂丝与小吊环
    if (AppState.mode === 'tree' && !AppState.collapsed && frame.focusBlend < 0.2) {
      ctx.strokeStyle = 'rgba(245, 208, 107, 0.68)';
      ctx.lineWidth = Math.max(0.9, 1.3 * proj.scale);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.32);
      ctx.lineTo(0, -r * 0.92);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.96, Math.max(1.5, r * 0.12), 0, TAU);
      ctx.stroke();
    }

    // 温暖圣诞星光背晕
    const halo = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.45);
    halo.addColorStop(0, toRgba('#FFE89E', (0.28 + frame.focusBlend * 0.32) * brilliance));
    halo.addColorStop(1, 'rgba(255, 232, 158, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, TAU);
    ctx.fill();

    // 若用户自己上传了照片：绘制在圣诞松针鎏金圆章内（零白边方框）
    if (userImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, TAU);
      ctx.clip();
      const sw = userImg.naturalWidth || userImg.width || 100;
      const sh = userImg.naturalHeight || userImg.height || 100;
      const side = Math.min(sw, sh);
      ctx.drawImage(userImg, (sw - side) * 0.5, (sh - side) * 0.5, side, side, -r * 0.82, -r * 0.82, r * 1.64, r * 1.64);
      ctx.restore();

      ctx.strokeStyle = '#268758';
      ctx.lineWidth = Math.max(2, r * 0.2);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = '#F5C84C';
      ctx.lineWidth = Math.max(1, r * 0.07);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, TAU);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const kind = frame.index % 6;

    if (kind === 0) {
      // === 0. 3D 圣诞姜饼人小饼干（Gingerbread Man） ===
      const cookieGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.35, r * 0.08, 0, 0, r * 1.15);
      cookieGrad.addColorStop(0, '#E8A55D');
      cookieGrad.addColorStop(0.55, '#BE7331');
      cookieGrad.addColorStop(1, '#7A4113');

      ctx.fillStyle = cookieGrad;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 手脚圆胶囊与圆头身体
      const drawLimb = (x1, y1, x2, y2, w) => {
        ctx.save();
        ctx.strokeStyle = cookieGrad;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      };
      drawLimb(-r * 0.62, -r * 0.08, r * 0.62, -r * 0.08, r * 0.34); // 张开双臂
      drawLimb(-r * 0.12, r * 0.22, -r * 0.38, r * 0.82, r * 0.36);  // 左腿
      drawLimb(r * 0.12, r * 0.22, r * 0.38, r * 0.82, r * 0.36);   // 右腿
      drawLimb(0, -r * 0.24, 0, r * 0.32, r * 0.56);                 // 躯干

      // 圆滚滚姜饼头
      ctx.beginPath();
      ctx.arc(0, -r * 0.52, r * 0.38, 0, TAU);
      ctx.fill();

      // 奶油白糖霜手腕脚踝波浪线
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = Math.max(1.1, r * 0.09);
      for (const sx of [-r * 0.54, r * 0.54]) {
        ctx.beginPath();
        ctx.moveTo(sx, -r * 0.20);
        ctx.lineTo(sx, r * 0.04);
        ctx.stroke();
      }
      for (const lx of [-r * 0.33, r * 0.33]) {
        ctx.beginPath();
        ctx.moveTo(lx - r * 0.11, r * 0.72);
        ctx.lineTo(lx + r * 0.11, r * 0.72);
        ctx.stroke();
      }

      // 姜饼人糖霜豆豆眼与笑脸
      ctx.fillStyle = '#2B1608';
      ctx.beginPath();
      ctx.arc(-r * 0.13, -r * 0.56, Math.max(1, r * 0.055), 0, TAU);
      ctx.arc(r * 0.13, -r * 0.56, Math.max(1, r * 0.055), 0, TAU);
      ctx.fill();

      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = Math.max(1, r * 0.065);
      ctx.beginPath();
      ctx.arc(0, -r * 0.48, r * 0.14, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // 红色蝴蝶领结 + 红绿糖豆小纽扣
      ctx.fillStyle = '#E63322';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.18);
      ctx.lineTo(-r * 0.17, -r * 0.26);
      ctx.lineTo(-r * 0.17, -r * 0.10);
      ctx.closePath();
      ctx.moveTo(0, -r * 0.18);
      ctx.lineTo(r * 0.17, -r * 0.26);
      ctx.lineTo(r * 0.17, -r * 0.10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#2AA866';
      ctx.beginPath();
      ctx.arc(0, r * 0.06, Math.max(1.2, r * 0.085), 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#E63322';
      ctx.beginPath();
      ctx.arc(0, r * 0.28, Math.max(1.2, r * 0.085), 0, TAU);
      ctx.fill();
    } else if (kind === 1) {
      // === 1. 3D 红白螺旋圣诞拐杖糖（Candy Cane） ===
      ctx.save();
      ctx.rotate(0.18);
      const caneW = r * 0.34;
      const buildCanePath = () => {
        ctx.beginPath();
        ctx.arc(-r * 0.12, -r * 0.38, r * 0.34, Math.PI, 0, false);
        ctx.lineTo(r * 0.22, r * 0.78);
      };

      // 奶油白琉璃糖底杆
      ctx.strokeStyle = '#FFF9F0';
      ctx.lineWidth = caneW;
      ctx.lineCap = 'round';
      buildCanePath();
      ctx.stroke();

      // 圣诞红斜条纹分段叠加
      ctx.strokeStyle = '#E02819';
      ctx.lineWidth = caneW * 0.98;
      ctx.setLineDash([r * 0.22, r * 0.22]);
      buildCanePath();
      ctx.stroke();
      ctx.setLineDash([]);

      // 立体高光玻璃糖釉亮线
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = Math.max(1, caneW * 0.24);
      buildCanePath();
      ctx.stroke();

      // 腰部翠绿冬青叶与金色蝴蝶结
      ctx.fillStyle = '#258A55';
      ctx.beginPath();
      ctx.ellipse(r * 0.06, r * 0.06, r * 0.24, r * 0.11, -0.45, 0, TAU);
      ctx.ellipse(r * 0.34, r * 0.14, r * 0.24, r * 0.11, 0.45, 0, TAU);
      ctx.fill();

      ctx.fillStyle = '#F7C942';
      ctx.beginPath();
      ctx.arc(r * 0.21, r * 0.10, r * 0.12, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (kind === 2) {
      // === 2. 3D 鎏金圣诞铃铛配冬青叶红果（Golden Jingle Bell & Holly） ===
      // 铃铛主体圆顶梯形钟身
      const bellGrad = ctx.createRadialGradient(-r * 0.24, -r * 0.12, r * 0.08, 0, r * 0.1, r * 0.98);
      bellGrad.addColorStop(0, '#FFF9C4');
      bellGrad.addColorStop(0.42, '#F5C438');
      bellGrad.addColorStop(0.82, '#C48414');
      bellGrad.addColorStop(1, '#784A05');

      ctx.fillStyle = bellGrad;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.56);
      ctx.bezierCurveTo(r * 0.52, -r * 0.56, r * 0.56, r * 0.15, r * 0.76, r * 0.52);
      ctx.quadraticCurveTo(0, r * 0.72, -r * 0.76, r * 0.52);
      ctx.bezierCurveTo(-r * 0.56, r * 0.15, -r * 0.52, -r * 0.56, 0, -r * 0.56);
      ctx.closePath();
      ctx.fill();

      // 铃口底部暗腔与金色铃舌圆珠
      ctx.fillStyle = '#5E3704';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.55, r * 0.66, r * 0.16, 0, 0, TAU);
      ctx.fill();

      ctx.fillStyle = '#FFE680';
      ctx.beginPath();
      ctx.arc(Math.sin(this.time * 3 + frame.phase) * r * 0.12, r * 0.62, r * 0.17, 0, TAU);
      ctx.fill();

      // 顶部两片翠绿冬青叶 + 三颗晶莹圣诞红果
      for (const dir of [-1, 1]) {
        const leafGrad = ctx.createLinearGradient(0, -r * 0.7, dir * r * 0.65, -r * 0.4);
        leafGrad.addColorStop(0, '#4FD18B');
        leafGrad.addColorStop(1, '#186B3E');
        ctx.fillStyle = leafGrad;
        ctx.beginPath();
        ctx.ellipse(dir * r * 0.34, -r * 0.56, r * 0.34, r * 0.16, dir * 0.42, 0, TAU);
        ctx.fill();
      }
      for (const [bx, by] of [[0, -r * 0.66], [-r * 0.13, -r * 0.52], [r * 0.13, -r * 0.52]]) {
        ctx.fillStyle = '#EA2B1F';
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.13, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(bx - r * 0.04, by - r * 0.04, r * 0.04, 0, TAU);
        ctx.fill();
      }
    } else if (kind === 3) {
      // === 3. 3D 圣诞蝴蝶结立体礼物盒（Holiday Gift Box） ===
      const isRedBox = frame.index % 2 === 1;
      const boxHi = isRedBox ? '#FF6247' : '#3AB87A';
      const boxMid = isRedBox ? '#D62818' : '#1E7D4D';
      const boxLo = isRedBox ? '#8F1308' : '#0F4A2B';
      const w = r * 0.72;
      const h = r * 0.66;

      // 礼盒盒身立体渐变
      const bGrad = ctx.createLinearGradient(-w, -h * 0.5, w, h);
      bGrad.addColorStop(0, boxHi);
      bGrad.addColorStop(0.55, boxMid);
      bGrad.addColorStop(1, boxLo);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.roundRect(-w, -h * 0.45, w * 2, h * 1.35, r * 0.12);
      ctx.fill();

      // 十字香槟金立体宽丝带
      const ribGrad = ctx.createLinearGradient(-w, 0, w, 0);
      ribGrad.addColorStop(0, '#FCE488');
      ribGrad.addColorStop(0.5, '#FFF6C4');
      ribGrad.addColorStop(1, '#CC9218');
      ctx.fillStyle = ribGrad;
      ctx.fillRect(-r * 0.16, -h * 0.45, r * 0.32, h * 1.35);
      ctx.fillRect(-w, h * 0.10, w * 2, r * 0.26);

      // 盒盖外沿阴影与盒盖本体
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.fillRect(-w * 1.03, -h * 0.22, w * 2.06, r * 0.1);

      ctx.fillStyle = boxHi;
      ctx.beginPath();
      ctx.roundRect(-w * 1.06, -h * 0.56, w * 2.12, h * 0.36, r * 0.09);
      ctx.fill();
      ctx.fillStyle = ribGrad;
      ctx.fillRect(-r * 0.17, -h * 0.56, r * 0.34, h * 0.36);

      // 盒顶饱满双环金色蝴蝶结
      ctx.strokeStyle = '#F7CB45';
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(-r * 0.26, -h * 0.72, r * 0.24, r * 0.15, -0.35, 0, TAU);
      ctx.ellipse(r * 0.26, -h * 0.72, r * 0.24, r * 0.15, 0.35, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#FFE994';
      ctx.beginPath();
      ctx.arc(0, -h * 0.64, r * 0.13, 0, TAU);
      ctx.fill();
    } else if (kind === 4) {
      // === 4. 3D 雪绒圣诞红毛绒袜（Plush Christmas Stocking） ===
      const sockGrad = ctx.createRadialGradient(-r * 0.2, 0, r * 0.1, 0, r * 0.2, r * 1.1);
      sockGrad.addColorStop(0, '#FF634A');
      sockGrad.addColorStop(0.55, '#D92616');
      sockGrad.addColorStop(1, '#8A1107');

      // 立体 L 形圆胖圣诞短袜身
      ctx.fillStyle = sockGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, -r * 0.45);
      ctx.lineTo(r * 0.34, -r * 0.45);
      ctx.lineTo(r * 0.32, r * 0.32);
      ctx.quadraticCurveTo(r * 0.32, r * 0.80, -r * 0.12, r * 0.80);
      ctx.lineTo(-r * 0.52, r * 0.78);
      ctx.quadraticCurveTo(-r * 0.82, r * 0.76, -r * 0.78, r * 0.46);
      ctx.quadraticCurveTo(-r * 0.74, r * 0.20, -r * 0.32, r * 0.18);
      ctx.closePath();
      ctx.fill();

      // 奶油白袜尖色块与金色六角星雪花点缀
      ctx.fillStyle = '#FAF5EA';
      ctx.beginPath();
      ctx.arc(-r * 0.62, r * 0.54, r * 0.21, 0.6, Math.PI * 1.55);
      ctx.fill();

      this.drawFourPointStar(ctx, r * 0.02, r * 0.14, r * 0.24, '#FFE68A');

      // 顶部蓬松云朵感雪白毛绒袜口
      const cuffGrad = ctx.createLinearGradient(0, -r * 0.72, 0, -r * 0.28);
      cuffGrad.addColorStop(0, '#FFFFFF');
      cuffGrad.addColorStop(0.7, '#F2ECE1');
      cuffGrad.addColorStop(1, '#CFC5B4');
      ctx.fillStyle = cuffGrad;
      ctx.beginPath();
      ctx.roundRect(-r * 0.44, -r * 0.68, r * 0.88, r * 0.34, r * 0.16);
      ctx.fill();
    } else {
      // === 5. 3D 翠绿松针冬青圣诞花环（Christmas Holly Wreath） ===
      // 立体蓬松松针圆环（由 12 团高光松绿圆簇环绕组成）
      const ringR = r * 0.62;
      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * TAU;
        const px = Math.cos(ang) * ringR;
        const py = Math.sin(ang) * ringR;
        const pineGrad = ctx.createRadialGradient(px - r * 0.08, py - r * 0.08, r * 0.02, px, py, r * 0.32);
        pineGrad.addColorStop(0, '#5CE098');
        pineGrad.addColorStop(0.55, '#1F854D');
        pineGrad.addColorStop(1, '#0D4526');
        ctx.fillStyle = pineGrad;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.27, 0, TAU);
        ctx.fill();
      }

      // 花环上点缀的金红小彩珠
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * TAU + 0.4;
        const bx = Math.cos(ang) * ringR;
        const by = Math.sin(ang) * ringR;
        ctx.fillStyle = b % 2 === 0 ? '#FFE169' : '#FF4733';
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.105, 0, TAU);
        ctx.fill();
      }

      // 顶部饱满圣诞红缎带蝴蝶结
      const bowY = -ringR * 0.92;
      ctx.fillStyle = '#E62E1E';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, bowY, r * 0.24, r * 0.15, -0.3, 0, TAU);
      ctx.ellipse(r * 0.25, bowY, r * 0.24, r * 0.15, 0.3, 0, TAU);
      ctx.fill();
      // 两条垂下的红色燕尾飘带
      ctx.lineWidth = Math.max(1.5, r * 0.12);
      ctx.strokeStyle = '#C92012';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.06, bowY + r * 0.06);
      ctx.lineTo(-r * 0.22, bowY + r * 0.42);
      ctx.moveTo(r * 0.06, bowY + r * 0.06);
      ctx.lineTo(r * 0.22, bowY + r * 0.42);
      ctx.stroke();

      ctx.fillStyle = '#FFE47A';
      ctx.beginPath();
      ctx.arc(0, bowY, r * 0.12, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * 绘制树梢悬挂的圣诞火漆祝福小信封挂饰
   */
  drawNoteTagItem(ctx, note, index, proj, brilliance) {
    const w = 20 * proj.scale;
    const h = 14.5 * proj.scale;
    if (w < 2.5) return;

    const themeColors = {
      custard: { env: '#FFF3D1', flap: '#F7DC9C', seal: '#DC2A1A' },
      blush: { env: '#FFE3E8', flap: '#F7C1CB', seal: '#C92012' },
      mint: { env: '#DDF5E6', flap: '#B5E3C7', seal: '#DC2A1A' },
      night: { env: '#D93020', flap: '#B51F12', seal: '#F7CB45' }
    };
    const tc = themeColors[note?.theme] || themeColors.custard;
    const swing = Math.sin(this.time * 1.9 + index * 1.3) * 0.1 + this.windForce * 0.25;

    ctx.save();
    ctx.translate(proj.sx, proj.sy);
    ctx.rotate(swing);

    // 金色挂丝
    ctx.strokeStyle = toRgba('#F5CA48', 0.72 * brilliance);
    ctx.lineWidth = Math.max(0.8, 1.1 * proj.scale);
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.92);
    ctx.lineTo(0, -h * 0.5);
    ctx.stroke();

    // 圆角温馨圣诞小信封主体
    ctx.fillStyle = tc.env;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, Math.max(1, 2.2 * proj.scale));
    ctx.fill();

    // 信封三角折盖
    ctx.fillStyle = tc.flap;
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -h * 0.48);
    ctx.lineTo(0, h * 0.08);
    ctx.lineTo(w * 0.48, -h * 0.48);
    ctx.closePath();
    ctx.fill();

    // 中央立体圣诞火漆小圆印
    ctx.fillStyle = tc.seal;
    ctx.beginPath();
    ctx.arc(0, h * 0.06, Math.max(1.2, h * 0.22), 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  /**
   * 绘制围炉聚会 12 个发光圆桌席位光垫
   */
  drawHearthSeatPad(ctx, proj, seatIdx) {
    const rx = 24 * proj.scale;
    const ry = Math.max(5, rx * 0.42);
    ctx.save();
    ctx.translate(proj.sx, proj.sy);
    ctx.fillStyle = 'rgba(226, 178, 62, 0.18)';
    ctx.strokeStyle = seatIdx % 2 === 0 ? 'rgba(226, 178, 62, 0.65)' : 'rgba(128, 169, 202, 0.52)';
    ctx.lineWidth = Math.max(1, 1.5 * proj.scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 绘制围炉夜话中央立体篝火圆桌与跃动几何火焰
   */
  drawHearthBonfire(ctx, proj) {
    const s = proj.scale * (1 + this.toastFlash * 0.25);
    ctx.save();
    ctx.translate(proj.sx, proj.sy);

    // 环形暖炭圆桌石台基座
    ctx.fillStyle = '#1E1E1E';
    ctx.strokeStyle = '#E2B23E';
    ctx.lineWidth = Math.max(1.2, 2.0 * proj.scale);
    ctx.beginPath();
    ctx.ellipse(0, 10 * proj.scale, 58 * proj.scale, 22 * proj.scale, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // 交叉柴火几何横木
    ctx.strokeStyle = '#75411D';
    ctx.lineWidth = Math.max(3, 6.5 * proj.scale);
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(-24 * proj.scale, 8 * proj.scale);
    ctx.lineTo(24 * proj.scale, -2 * proj.scale);
    ctx.moveTo(22 * proj.scale, 9 * proj.scale);
    ctx.lineTo(-22 * proj.scale, -1 * proj.scale);
    ctx.stroke();

    // 三层动态跃动包豪斯几何火焰（外焰朱砂红 -> 中焰赭金 -> 内焰暖米白）
    const flicker1 = Math.sin(this.time * 9.5) * 5 * s;
    const flicker2 = Math.cos(this.time * 12.2) * 4 * s;

    const drawFlameLayer = (w, h, offsetX, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-w, 4 * s);
      ctx.quadraticCurveTo(-w * 0.9, -h * 0.55, offsetX, -h);
      ctx.quadraticCurveTo(w * 0.9, -h * 0.55, w, 4 * s);
      ctx.closePath();
      ctx.fill();
    };

    drawFlameLayer(24 * s, 54 * s + flicker1, flicker2 * 0.6, 'rgba(232, 67, 31, 0.86)');
    drawFlameLayer(17 * s, 40 * s - flicker2, -flicker1 * 0.5, '#E2B23E');
    drawFlameLayer(9.5 * s, 24 * s + flicker1 * 0.4, flicker2 * 0.3, '#FAF7F0');

    ctx.restore();
  }

  /**
   * 握拳聚能蓄力时绘制中心坍缩能量刻度环
   */
  drawBurstChargeCore(ctx, palette) {
    const p = this.projectPoint(0, 0, 0);
    if (!p.visible) return;
    const r = (95 - this.burstCharge * 52) * this.stageScale;
    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.rotate(this.time * 4.5);
    ctx.strokeStyle = toRgba('#E2B23E', this.burstCharge * 0.85);
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(12, r), 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = toRgba(palette.primary, this.burstCharge * 0.65);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, r * 0.55), 0, TAU * this.burstCharge);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 绘制环境装置外围的半透明水晶穹顶（Crystal Dome：玻璃折射弧光、顶部高光月牙与底座金属托盘）
   */
  drawCrystalDomeOverlay(ctx, palette, brilliance) {
    const domeR = Math.min(this.width * 0.39, this.height * 0.42);
    const domeCX = this.cx;
    const domeCY = this.cy - this.height * 0.01;
    const baseBottomY = domeCY + domeR * 0.86;
    const baseHalfW = domeR * 0.84;

    ctx.save();

    // 1. 底部厚重金属与黑曜石阶梯托盘底座
    const trayGrad = ctx.createLinearGradient(domeCX - baseHalfW, baseBottomY, domeCX + baseHalfW, baseBottomY);
    trayGrad.addColorStop(0, '#1B1B1B');
    trayGrad.addColorStop(0.28, '#34322E');
    trayGrad.addColorStop(0.5, '#C99A2E');
    trayGrad.addColorStop(0.72, '#34322E');
    trayGrad.addColorStop(1, '#1B1B1B');

    ctx.fillStyle = trayGrad;
    ctx.beginPath();
    ctx.ellipse(domeCX, baseBottomY + 10, baseHalfW * 1.04, 20, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#1B1B1B';
    ctx.strokeStyle = 'rgba(226, 178, 62, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(domeCX, baseBottomY, baseHalfW, 16, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // 2. 水晶穹顶球罩通透边缘菲涅尔折射层
    const glassGrad = ctx.createRadialGradient(
      domeCX - domeR * 0.25,
      domeCY - domeR * 0.28,
      domeR * 0.15,
      domeCX,
      domeCY,
      domeR
    );
    glassGrad.addColorStop(0, 'rgba(250, 247, 240, 0.02)');
    glassGrad.addColorStop(0.78, 'rgba(128, 169, 202, 0.03)');
    glassGrad.addColorStop(0.94, toRgba(palette.primary, 0.11 * brilliance));
    glassGrad.addColorStop(1, 'rgba(250, 247, 240, 0.22)');

    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.arc(domeCX, domeCY, domeR, Math.PI * 0.82, Math.PI * 0.18, false);
    ctx.quadraticCurveTo(domeCX, baseBottomY + 14, domeCX - baseHalfW, baseBottomY);
    ctx.closePath();
    ctx.fill();

    // 穹顶精细玻璃外轮廓线
    ctx.strokeStyle = 'rgba(241, 237, 228, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(domeCX, domeCY, domeR, Math.PI * 0.83, Math.PI * 0.17, false);
    ctx.stroke();

    // 3. 左上方标志性玻璃折射高光月牙弧带
    ctx.strokeStyle = 'rgba(250, 247, 240, 0.42)';
    ctx.lineWidth = Math.max(3, domeR * 0.026);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(domeCX, domeCY, domeR * 0.91, Math.PI * 1.08, Math.PI * 1.38, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 247, 240, 0.22)';
    ctx.lineWidth = Math.max(1.5, domeR * 0.012);
    ctx.beginPath();
    ctx.arc(domeCX, domeCY, domeR * 0.91, Math.PI * 1.43, Math.PI * 1.49, false);
    ctx.stroke();

    // 4. 右下方次表面暖金反光弧与穹顶顶端水晶旋钮球冠
    ctx.strokeStyle = toRgba('#E2B23E', 0.26 * brilliance);
    ctx.lineWidth = Math.max(2, domeR * 0.014);
    ctx.beginPath();
    ctx.arc(domeCX, domeCY, domeR * 0.93, Math.PI * 0.02, Math.PI * 0.15, false);
    ctx.stroke();

    // 顶端金属托与水晶球冠
    const finialY = domeCY - domeR;
    ctx.fillStyle = '#C99A2E';
    ctx.fillRect(domeCX - 9, finialY - 3, 18, 5);
    ctx.fillStyle = 'rgba(250, 247, 240, 0.55)';
    ctx.strokeStyle = '#E2B23E';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(domeCX, finialY - 11, 8.5, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /**
   * 渲染 #fxCanvas 前景层：4 种天气粒子、手势指尖金色星尘拖尾准星、爆发彩屑、干杯音符与爱心涟漪
   */
  renderFx() {
    const ctx = this.fxCtx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. 绘制前景天气粒子
    for (let i = 0; i < this.weatherParticles.length; i++) {
      const p = this.weatherParticles[i];
      if (p.type === 0) {
        // 静谧初雪
        ctx.fillStyle = `rgba(250, 247, 240, ${p.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
      } else if (p.type === 1) {
        // 琥珀微尘
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 2.4 + p.phase);
        ctx.fillStyle = toRgba('#E2B23E', p.alpha * pulse);
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      } else if (p.type === 2) {
        // 森之萤火虫
        const glowPulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(this.time * 2.1 + p.phase), 2);
        const coreColor = p.warm ? '#E2B23E' : '#8EC5C9';
        const r = p.size * (2.4 + glowPulse * 1.4);
        const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, r);
        grad.addColorStop(0, toRgba('#FAF7F0', glowPulse * 0.92));
        grad.addColorStop(0.4, toRgba(coreColor, glowPulse * 0.55));
        grad.addColorStop(1, 'rgba(20, 20, 20, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.fill();
      } else {
        // 凛冬暴雪高速流线雪痕
        ctx.strokeStyle = `rgba(250, 247, 240, ${p.alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1, p.size * 0.65);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - (p.vx + this.windForce * 160) * 0.028, p.y - p.vy * 0.028);
        ctx.stroke();
      }
    }

    // 1b. 绘制强风呼啸弧形气流线（吹气时肉眼可见的流金与霜白长尾风痕）
    if (this.windStreaks.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const ws of this.windStreaks) {
        const xHead = ws.x;
        const xTail = ws.x - ws.len;
        const yMid = ws.y + Math.sin(this.time * 6 + ws.phase) * 10;
        const grad = ctx.createLinearGradient(xTail, ws.y, xHead, ws.y);
        const col = ws.gold ? '247, 203, 77' : '250, 247, 240';
        grad.addColorStop(0, `rgba(${col}, 0)`);
        grad.addColorStop(0.65, `rgba(${col}, ${(ws.alpha * 0.85).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${col}, 0.04)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = ws.gold ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.moveTo(xTail, ws.y - 4);
        ctx.quadraticCurveTo((xTail + xHead) * 0.5, yMid, xHead, ws.y + 3);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. 绘制融合爱心涟漪与冲击波能量环
    for (const ring of this.fxRings) {
      ctx.save();
      ctx.translate(ring.x, ring.y);
      ctx.strokeStyle = toRgba(ring.color, ring.alpha);
      ctx.lineWidth = 2.4;
      if (ring.heart) {
        ctx.beginPath();
        const scale = ring.radius / 16;
        for (let s = 0; s <= 48; s++) {
          const t = (s / 48) * TAU;
          const st = Math.sin(t);
          const hx = 16 * st * st * st * scale;
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * scale;
          if (s === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, ring.radius, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. 绘制星芒、几何彩色纸屑与干杯线性音符粒子
    for (const b of this.fxBursts) {
      const alpha = clamp(1 - b.life / b.maxLife, 0, 1);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);

      if (b.kind === 'star') {
        this.drawFourPointStar(ctx, 0, 0, b.size, toRgba(b.color, alpha));
      } else if (b.kind === 'note') {
        // 严禁 Emoji：纯几何路径绘制精致八分音符
        const col = toRgba(b.color, alpha);
        ctx.fillStyle = col;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-2, 4, 3.6, 2.6, -0.35, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(1.2, 3.5);
        ctx.lineTo(1.2, -7.5);
        ctx.lineTo(6.8, -4.8);
        ctx.stroke();
      } else {
        // 包豪斯零圆角几何彩屑折片
        const flip = Math.cos(b.life * 11 + b.rot);
        ctx.scale(1, Math.max(0.22, Math.abs(flip)));
        ctx.fillStyle = toRgba(b.color, alpha);
        ctx.fillRect(-b.size * 0.6, -b.size * 0.4, b.size * 1.2, b.size * 0.8);
      }

      ctx.restore();
    }

    // 4. 绘制手势指尖金色星尘流光拖尾与精密几何准星
    if (this.gestureCursor.trail.length > 1) {
      for (let i = 0; i < this.gestureCursor.trail.length; i++) {
        const tr = this.gestureCursor.trail[i];
        ctx.fillStyle = toRgba('#E2B23E', tr.alpha * 0.68);
        ctx.fillRect(tr.x - tr.size * 0.5, tr.y - tr.size * 0.5, tr.size, tr.size);
      }
    }

    if (this.gestureCursor.fadeAlpha > 0.02) {
      const gc = this.gestureCursor;
      const a = gc.fadeAlpha;
      const r = gc.pinching ? 13 : 20;
      const accentColor = gc.pinching ? '#E8431F' : '#E2B23E';

      ctx.save();
      ctx.translate(gc.x, gc.y);

      // 外圈旋转刻度准星环
      ctx.save();
      ctx.rotate(this.time * (gc.pinching ? -3.2 : 1.6));
      ctx.strokeStyle = toRgba(accentColor, 0.86 * a);
      ctx.lineWidth = 1.8;
      ctx.setLineDash(gc.pinching ? [] : [7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
      ctx.restore();

      // 十字精密准星线与中心发光菱形靶点
      ctx.strokeStyle = toRgba('#FAF7F0', 0.8 * a);
      ctx.lineWidth = 1.4;
      const tick = r + 5;
      ctx.beginPath();
      ctx.moveTo(-tick, 0);
      ctx.lineTo(-r + 4, 0);
      ctx.moveTo(r - 4, 0);
      ctx.lineTo(tick, 0);
      ctx.moveTo(0, -tick);
      ctx.lineTo(0, -r + 4);
      ctx.moveTo(0, r - 4);
      ctx.lineTo(0, tick);
      ctx.stroke();

      this.drawFourPointStar(ctx, 0, 0, gc.pinching ? 6.5 : 5.0, toRgba(accentColor, a));
      ctx.restore();
    }

    // 5. 绘制奶娃头顶实时追随的 3D 对白小气泡（原浆暖米纸硬边气泡，随飞入与弹跳实时跟随）
    if (this.mochiBubbles.length > 0) {
      ctx.save();
      const isNarrow = this.width < 640;
      const fontSize = isNarrow ? 10.5 : 11.5;
      ctx.font = `700 ${fontSize}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
      ctx.textBaseline = 'middle';

      for (const b of this.mochiBubbles) {
        if (b.life < 0 || !b.mochi) continue;
        const m = b.mochi;
        const proj = this.projectPoint(m.x, m.y + (m.toastJumpOffset || 0), m.z);
        if (!proj.visible) continue;

        const popScale = b.life < 0.22 ? easeOutBackSmall(b.life / 0.22) : 1;
        const fadeOut = clamp((b.maxLife - b.life) / 0.45, 0, 1);
        if (fadeOut <= 0.02) continue;

        const mRadius = m.baseRadius * proj.scale;
        const bx = clamp(proj.sx, 86, this.width - 86);
        const by = proj.sy - mRadius * 1.28 - 14;
        const textW = ctx.measureText(b.text).width;
        const boxW = textW + 22;
        const boxH = isNarrow ? 22 : 24;

        ctx.save();
        ctx.globalAlpha = fadeOut * 0.96;
        ctx.translate(bx, by);
        ctx.scale(popScale, popScale);

        // 实心硬阴影 + 暖棉纸气泡底板
        ctx.fillStyle = '#141414';
        ctx.fillRect(-boxW * 0.5 + 2.5, -boxH + 2.5, boxW, boxH);

        ctx.fillStyle = '#FAF7F0';
        ctx.fillRect(-boxW * 0.5, -boxH, boxW, boxH);

        // 左侧高能量色彩竖条
        ctx.fillStyle = b.accent || '#E8431F';
        ctx.fillRect(-boxW * 0.5, -boxH, 3.5, boxH);

        ctx.strokeStyle = '#141414';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-boxW * 0.5, -boxH, boxW, boxH);

        // 指向角色脑瓜顶的小三角指针
        ctx.fillStyle = '#FAF7F0';
        ctx.beginPath();
        ctx.moveTo(-4.5, -0.5);
        ctx.lineTo(0, 5.5);
        ctx.lineTo(4.5, -0.5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-4.5, 0);
        ctx.lineTo(0, 5.5);
        ctx.lineTo(4.5, 0);
        ctx.stroke();

        // 气泡对白正文
        ctx.fillStyle = '#141414';
        ctx.fillText(b.text, -boxW * 0.5 + 12, -boxH * 0.5);
        ctx.restore();
      }
      ctx.restore();
    }

    // 6. 绘制主舞台上空横向飞入的流光互动神评弹幕雨
    if (this.floatingComments.length > 0) {
      ctx.save();
      const isNarrow = this.width < 640;
      const bodySize = isNarrow ? 11.5 : 13;
      const tagSize = isNarrow ? 9.5 : 10.5;
      ctx.textBaseline = 'middle';

      for (const c of this.floatingComments) {
        if (c.alpha <= 0.02 || c.x > this.width + 40 || c.x < -540) continue;

        ctx.font = `700 ${tagSize}px "SF Mono", "JetBrains Mono", Menlo, monospace`;
        const userLabel = `${c.user}`;
        const userW = ctx.measureText(userLabel).width + 12;
        const badgeW = ctx.measureText(c.badge).width + 12;

        ctx.font = `600 ${bodySize}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
        const textW = ctx.measureText(c.text).width;

        const pillH = isNarrow ? 26 : 30;
        const pillW = 4 + 8 + userW + 8 + textW + 10 + badgeW + 10;

        ctx.save();
        ctx.globalAlpha = c.alpha * 0.94;
        ctx.translate(c.x, c.y);

        // 暗曜硬阴影与炭黑仪器铭牌底色
        ctx.fillStyle = 'rgba(10, 10, 10, 0.55)';
        ctx.fillRect(3, 3, pillW, pillH);

        ctx.fillStyle = 'rgba(24, 23, 21, 0.90)';
        ctx.fillRect(0, 0, pillW, pillH);

        // 左侧主题流光竖条
        ctx.fillStyle = c.accent;
        ctx.fillRect(0, 0, 4, pillH);

        ctx.strokeStyle = 'rgba(226, 178, 62, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(0, 0, pillW, pillH);

        // 发言角色名小标签框
        const tagY = (pillH - (pillH - 10)) * 0.5;
        const tagH = pillH - 10;
        ctx.fillStyle = 'rgba(226, 178, 62, 0.16)';
        ctx.fillRect(11, tagY, userW, tagH);
        ctx.strokeStyle = 'rgba(226, 178, 62, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(11, tagY, userW, tagH);

        ctx.font = `700 ${tagSize}px "PingFang SC", "SF Mono", sans-serif`;
        ctx.fillStyle = '#F5CA48';
        ctx.fillText(userLabel, 17, pillH * 0.5 + 0.5);

        // 弹幕神评正文
        ctx.font = `600 ${bodySize}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
        ctx.fillStyle = '#FAF7F0';
        ctx.fillText(c.text, 11 + userW + 9, pillH * 0.5 + 0.5);

        // 右侧点赞/连击高光微章
        const badgeX = 11 + userW + 9 + textW + 9;
        ctx.fillStyle = c.accent;
        ctx.fillRect(badgeX, tagY, badgeW, tagH);
        ctx.font = `800 ${tagSize - 0.5}px "SF Mono", "JetBrains Mono", Menlo, monospace`;
        ctx.fillStyle = c.accent === '#E8431F' || c.accent === '#2E8B67' ? '#FAF7F0' : '#141414';
        ctx.fillText(c.badge, badgeX + 6, pillH * 0.5 + 0.5);

        ctx.restore();
      }
      ctx.restore();
    }
  }

  /**
   * 绘制锐角四角几何星芒路径工具
   */
  drawFourPointStar(ctx, cx, cy, radius, fillStyle) {
    const inner = radius * 0.26;
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx + inner, cy - inner);
    ctx.lineTo(cx + radius, cy);
    ctx.lineTo(cx + inner, cy + inner);
    ctx.lineTo(cx, cy + radius);
    ctx.lineTo(cx - inner, cy + inner);
    ctx.lineTo(cx - radius, cy);
    ctx.lineTo(cx - inner, cy - inner);
    ctx.closePath();
    ctx.fill();
  }

  /**
   * 公开方法：合成当前 #stageCanvas 与 #fxCanvas 画面并导出高清 PNG DataURL
   */
  captureSnapshotDataURL() {
    // 立即刷新一帧确保捕获最新合成态
    this.renderStage();
    this.renderFx();

    const offscreen = document.createElement('canvas');
    offscreen.width = this.stageCanvas.width;
    offscreen.height = this.stageCanvas.height;
    const octx = offscreen.getContext('2d');
    octx.fillStyle = '#141414';
    octx.fillRect(0, 0, offscreen.width, offscreen.height);
    octx.drawImage(this.stageCanvas, 0, 0);
    octx.drawImage(this.fxCanvas, 0, 0);
    return offscreen.toDataURL('image/png');
  }

  /**
   * 60fps 空间剧场渲染主循环
   */
  loop(now) {
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    // 钳制单步时间步长防止后台切回瞬间物理大步发散
    const dt = clamp(rawDt, 0.001, 0.05);

    this.stepSimulation(dt);
    this.renderStage();
    this.renderFx();

    this.rafId = requestAnimationFrame(this.loop);
  }
}
