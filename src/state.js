/**
 * 奶家冬日空间软体树（MochiFamily 3D Soft-Body Tree）
 * 全局单一状态树、事件总线与《奶家族谱》16 全员数据契约
 */

// 轻量级同步发布-订阅事件总线
class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(handler);
    return () => this.off(event, handler);
  }

  off(event, handler) {
    const set = this.listeners.get(event);
    if (set) set.delete(handler);
  }

  emit(event, payload = {}) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch (err) {
        console.error(`[Bus Error] 事件 ${event} 处理异常:`, err);
      }
    }
  }
}

export const Bus = new EventBus();

// 全局共享的真 3D 角色高清肖像缓存表：speciesId -> HTMLCanvasElement（解耦静态 Three.js 依赖实现首屏秒开）
export const Mochi3DThumbnails = new Map();

// 《奶家族谱》全套 17 位真 3D (.glb PBR) 立体软体成员完整档案（经典开创者「奶娃」默认领衔）
export const MOCHI_SPECIES = [
  {
    id: 'naiwa',
    name: '奶娃',
    en: 'Naiwa Founder',
    title: '奶家开创者',
    tag: 'GEN-01 · FOUNDER',
    pitch: 1.0,
    bounceScale: 1.0,
    glb: './assets/models/naiwa.glb',
    desc: '《奶家族谱》灵魂本尊！挺着圆滚滚的小肚腩双手乖巧揣腹，顶置纯黑呆萌小豆眼与淡定一字抿嘴。'
  },
  {
    id: 'naiwa_heart',
    name: '比心奶娃',
    en: 'Heart Naiwa',
    title: '捧心甜心蛙',
    tag: 'GEN-01B · HEART',
    pitch: 1.08,
    bounceScale: 1.06,
    glb: './assets/models/naiwa_heart.glb',
    desc: '双手在圆肚皮前捧出一颗暖橘色小爱心的营业版奶娃，冬夜送祝福时的甜心担当。'
  },
  {
    id: 'sigma',
    name: '西格玛奶娃',
    en: 'Sigma Mochi',
    title: '抱臂沉思猛男',
    tag: 'GEN-16 · SIGMA',
    pitch: 0.76,
    bounceScale: 0.88,
    glb: './assets/models/sigma.glb',
    desc: '方下巴、厚胸肌、饱满肱二头肌交叉抱于胸前，眼神深邃淡定，镇守冬日树的硬核担当。'
  },
  {
    id: 'naidan',
    name: '奶蛋',
    en: 'Mochi Egg',
    title: '浑圆原初态',
    tag: 'GEN-02 · ORIGIN',
    pitch: 1.26,
    bounceScale: 1.22,
    glb: './assets/models/naidan.glb',
    desc: '圆润到无可挑剔的奶油鹅蛋胚胎，撅着一只呆萌小扁嘴，轻轻一拨就能 Q 弹晃动许久。'
  },
  {
    id: 'xiaonaiwa',
    name: '小奶娃',
    en: 'Mini Sprite',
    title: '欢脱小短手',
    tag: 'GEN-03 · SPRITE',
    pitch: 1.36,
    bounceScale: 1.18,
    glb: './assets/models/xiaonaiwa.glb',
    desc: '张大嘴巴挥手踢腿的开心小幼娃，奶家每天最快乐的元气星形舞王。'
  },
  {
    id: 'naigou',
    name: '奶狗',
    en: 'Mochi Pup',
    title: '乐观粘人精',
    tag: 'GEN-04 · LOYAL',
    pitch: 1.06,
    bounceScale: 1.08,
    glb: './assets/models/naigou.glb',
    desc: '四条小短腿站得稳稳当当，垂着一对深棕大耳朵咧嘴大笑，围炉聚会时总爱凑在最前排。'
  },
  {
    id: 'naishu',
    name: '奶鼠',
    en: 'Mochi Mouse',
    title: '圆耳屯粮官',
    tag: 'GEN-05 · SCOUT',
    pitch: 1.42,
    bounceScale: 1.12,
    glb: './assets/models/naishu.glb',
    desc: '顶着两只大圆盘招风耳，招手打招呼时身后小尾巴还会悄悄翘起。'
  },
  {
    id: 'naidou',
    name: '奶豆',
    en: 'Mochi Bean',
    title: '迷你开心果',
    tag: 'GEN-06 · BEAN',
    pitch: 1.52,
    bounceScale: 1.28,
    glb: './assets/models/naidou.glb',
    desc: '顶着青柠高光的圆滚滚开心小奶豆，情绪最稳、微笑最治愈，是树梢最轻盈的音符。'
  },
  {
    id: 'naifen',
    name: '奶粉',
    en: 'Rosé Mochi',
    title: '莓果粉嫩种',
    tag: 'GEN-07 · ROSÉ',
    pitch: 1.12,
    bounceScale: 1.04,
    specialPink: true,
    glb: './assets/models/naifen.glb',
    desc: '樱花粉配色的经典侧站小奶娃，天生自带草莓牛奶般温润光泽，傲娇微仰下巴。'
  },
  {
    id: 'naiji',
    name: '奶鸡',
    en: 'Mochi Chick',
    title: '红冠报晓官',
    tag: 'GEN-08 · CREST',
    pitch: 1.30,
    bounceScale: 1.10,
    glb: './assets/models/naiji.glb',
    desc: '顶着鲜红三瓣大鸡冠、翘起饱满扇形尾羽的胖乎乎小奶鸡。'
  },
  {
    id: 'naimao',
    name: '奶猫',
    en: 'Mochi Loaf',
    title: '揣手卧雪团',
    tag: 'GEN-09 · FELINE',
    pitch: 1.18,
    bounceScale: 1.05,
    glb: './assets/models/naimao.glb',
    desc: '像一团融化在雪地上的液体小奶猫，竖着尖尖小耳，软绵绵的背影让人想捏一把。'
  },
  {
    id: 'naishi',
    name: '奶屎',
    en: 'Swirl Softie',
    title: '黄金螺旋团',
    tag: 'GEN-10 · SWIRL',
    pitch: 0.90,
    bounceScale: 1.32,
    glb: './assets/models/naishi.glb',
    desc: '四层螺旋裱花造型的软萌冰淇淋团，虽然名字叛逆，却是全族流变弹性冠军。'
  },
  {
    id: 'dounai',
    name: '豆奶',
    en: 'Bob-Cut Soy',
    title: '齐刘海乖乖',
    tag: 'GEN-11 · BOB',
    pitch: 1.15,
    bounceScale: 0.96,
    glb: './assets/models/dounai.glb',
    desc: '留着利落偏分黑色波波头的乖巧豆奶娃娃，负责守护挂在树梢的冬日信笺。'
  },
  {
    id: 'naitu',
    name: '奶兔',
    en: 'Mochi Bunny',
    title: '长耳听风者',
    tag: 'GEN-12 · BUNNY',
    pitch: 1.28,
    bounceScale: 1.16,
    glb: './assets/models/naitu.glb',
    desc: '竖起两只修长软萌大兔耳的直立小胖兔，身后还藏着圆滚滚的毛球小尾巴。'
  },
  {
    id: 'naiyu',
    name: '奶鱼',
    en: 'Mer-Mochi',
    title: '星海游弋者',
    tag: 'GEN-13 · MARINE',
    pitch: 1.08,
    bounceScale: 1.14,
    glb: './assets/models/naiyu.glb',
    desc: '像小海豚一样腾空跃起的流线型奶鱼，切入镜湖与星轨形态时会欢快摆尾游弋。'
  },
  {
    id: 'naicha',
    name: '奶茶',
    en: 'Boba Gentleman',
    title: '领结马克杯',
    tag: 'GEN-14 · BREW',
    pitch: 0.94,
    bounceScale: 0.92,
    glb: './assets/models/naicha.glb',
    desc: '陶瓷杯里盛满醇香红茶、系着蝴蝶领结开心大笑的马克杯绅士，围炉举杯灵魂人物。'
  },
  {
    id: 'naiping',
    name: '奶瓶',
    en: 'Milk Vessel',
    title: '元气补给站',
    tag: 'GEN-15 · VESSEL',
    pitch: 1.02,
    bounceScale: 1.06,
    glb: './assets/models/naiping.glb',
    desc: '水滴形丝滑软瓶身配圆鼓鼓乳白肚皮，为整棵空间圣诞树输送温暖冬日奶香。'
  }
];

export const SPECIES_MAP = Object.fromEntries(MOCHI_SPECIES.map((s) => [s.id, s]));

// 6 套冬夜色彩交响色板
export const PALETTES = [
  {
    id: 'emerald',
    zh: '冬松祖母绿',
    en: 'Winter Emerald',
    tip: '冬松祖母绿 · Winter Emerald',
    primary: '#2E8B67',
    secondary: '#E2B23E',
    accent: '#FAF7F0',
    glow: 'rgba(46, 139, 103, 0.34)',
    ribbon: '#52B788',
    swatch: ['#1F6E50', '#52B788', '#E2B23E']
  },
  {
    id: 'prismatic',
    zh: '星夜流金蓝',
    en: 'Starry Prismatic',
    tip: '星夜流金蓝 · Starry Prismatic',
    primary: '#80A9CA',
    secondary: '#C99A2E',
    accent: '#F1EDE4',
    glow: 'rgba(25, 53, 100, 0.44)',
    ribbon: '#80A9CA',
    swatch: ['#193564', '#80A9CA', '#E2B23E']
  },
  {
    id: 'rouge',
    zh: '绯红鎏金',
    en: 'Cartier Rouge',
    tip: '绯红鎏金 · Cartier Rouge',
    primary: '#E8431F',
    secondary: '#E2B23E',
    accent: '#FAF7F0',
    glow: 'rgba(180, 48, 24, 0.32)',
    ribbon: '#E86F52',
    swatch: ['#8F250F', '#E8431F', '#E2B23E']
  },
  {
    id: 'sakura',
    zh: '冰晶粉钻',
    en: 'Sakura Rosé',
    tip: '冰晶粉钻 · Sakura Rosé',
    primary: '#E5989B',
    secondary: '#F1EDE4',
    accent: '#FAF7F0',
    glow: 'rgba(168, 98, 106, 0.32)',
    ribbon: '#F2BAC0',
    swatch: ['#8E5158', '#E5989B', '#FAF7F0']
  },
  {
    id: 'celadon',
    zh: '冰川青金',
    en: 'Nordic Celadon',
    tip: '冰川青金 · Nordic Celadon',
    primary: '#6BA3A8',
    secondary: '#80A9CA',
    accent: '#F1EDE4',
    glow: 'rgba(54, 112, 122, 0.36)',
    ribbon: '#8EC5C9',
    swatch: ['#24525B', '#6BA3A8', '#E2B23E']
  },
  {
    id: 'kinpaku',
    zh: '京都金箔',
    en: 'Kyoto Kinpaku',
    tip: '京都金箔 · Kyoto Kinpaku',
    primary: '#E2B23E',
    secondary: '#C99A2E',
    accent: '#FAF7F0',
    glow: 'rgba(168, 122, 28, 0.36)',
    ribbon: '#F0C75E',
    swatch: ['#6E4F10', '#C99A2E', '#FAF7F0']
  }
];

// 4 套软糖体积釉色（classic 为原版清透奶油暖黄）
export const GLAZES = {
  classic: {
    id: 'classic',
    zh: '原味奶油黄',
    en: 'Original Mochi',
    hi: '#FFF6AD',
    mid: '#F7CB4D',
    lo: '#DFA028',
    deep: '#B67716',
    rim: '#FFFDF2',
    blush: 'rgba(235, 105, 85, 0.22)'
  },
  matcha: {
    id: 'matcha',
    zh: '龙泉青瓷釉',
    en: 'Celadon Glaze',
    hi: '#C2F2C9',
    mid: '#76C286',
    lo: '#3B7A4B',
    deep: '#204A2B',
    rim: '#ECFFF0',
    blush: 'rgba(226, 178, 62, 0.28)'
  },
  cocoa: {
    id: 'cocoa',
    zh: '琥珀焦糖釉',
    en: 'Amber Glaze',
    hi: '#F5C99A',
    mid: '#C9874B',
    lo: '#75411D',
    deep: '#47230B',
    rim: '#FFF1E0',
    blush: 'rgba(232, 67, 31, 0.25)'
  },
  berry: {
    id: 'berry',
    zh: '丝绒莓粉釉',
    en: 'Velvet Glaze',
    hi: '#FCD5DF',
    mid: '#E28B9F',
    lo: '#993B52',
    deep: '#5C1D2D',
    rim: '#FFF2F6',
    blush: 'rgba(255, 240, 150, 0.26)'
  }
};

// 5 大空间形态
export const SPATIAL_MODES = [
  { id: 'tree', zh: '螺旋圣树', en: 'Tree' },
  { id: 'heart', zh: '立体心阵', en: 'Heart' },
  { id: 'scatter', zh: '星夜镜湖', en: 'Mirror Lake' },
  { id: 'nebula', zh: '深空星图', en: 'Constellation' },
  { id: 'vortex', zh: '双环星轨', en: 'Orbit' }
];

// 3 种排列阵型
export const ARRANGEMENTS = [
  { id: 'organic', zh: '有机悬挂', en: 'Organic Hang' },
  { id: 'grid', zh: '对称矩阵', en: 'Symmetric Grid' },
  { id: 'tower', zh: '叠罗汉塔', en: 'Tower Stack' }
];

// 3 种角色神态
export const MOODS = [
  { id: 'smirk', zh: '招牌浅笑', en: 'Signature Gaze' },
  { id: 'happy', zh: '开怀大笑', en: 'Joyful Gaze' },
  { id: 'zen', zh: '禅意闭目', en: 'Serene Gaze' }
];

// 3 种镜头机位
export const FRAMINGS = [
  { id: 0, key: 'standard', zh: '标准全景', en: 'Standard' },
  { id: 1, key: 'low', zh: '仰视剧场', en: 'Low Angle' },
  { id: 2, key: 'macro', zh: '微距特写', en: 'Macro' }
];

// 4 种粒子天气
export const WEATHERS = [
  { id: 0, key: 'snow', zh: '静谧初雪', en: 'Snow' },
  { id: 1, key: 'amber', zh: '琥珀微尘', en: 'Amber Dust' },
  { id: 2, key: 'fireflies', zh: '森之萤火', en: 'Fireflies' },
  { id: 3, key: 'flurry', zh: '凛冬暴雪', en: 'Flurry' }
];

// 预设冬日祝福信笺与灵感模板
export const INITIAL_NOTES = [
  {
    id: 'note-1',
    theme: 'custard',
    to: 'To You · 致冬日旅人',
    body: '愿你的冬天柔软、明亮、从容不迫，像树梢轻轻晃动的奶娃。',
    en: 'May your winter stay soft, bright, and unhurried.',
    from: '— 冬夜星灯'
  },
  {
    id: 'note-2',
    theme: 'blush',
    to: 'Dear Friend · 挚友',
    body: '星光落在松枝上，暖意漾在镜湖里，满树可爱的奶娃替我向你问好。',
    en: 'Starlight on the boughs, warmth on the mirror lake.',
    from: '— 你的朋友'
  },
  {
    id: 'note-3',
    theme: 'mint',
    to: 'Winter Solstice · 冬至',
    body: '长夜里聚起的每一束微光，都在为你闪耀；别忘了偶尔停下来围炉干杯。',
    en: 'Every small light gathered in the dark shines for you.',
    from: '— 温暖冬夜'
  },
  {
    id: 'note-4',
    theme: 'night',
    to: 'Mochi Family · 奶家伙伴',
    body: '对着麦克风吹一口风吧，看满树奶娃乘着星尘在夜空里自由飞舞。',
    en: 'Make a wish in the winter breeze and watch joy take flight.',
    from: '— Mochi Tree'
  }
];

export const NOTE_INSPIRATIONS = [
  {
    to: '致今夜看星星的人',
    body: '把一年的疲惫揉成软乎乎的奶团，挂在最高那圈星环上慢慢发光。',
    from: '— 冬夜邮差'
  },
  {
    to: 'To Future Me',
    body: '愿新的一年拥有西格玛奶娃的定力，也有小奶娃张开双手的快乐！',
    from: '— 2026 Winter'
  },
  {
    to: '致温暖的你',
    body: '炉火已经升起，奶茶绅士倒好了热茶，随时欢迎你一起来围炉小聚。',
    from: '— 奶家围炉组'
  },
  {
    to: 'Dear Friend',
    body: '愿每一阵吹过的冬日微风，都把烦恼吹走，只留下满树星光与欢笑。',
    from: '— 追风旅人'
  }
];

// 全局单一响应式状态对象（默认树上纯享展示经典「奶娃」，支持随时切换其他家族成员）
export const AppState = {
  mochiCount: 64,
  mode: 'tree',             // 'tree' | 'heart' | 'scatter' | 'nebula' | 'vortex'
  arrangement: 'organic',   // 'organic' | 'grid' | 'tower'
  mood: 'smirk',            // 'smirk' | 'happy' | 'zen'
  glaze: 'classic',         // 'classic' | 'matcha' | 'cocoa' | 'berry'
  framing: 0,               // 0: Standard, 1: Low Angle, 2: Macro
  paletteIndex: 0,          // 默认冬松祖母绿配奶油黄奶娃更显冬日圣诞氛围
  autoSymphony: false,      // 自动色彩流光交响

  // 流变学与氛围参数
  elasticity: 82,           // 15 ~ 100
  tempo: 72,                // 10 ~ 100
  brilliance: 86,           // 20 ~ 100
  weather: 0,               // 0 ~ 3
  crystalDome: false,       // 水晶穹顶开关
  breeze: true,             // 自然微风呼吸开关
  musicBox: false,          // 八音盒旋律开关
  audioMuted: false,        // 全局音效静音开关

  // 围炉聚会与坍缩状态
  hearthActive: false,
  firstPerson: false,
  collapsed: false,

  // 挤出机与奶家族谱筛选（默认满树只放正版开创者「奶娃」，可在换角色面板一键切换任意家族成员或全员混排）
  cascadeActive: false,
  dispenseSpecies: 'naiwa',     // 默认召唤正版「奶娃」
  activeSpeciesFilter: 'naiwa', // 默认树上只放正版「奶娃」

  // 摄像头手势与麦克风吹气体感状态
  handTracking: false,
  handEngineMode: 'idle',   // 'idle' | 'loading' | 'mediapipe' | 'optical-flow' | 'simulated'
  handPrivacyMask: false,   // 隐私剪影模式（不显示真人背景，仅骨骼光轨）
  currentGesture: 'NONE',
  micBreezeActive: false,
  micWindLevel: 0,

  // 电子信笺与 11 个树上画框槽位
  notes: [...INITIAL_NOTES],
  artworks: Array.from({ length: 11 }, () => null)
};

/**
 * 更新全局状态并广播事件
 * @param {string} key 状态字段名
 * @param {any} value 新值
 */
export function setState(key, value) {
  if (!(key in AppState)) {
    console.warn(`[AppState] 未知状态键: ${key}`);
  }
  const prev = AppState[key];
  if (prev === value) return;
  AppState[key] = value;
  Bus.emit('state:change', { key, value, prev, state: AppState });
}

/**
 * 获取当前激活的高定配色对象
 */
export function getCurrentPalette() {
  return PALETTES[AppState.paletteIndex] || PALETTES[0];
}

/**
 * 获取当前激活的软糖釉色对象
 */
export function getCurrentGlaze() {
  return GLAZES[AppState.glaze] || GLAZES.classic;
}
