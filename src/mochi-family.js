/**
 * 《奶家族谱》16 全员高精度程序化 3D 软体造型渲染引擎
 * 采用多层 Canvas 2D 次表面散射体积着色（Subsurface Soft-Clay Shading）：
 * 左上偏移球面漫反射 + 暗部环境光遮蔽（AO） + 顶部 Fresnel 边缘反光（Rim Light） + 软体形变矩阵
 */
import { GLAZES, Mochi3DThumbnails } from './state.js';

// 暖炭黑墨色（用于眼眸与精致线条）
const INK_DARK = '#1C1714';
const INK_SOFT = '#3A2B22';
const CREAM_PAPER = '#FAF7F0';
const VERMILION_RED = '#E8431F'; // 焦点红（奶鸡鸡冠等点缀）
const OCHRE_GOLD = '#E2B23E';    // 暖鎏金（金属挂环与围炉暖光）

// 颜色解析缓存，避免高频渲染时重复字符串解析
const RGB_CACHE = new Map();

/**
 * 将十六进制色值解析为 { r, g, b }
 * @param {string} hex 十六进制颜色
 */
function hexToRgb(hex) {
  if (RGB_CACHE.has(hex)) return RGB_CACHE.get(hex);
  const clean = String(hex || '#F2C14E').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const num = parseInt(full, 16) || 0xf2c14e;
  const rgb = {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
  RGB_CACHE.set(hex, rgb);
  return rgb;
}

/**
 * 在两个十六进制颜色之间线性插值
 * @param {string} hexA 起始色
 * @param {string} hexB 目标色
 * @param {number} t 插值比例 0~1
 */
function mixHex(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(a.r + (b.r - a.r) * k);
  const g = Math.round(a.g + (b.g - a.g) * k);
  const bl = Math.round(a.b + (b.b - a.b) * k);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

/**
 * 将十六进制色值转为带透明度的 rgba 字符串
 * @param {string} hex 十六进制颜色
 * @param {number} alpha 透明度 0~1
 */
function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

/**
 * 解析物种专属釉色（针对 `nailoong` 官方奶龙锁定纯正明亮奶黄，针对 `naifen` 奶粉混入草莓牛奶粉嫩光泽）
 * @param {string} speciesId 物种 ID
 * @param {string} glazeId 釉色 ID
 */
function resolveSpeciesGlaze(speciesId, glazeId) {
  const base = GLAZES[glazeId] || GLAZES.classic;

  // 官方正版《奶龙》在经典釉色下采用第七印象标志性的高明度鲜活暖奶黄（无脏暗褐感）
  if (speciesId === 'nailoong' && (glazeId === 'classic' || !GLAZES[glazeId])) {
    return {
      hi: '#FFF9AE',
      mid: '#FFD639',
      lo: '#EAA21F',
      deep: '#B86E0E',
      rim: '#FFFDF0',
      blush: 'rgba(255, 108, 74, 0.36)'
    };
  }

  if (speciesId !== 'naifen') {
    return base;
  }

  // `naifen`（奶粉）在经典釉色下呈现纯正草莓牛奶粉嫩色泽
  if (glazeId === 'classic' || !GLAZES[glazeId]) {
    return {
      hi: '#FFE8EF',
      mid: '#F4A5B8',
      lo: '#C96B82',
      deep: '#873A4E',
      rim: '#FFF6F9',
      blush: 'rgba(232, 67, 31, 0.28)'
    };
  }

  // 其他釉色下依然保留一丝天生的草莓粉润次表面光泽
  return {
    hi: mixHex(base.hi, '#FFE6EE', 0.42),
    mid: mixHex(base.mid, '#F4A5B8', 0.36),
    lo: mixHex(base.lo, '#C96B82', 0.32),
    deep: mixHex(base.deep, '#873A4E', 0.28),
    rim: mixHex(base.rim, '#FFF4F8', 0.55),
    blush: 'rgba(232, 67, 31, 0.28)'
  };
}

/**
 * 生成深一阶的暖调辅助部件釉色（用于小狗垂耳等局部层次）
 * @param {object} glaze 当前釉色对象
 * @param {number} darken 压暗系数
 */
function createSubGlaze(glaze, darken = 0.32) {
  return {
    hi: mixHex(glaze.hi, glaze.mid, darken * 1.1),
    mid: mixHex(glaze.mid, glaze.lo, darken * 1.15),
    lo: mixHex(glaze.lo, glaze.deep, darken * 1.1),
    deep: mixHex(glaze.deep, INK_DARK, darken * 0.6),
    rim: glaze.rim,
    blush: glaze.blush
  };
}

/**
 * 核心 3D 体积软体路径着色器：
 * 对任意闭合自由曲面执行「偏移球面漫反射 + 次表面柔光高光 + 顶部 Fresnel Rim Light + 暗部 AO 收边」
 * @param {CanvasRenderingContext2D} ctx 画布上下文
 * @param {(ctx: CanvasRenderingContext2D) => void} pathFn 构建闭合路径的回调
 * @param {{ cx: number, cy: number, rx: number, ry: number }} bounds 局部体积光照包围盒
 * @param {object} glaze 釉色配置
 * @param {number} brilliance 归一化光泽度 (0~1.2)
 * @param {object} extra 可选微调项
 */
function fillVolumetricShape(ctx, pathFn, bounds, glaze, brilliance, extra = {}) {
  const cx = bounds.cx || 0;
  const cy = bounds.cy || 0;
  const rx = Math.max(1.5, bounds.rx || 10);
  const ry = Math.max(1.5, bounds.ry || 10);
  const maxR = Math.max(rx, ry);
  const minR = Math.min(rx, ry);
  const lightShiftX = extra.lightX ?? -0.34;
  const lightShiftY = extra.lightY ?? -0.38;

  // 1. 构建主轮廓路径并填充 3D 球面体积漫反射 + 暗部 AO
  ctx.beginPath();
  pathFn(ctx);

  const grad = ctx.createRadialGradient(
    cx + rx * lightShiftX,
    cy + ry * lightShiftY,
    Math.max(0.4, minR * 0.08),
    cx + rx * 0.12,
    cy + ry * 0.16,
    Math.max(1.5, maxR * 1.32)
  );
  grad.addColorStop(0, glaze.hi);
  grad.addColorStop(0.42, glaze.mid);
  grad.addColorStop(0.81, glaze.lo);
  grad.addColorStop(1, glaze.deep);
  ctx.fillStyle = grad;
  ctx.fill();

  // 2. 路径内裁剪：叠加次表面散射高光、顶部边缘 Rim Light 与底部微反光
  ctx.save();
  ctx.clip();

  // 2a. 左上方糯米软胶次表面柔光斑（Subsurface Specular）
  if (brilliance > 0.05 && extra.specular !== false) {
    const specX = cx + rx * (lightShiftX * 0.95);
    const specY = cy + ry * (lightShiftY * 0.95);
    const specR = Math.max(1.2, minR * 0.56);
    const specGrad = ctx.createRadialGradient(specX, specY, 0.2, specX, specY, specR);
    const specAlpha = Math.min(0.62, (0.16 + 0.34 * brilliance) * (extra.specScale ?? 1));
    specGrad.addColorStop(0, rgba(glaze.rim, specAlpha));
    specGrad.addColorStop(0.55, rgba(glaze.hi, specAlpha * 0.35));
    specGrad.addColorStop(1, rgba(glaze.hi, 0));
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.arc(specX, specY, specR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2b. 顶部与左上侧次表面边缘反光（Fresnel Rim Light：通过右下偏移反向空心描边实现精准贴边亮弧）
  if (extra.rim !== false) {
    const rimOffset = Math.max(0.6, minR * 0.075);
    ctx.save();
    ctx.translate(rimOffset * 0.78, rimOffset * 0.92);
    ctx.beginPath();
    pathFn(ctx);
    ctx.strokeStyle = rgba(glaze.rim, Math.min(0.68, 0.24 + 0.32 * brilliance));
    ctx.lineWidth = Math.max(0.9, minR * 0.11);
    ctx.stroke();
    ctx.restore();
  }

  // 2c. 右下暗部柔和体积收边（Ambient Occlusion Contour）
  if (extra.ao !== false) {
    const aoOffset = Math.max(0.5, minR * 0.06);
    ctx.save();
    ctx.translate(-aoOffset * 0.7, -aoOffset * 0.8);
    ctx.beginPath();
    pathFn(ctx);
    ctx.strokeStyle = rgba(glaze.deep, 0.28);
    ctx.lineWidth = Math.max(0.8, minR * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // 3. 极细腻的温润轮廓收边（防止在同色高光背景下边缘发虚，绝非粗黑描边）
  ctx.beginPath();
  pathFn(ctx);
  ctx.strokeStyle = rgba(glaze.deep, extra.outlineAlpha ?? 0.22);
  ctx.lineWidth = Math.max(0.55, minR * 0.032);
  ctx.stroke();
}

/**
 * 绘制旋转椭球软体部件（手、脚、耳朵、肌肉块等）
 */
function drawSoftEllipsoid(ctx, cx, cy, rx, ry, angle, glaze, brilliance, extra = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);
  fillVolumetricShape(
    ctx,
    (c) => {
      c.ellipse(0, 0, Math.max(0.8, rx), Math.max(0.8, ry), 0, 0, Math.PI * 2);
    },
    { cx: 0, cy: 0, rx, ry },
    glaze,
    brilliance,
    extra
  );
  ctx.restore();
}

/**
 * 绘制圆润胶囊状软体肢体（小短腿、手臂、垂耳等）
 */
function drawSoftCapsule(ctx, x1, y1, x2, y2, thickness, glaze, brilliance, extra = {}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const rad = Math.max(0.8, thickness * 0.5);
  ctx.save();
  ctx.translate((x1 + x2) * 0.5, (y1 + y2) * 0.5);
  ctx.rotate(angle);
  const halfL = len * 0.5;
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(-halfL, -rad);
      c.lineTo(halfL, -rad);
      c.arc(halfL, 0, rad, -Math.PI * 0.5, Math.PI * 0.5);
      c.lineTo(-halfL, rad);
      c.arc(-halfL, 0, rad, Math.PI * 0.5, Math.PI * 1.5);
      c.closePath();
    },
    { cx: 0, cy: 0, rx: halfL + rad, ry: rad },
    glaze,
    brilliance,
    extra
  );
  ctx.restore();
}

/**
 * 绘制肚皮正面的柔和浅亮暖光晕（增强奶娃圆滚滚肚皮的饱满度）
 */
function drawBellyGlow(ctx, cx, cy, rx, ry, glaze, alpha = 0.32) {
  const rMax = Math.max(1.5, Math.max(rx, ry));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx / rMax, ry / rMax);
  const grad = ctx.createRadialGradient(-rMax * 0.12, -rMax * 0.15, 0.2, 0, 0, rMax);
  grad.addColorStop(0, rgba(glaze.rim, alpha));
  grad.addColorStop(0.55, rgba(glaze.hi, alpha * 0.5));
  grad.addColorStop(1, rgba(glaze.hi, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rMax, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制底部/脚底柔和立体环境投影（Contact & Drop Shadow）
 */
function drawGroundShadow(ctx, yBottom, widthRadius, r, scaleX) {
  const sx = Math.max(2, widthRadius * Math.max(0.65, Math.abs(scaleX)));
  const sy = Math.max(1.2, r * 0.21);
  ctx.save();
  ctx.translate(0, yBottom);
  ctx.scale(1, sy / sx);
  const shGrad = ctx.createRadialGradient(0, 0, sx * 0.08, 0, 0, sx);
  shGrad.addColorStop(0, 'rgba(12, 10, 8, 0.42)');
  shGrad.addColorStop(0.55, 'rgba(16, 13, 10, 0.20)');
  shGrad.addColorStop(1, 'rgba(16, 13, 10, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.arc(0, 0, sx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制顶部精致 3D 鎏金金属小挂环（showHook === true）
 */
function drawOrnamentHook(ctx, crownY, r, brilliance) {
  const capW = r * 0.19;
  const capH = r * 0.11;
  const ringR = r * 0.145;
  const ringY = crownY - capH * 0.7 - ringR * 0.78;

  ctx.save();
  // 1. 金属圆环本体
  ctx.beginPath();
  ctx.arc(0, ringY, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = '#C99A2E';
  ctx.lineWidth = Math.max(1.1, r * 0.062);
  ctx.stroke();

  // 圆环左上高光弧
  ctx.beginPath();
  ctx.arc(0, ringY, ringR, -Math.PI * 0.88, -Math.PI * 0.18);
  ctx.strokeStyle = rgba(CREAM_PAPER, 0.55 + 0.3 * brilliance);
  ctx.lineWidth = Math.max(0.7, r * 0.032);
  ctx.lineCap = 'round';
  ctx.stroke();

  // 2. 紧贴头顶的鎏金小帽盖（Cap）
  const capGrad = ctx.createLinearGradient(-capW, crownY - capH, capW, crownY);
  capGrad.addColorStop(0, '#FCE79C');
  capGrad.addColorStop(0.48, OCHRE_GOLD);
  capGrad.addColorStop(1, '#7D5812');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.moveTo(-capW * 0.82, crownY + capH * 0.25);
  ctx.quadraticCurveTo(-capW, crownY - capH * 0.85, 0, crownY - capH * 0.95);
  ctx.quadraticCurveTo(capW, crownY - capH * 0.85, capW * 0.82, crownY + capH * 0.25);
  ctx.quadraticCurveTo(0, crownY + capH * 0.55, -capW * 0.82, crownY + capH * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制围炉聚会时双手捧着的发光温暖热饮小瓷杯（holdingCup === true）
 */
function drawHoldingWarmCup(ctx, cupX, cupY, r, glaze, brilliance, time) {
  const cw = r * 0.34;
  const ch = r * 0.36;

  ctx.save();
  ctx.translate(cupX, cupY);

  // 1. 炉火热饮暖光晕（Hearth Glow）
  const glowR = r * 0.68;
  const glowGrad = ctx.createRadialGradient(0, -ch * 0.25, r * 0.04, 0, -ch * 0.15, glowR);
  glowGrad.addColorStop(0, 'rgba(255, 224, 130, 0.58)');
  glowGrad.addColorStop(0.48, 'rgba(226, 178, 62, 0.24)');
  glowGrad.addColorStop(1, 'rgba(226, 178, 62, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(0, -ch * 0.15, glowR, 0, Math.PI * 2);
  ctx.fill();

  // 2. 右侧小杯耳
  ctx.beginPath();
  ctx.arc(cw * 0.92, 0, ch * 0.26, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.strokeStyle = '#E6DEC8';
  ctx.lineWidth = Math.max(1.0, r * 0.055);
  ctx.lineCap = 'round';
  ctx.stroke();

  // 3. 暖棉纸白立体小瓷杯身
  const cupGrad = ctx.createLinearGradient(-cw, -ch * 0.5, cw, ch * 0.5);
  cupGrad.addColorStop(0, CREAM_PAPER);
  cupGrad.addColorStop(0.6, '#EAE2CE');
  cupGrad.addColorStop(1, '#C5B89E');
  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.moveTo(-cw, -ch * 0.45);
  ctx.lineTo(-cw * 0.78, ch * 0.46);
  ctx.quadraticCurveTo(0, ch * 0.64, cw * 0.78, ch * 0.46);
  ctx.lineTo(cw, -ch * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 42, 24, 0.28)';
  ctx.lineWidth = Math.max(0.6, r * 0.028);
  ctx.stroke();

  // 杯身赭金横纹装饰线
  ctx.beginPath();
  ctx.moveTo(-cw * 0.88, ch * 0.05);
  ctx.quadraticCurveTo(0, ch * 0.18, cw * 0.88, ch * 0.05);
  ctx.strokeStyle = OCHRE_GOLD;
  ctx.lineWidth = Math.max(0.8, r * 0.042);
  ctx.stroke();

  // 4. 杯口发光琥珀热茶液面
  ctx.beginPath();
  ctx.ellipse(0, -ch * 0.45, cw, ch * 0.21, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#F3EFE4';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, -ch * 0.45, cw * 0.82, ch * 0.15, 0, 0, Math.PI * 2);
  const teaGrad = ctx.createRadialGradient(-cw * 0.2, -ch * 0.48, 0.2, 0, -ch * 0.45, cw * 0.85);
  teaGrad.addColorStop(0, '#FFE596');
  teaGrad.addColorStop(0.55, '#D68928');
  teaGrad.addColorStop(1, '#7A3E10');
  ctx.fillStyle = teaGrad;
  ctx.fill();

  // 5. 袅袅升腾的双缕动态热气
  for (let i = 0; i < 2; i++) {
    const phase = time * 2.8 + i * 1.9;
    const drift = Math.sin(phase) * r * 0.07;
    const sx = (i === 0 ? -cw * 0.28 : cw * 0.26);
    ctx.beginPath();
    ctx.moveTo(sx, -ch * 0.66);
    ctx.quadraticCurveTo(sx + drift, -ch * 1.02, sx - drift * 0.7, -ch * 1.38);
    ctx.strokeStyle = `rgba(250, 247, 240, ${(0.28 + 0.14 * Math.sin(phase)).toFixed(2)})`;
    ctx.lineWidth = Math.max(0.8, r * 0.036);
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // 6. 两只软萌小圆手捧在杯壁两侧
  const pawR = r * 0.135;
  drawSoftEllipsoid(ctx, -cw * 0.96, ch * 0.06, pawR, pawR * 0.88, 0.25, glaze, brilliance);
  drawSoftEllipsoid(ctx, cw * 0.96, ch * 0.06, pawR, pawR * 0.88, -0.25, glaze, brilliance);

  ctx.restore();
}

/**
 * 统一高精度面部五官与 4 种神态渲染引擎
 * 支持 mood: 'smirk' | 'happy' | 'zen' | 'surprised' 及 blink 眨眼平滑插值
 */
function drawMochiFace(ctx, cfg) {
  const {
    x = 0,
    y = 0,
    scale = 1,
    r,
    mood = 'smirk',
    blink = 0,
    glaze,
    eyeSpread = 0.34,
    eyeSize = 0.095,
    mouthOffsetY = 0.13,
    variant = 'standard' // 'standard' | 'sigma' | 'bean' | 'dog' | 'chick' | 'cat' | 'mouse'
  } = cfg;

  const s = r * scale;
  const ex = s * eyeSpread;
  const er = Math.max(1.05, s * eyeSize);
  const my = s * mouthOffsetY;

  ctx.save();
  ctx.translate(x, y);

  // 1. 双颊温润柔和腮红（默认 smirk 保持正版奶娃干净纯粹的奶油肌，仅在 happy 欢笑时浮现柔和淡红晕）
  const blushAlphaScale = mood === 'happy' ? 0.65 : mood === 'zen' ? 0.25 : 0;
  if (blushAlphaScale > 0) {
    const blushRx = s * 0.175;
    const blushRy = s * 0.105;
    const blushY = s * 0.105;
    const blushX = ex + s * 0.13;

    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * blushX, blushY);
      ctx.scale(1, blushRy / blushRx);
      const bGrad = ctx.createRadialGradient(0, 0, 0.1, 0, 0, blushRx);
      bGrad.addColorStop(0, glaze.blush || 'rgba(235, 105, 85, 0.22)');
      bGrad.addColorStop(1, 'rgba(235, 105, 85, 0)');
      ctx.globalAlpha = Math.min(1, blushAlphaScale);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(0, 0, blushRx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 2. 双眼渲染（融合 mood 与 blink 眨眼过渡）
  const isClosedZen = mood === 'zen';
  const isHappyArc = mood === 'happy';
  const isSurprised = mood === 'surprised';

  if (isClosedZen || (!isHappyArc && blink > 0.78)) {
    // 禅意舒缓向下微弯的恬静闭眼弧线
    ctx.strokeStyle = INK_DARK;
    ctx.lineWidth = Math.max(1.1, s * 0.056);
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      const cx = dir * ex;
      ctx.beginPath();
      ctx.moveTo(cx - er * 1.15, -er * 0.12);
      ctx.quadraticCurveTo(cx, er * 0.68, cx + er * 1.15, -er * 0.12);
      ctx.stroke();
    }
  } else if (isHappyArc) {
    // 开怀大笑：向上拱起的饱满月牙弯眼
    ctx.strokeStyle = INK_DARK;
    ctx.lineWidth = Math.max(1.2, s * 0.064);
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      const cx = dir * ex;
      ctx.beginPath();
      ctx.moveTo(cx - er * 1.18, er * 0.35);
      ctx.quadraticCurveTo(cx, -er * 0.95, cx + er * 1.18, er * 0.35);
      ctx.stroke();
    }
  } else {
    // 圆润立体黑豆眼（支持 surprised 放大与 blink 纵向眨眼挤压）
    const eyeScale = isSurprised ? 1.24 : 1.0;
    const openRatio = isSurprised ? 1.0 : Math.max(0.14, 1 - blink * 0.95);
    const rx = er * eyeScale;
    const ry = er * eyeScale * openRatio;

    for (const dir of [-1, 1]) {
      const cx = dir * ex;
      // 眼眶微凹浅阴影
      ctx.fillStyle = rgba(glaze.deep, 0.18);
      ctx.beginPath();
      ctx.ellipse(cx, er * 0.12, rx * 1.12, ry * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();

      // 暖炭黑立体眼珠
      ctx.fillStyle = INK_DARK;
      ctx.beginPath();
      ctx.ellipse(cx, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // 晶莹双点眼神高光（眨眼未闭合时显示）
      if (openRatio > 0.35) {
        ctx.fillStyle = CREAM_PAPER;
        ctx.beginPath();
        ctx.arc(
          cx - rx * 0.32,
          -ry * 0.32,
          Math.max(0.55, rx * (isSurprised ? 0.38 : 0.34)),
          0,
          Math.PI * 2
        );
        ctx.fill();

        // 右下微弱次级反光点
        ctx.fillStyle = 'rgba(250, 247, 240, 0.58)';
        ctx.beginPath();
        ctx.arc(cx + rx * 0.28, ry * 0.3, Math.max(0.35, rx * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }

      // 西格玛奶娃专属笃定沉思眉宇气场（smirk 态）
      if (variant === 'sigma' && mood === 'smirk') {
        ctx.beginPath();
        if (dir === -1) {
          ctx.moveTo(cx - rx * 1.25, -ry * 1.28);
          ctx.lineTo(cx + rx * 1.05, -ry * 0.95);
        } else {
          ctx.moveTo(cx - rx * 1.05, -ry * 0.98);
          ctx.lineTo(cx + rx * 1.25, -ry * 1.45);
        }
        ctx.strokeStyle = INK_SOFT;
        ctx.lineWidth = Math.max(0.95, s * 0.048);
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }
  }

  // 3. 物种专属鼻子与嘴巴神态
  if (variant === 'chick') {
    // 奶鸡专属：立体琥珀橙黄圆锥小尖喙
    const beakW = s * 0.17;
    const beakH = s * 0.15;
    const by = my * 0.72;

    if (mood === 'happy' || mood === 'surprised') {
      // 欢鸣张开的双层小鸟喙
      ctx.fillStyle = '#8C2D19';
      ctx.beginPath();
      ctx.ellipse(0, by + beakH * 0.18, beakW * 0.72, beakH * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const beakGrad = ctx.createLinearGradient(0, by - beakH, 0, by + beakH);
    beakGrad.addColorStop(0, '#FFD166');
    beakGrad.addColorStop(0.55, '#F48C06');
    beakGrad.addColorStop(1, '#B85000');
    ctx.fillStyle = beakGrad;
    ctx.beginPath();
    ctx.moveTo(-beakW, by - beakH * 0.1);
    ctx.quadraticCurveTo(0, by - beakH * 1.15, beakW, by - beakH * 0.1);
    ctx.quadraticCurveTo(0, by + beakH * (mood === 'happy' ? 0.35 : 0.95), -beakW, by - beakH * 0.1);
    ctx.closePath();
    ctx.fill();

    // 喙尖晶莹小高光
    ctx.fillStyle = 'rgba(255, 250, 235, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-beakW * 0.24, by - beakH * 0.38, beakW * 0.28, beakH * 0.18, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  // 奶狗专属：深可可棕立体发亮小狗鼻点
  if (variant === 'dog') {
    const ny = my * 0.36;
    const nrx = s * 0.088;
    const nry = s * 0.064;
    ctx.fillStyle = '#2B1B12';
    ctx.beginPath();
    ctx.ellipse(0, ny, nrx, nry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(250, 247, 240, 0.7)';
    ctx.beginPath();
    ctx.arc(-nrx * 0.3, ny - nry * 0.28, Math.max(0.4, nrx * 0.28), 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'mouse') {
    // 奶鼠专属：精巧粉棕小鼻尖
    ctx.fillStyle = '#B85D5C';
    ctx.beginPath();
    ctx.ellipse(0, my * 0.32, s * 0.052, s * 0.038, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 嘴巴表情绘制
  const mouthY = variant === 'dog' ? my * 1.18 : my;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (mood === 'surprised') {
    // 被戳中/捏住时的软萌惊讶圆 O 嘴
    const orx = s * 0.095;
    const ory = s * 0.118;
    ctx.fillStyle = '#6B241B';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + ory * 0.15, orx, ory, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E57A77';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + ory * 0.55, orx * 0.62, ory * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK_DARK;
    ctx.lineWidth = Math.max(0.9, s * 0.042);
    ctx.beginPath();
    ctx.ellipse(0, mouthY + ory * 0.15, orx, ory, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mood === 'happy') {
    // 开怀大笑张嘴 + 温暖小粉舌
    const mw = s * (variant === 'bean' ? 0.26 : 0.21);
    const mh = s * (variant === 'bean' ? 0.21 : 0.175);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-mw, mouthY - mh * 0.18);
    ctx.quadraticCurveTo(0, mouthY + mh * 0.06, mw, mouthY - mh * 0.18);
    ctx.bezierCurveTo(mw * 0.92, mouthY + mh * 1.15, -mw * 0.92, mouthY + mh * 1.15, -mw, mouthY - mh * 0.18);
    ctx.closePath();
    ctx.fillStyle = '#6E2219';
    ctx.fill();

    // 口腔内裁剪绘制小粉舌
    ctx.clip();
    ctx.fillStyle = '#F08488';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + mh * 0.82, mw * 0.72, mh * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-mw, mouthY - mh * 0.18);
    ctx.quadraticCurveTo(0, mouthY + mh * 0.06, mw, mouthY - mh * 0.18);
    ctx.bezierCurveTo(mw * 0.92, mouthY + mh * 1.15, -mw * 0.92, mouthY + mh * 1.15, -mw, mouthY - mh * 0.18);
    ctx.closePath();
    ctx.strokeStyle = INK_DARK;
    ctx.lineWidth = Math.max(0.9, s * 0.042);
    ctx.stroke();
  } else if (mood === 'zen') {
    // 禅意舒缓对称微笑弧
    const mw = s * 0.145;
    ctx.strokeStyle = INK_DARK;
    ctx.lineWidth = Math.max(1.0, s * 0.048);
    ctx.beginPath();
    ctx.moveTo(-mw, mouthY);
    ctx.quadraticCurveTo(0, mouthY + s * 0.085, mw, mouthY);
    ctx.stroke();
  } else {
    // smirk：招牌淡定歪嘴浅笑（针对猫、狗、奶豆做精致物种微调）
    ctx.strokeStyle = INK_DARK;
    ctx.lineWidth = Math.max(1.05, s * 0.052);
    if (variant === 'cat' || variant === 'dog') {
      // 软萌 ω 双弧嘴，右侧略微俏皮上扬
      const w = s * 0.115;
      ctx.beginPath();
      ctx.moveTo(-w * 1.05, mouthY);
      ctx.quadraticCurveTo(-w * 0.5, mouthY + s * 0.075, 0, mouthY - s * 0.01);
      ctx.quadraticCurveTo(w * 0.55, mouthY + s * 0.08, w * 1.18, mouthY - s * 0.035);
      ctx.stroke();
    } else if (variant === 'bean') {
      // 奶豆专属：宽阔舒展的大弯月开心笑脸
      const bw = s * 0.25;
      ctx.beginPath();
      ctx.moveTo(-bw, mouthY - s * 0.02);
      ctx.quadraticCurveTo(s * 0.02, mouthY + s * 0.16, bw, mouthY - s * 0.05);
      ctx.stroke();
    } else {
      // 经典奶家灵魂单侧微扬歪嘴笑
      const sw = s * (variant === 'sigma' ? 0.175 : 0.15);
      ctx.beginPath();
      ctx.moveTo(-sw * 0.82, mouthY + s * 0.025);
      ctx.quadraticCurveTo(sw * 0.15, mouthY + s * 0.085, sw * 1.08, mouthY - s * 0.052);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/* ============================================================================
 * 《奶家族谱》16 位立体软体成员独立造型雕塑器
 * ============================================================================ */

/**
 * 0. `nailoong`（第七印象官方正版《奶龙》3D 动画真图校准雕塑）：
 * 严格对照官方 3D 立绘真图修正：
 * - 光滑溜圆的婴儿肥宽腮帮圆馒头脑袋（零鼻孔、零猪鼻凸起、无黑眉毛、正面无蓝色角！）
 * - 清晰柔和的下巴收颈弧线压在窄肩圆滚滚大肚皮之上
 * - 标志性森林翡翠绿虹膜环（Emerald Iris）+ 超大纯黑圆瞳孔 + 外侧月牙微露眼白
 * - 两眼中间偏下呆萌微张的小圆角梯形嘴巴（深红口腔 + 粉嫩小舌头）与柔和暖橘脸颊晕
 * - 肚皮正中央醒目的大竖椭圆浅奶油白肚皮贴片（#FFF8CC）
 * - 短粗胖墩手脚 + 掌心粉嫩小肉垫 + 每只手脚各 3 颗灰棕色圆锥小恐龙尖爪！
 */
function sculptOfficialNailoong(ctx, r, glaze, brilliance, mood, blink, time, glazeId = 'classic', festiveSeed = 0) {
  const bodyShade = createSubGlaze(glaze, 0.06);
  const limbShade = createSubGlaze(glaze, 0.10);
  const tailWag = Math.sin(time * 3.4) * 0.08;
  const waveArm = Math.sin(time * 3.0) * 0.06;

  // 圣诞树舞台节日限定装扮判定（约 32% 戴圣诞小红帽，16% 围圣诞围巾，其余展示光滑溜圆黄脑瓜本尊）
  const wearSantaHat = festiveSeed > 0 && festiveSeed % 12 < 4;
  const wearScarf = festiveSeed > 0 && !wearSantaHat && festiveSeed % 11 < 2;

  // 1. 身后侧面微露的圆润黄色小恐龙尾巴（全身统一暖奶黄，无杂色蓝角）
  ctx.save();
  ctx.translate(r * 0.56, r * 0.52);
  ctx.rotate(tailWag);
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(-r * 0.16, -r * 0.12);
      c.quadraticCurveTo(r * 0.30, -r * 0.12, r * 0.38, r * 0.08);
      c.quadraticCurveTo(r * 0.28, r * 0.24, -r * 0.14, r * 0.22);
      c.closePath();
    },
    { cx: r * 0.10, cy: r * 0.05, rx: r * 0.28, ry: r * 0.18 },
    limbShade,
    brilliance,
    { outlineAlpha: 0.05 }
  );
  ctx.restore();

  // 2. 两条短粗直立的胖墩小恐龙腿 + 平底踩地脚掌 + 每只脚尖 3 颗灰棕小恐龙爪趾甲
  for (const dir of [-1, 1]) {
    const legX = dir * r * 0.34;
    drawSoftCapsule(
      ctx,
      legX,
      r * 0.60,
      legX * 1.05,
      r * 0.95,
      r * 0.34,
      limbShade,
      brilliance,
      { outlineAlpha: 0.05 }
    );
    // 平稳圆润的脚面
    drawSoftEllipsoid(
      ctx,
      legX * 1.08,
      r * 0.99,
      r * 0.21,
      r * 0.11,
      0,
      bodyShade,
      brilliance,
      { outlineAlpha: 0.05 }
    );
    // 官方标志性：每只脚前端整齐排列 3 颗深灰棕圆钝小恐龙趾甲
    for (let cIdx = -1; cIdx <= 1; cIdx++) {
      const cx = legX * 1.08 + cIdx * r * 0.095;
      const cy = r * 1.04;
      ctx.fillStyle = '#5E4636';
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.036, r * 0.042, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. 窄肩梨形滚圆大肚腩躯干（与头部有明确颈部层次，绝不连成花生米）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.24);
      // 窄圆肩膀顺滑鼓出肥美圆肚皮
      c.bezierCurveTo(r * 0.48, -r * 0.24, r * 0.78, r * 0.12, r * 0.74, r * 0.54);
      // 饱满圆润的下腹底弧
      c.bezierCurveTo(r * 0.70, r * 0.86, r * 0.36, r * 0.92, 0, r * 0.92);
      c.bezierCurveTo(-r * 0.36, r * 0.92, -r * 0.70, r * 0.86, -r * 0.74, r * 0.54);
      c.bezierCurveTo(-r * 0.78, r * 0.12, -r * 0.48, -r * 0.24, 0, -r * 0.24);
      c.closePath();
    },
    { cx: 0, cy: r * 0.36, rx: r * 0.75, ry: r * 0.60 },
    bodyShade,
    brilliance,
    { outlineAlpha: 0.05, specScale: 1.05 }
  );

  // 4. 官方奶龙最醒目的正中央大竖椭圆浅米奶油白肚皮贴片（边界清晰温润）
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, r * 0.42, r * 0.46, r * 0.41, 0, 0, Math.PI * 2);
  const bellyPatchGrad = ctx.createRadialGradient(-r * 0.12, r * 0.28, r * 0.04, 0, r * 0.42, r * 0.50);
  bellyPatchGrad.addColorStop(0, '#FFFDF2');
  bellyPatchGrad.addColorStop(0.72, glazeId === 'classic' ? '#FFF5BE' : mixHex(glaze.hi, '#FFFDF2', 0.65));
  bellyPatchGrad.addColorStop(1, glazeId === 'classic' ? '#FCE89C' : mixHex(glaze.hi, glaze.mid, 0.2));
  ctx.fillStyle = bellyPatchGrad;
  ctx.fill();
  ctx.restore();

  // 5. 两只超萌小恐龙短手臂（部分欢快微举露出粉红小掌心肉垫与 3 颗小尖爪！）
  const raiseHands = mood === 'happy' || (festiveSeed % 3 === 0);
  for (const dir of [-1, 1]) {
    if (raiseHands) {
      const handX = dir * r * 0.76;
      const handY = -r * (0.06 + waveArm * dir * 0.4);
      drawSoftCapsule(
        ctx,
        dir * r * 0.48,
        r * 0.12,
        handX,
        handY,
        r * 0.27,
        glaze,
        brilliance,
        { outlineAlpha: 0.05 }
      );
      // 粉嫩椭圆掌心小肉垫（官方真图标志性萌点！）
      ctx.fillStyle = 'rgba(246, 158, 152, 0.82)';
      ctx.beginPath();
      ctx.ellipse(handX, handY + r * 0.02, r * 0.088, r * 0.072, dir * 0.25, 0, Math.PI * 2);
      ctx.fill();
      // 指尖 3 颗灰棕圆锥小恐龙尖爪
      for (let k = -1; k <= 1; k++) {
        const clawAng = dir * 0.35 + k * 0.42;
        const cx = handX + Math.sin(clawAng) * r * 0.145;
        const cy = handY - Math.cos(clawAng) * r * 0.145;
        ctx.fillStyle = '#5E4636';
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 0.032, r * 0.046, clawAng, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 自然贴在圆肚两侧的小短手
      drawSoftCapsule(
        ctx,
        dir * r * 0.54,
        r * 0.06,
        dir * r * 0.64,
        r * (0.36 + waveArm * 0.3),
        r * 0.24,
        glaze,
        brilliance,
        { outlineAlpha: 0.05 }
      );
    }
  }

  // 下巴投在胸口上方的柔和颈部环境光遮蔽阴影（明确区分圆馒头大脑袋与圆肚子！）
  ctx.fillStyle = rgba(glaze.deep, 0.22);
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.10, r * 0.48, r * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 节日限定：红白圣诞小围巾
  if (wearScarf) {
    ctx.save();
    const scarfY = -r * 0.11;
    ctx.fillStyle = '#DC2918';
    ctx.beginPath();
    ctx.ellipse(0, scarfY, r * 0.52, r * 0.115, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
    ctx.lineWidth = Math.max(1, r * 0.038);
    ctx.setLineDash([r * 0.08, r * 0.07]);
    ctx.beginPath();
    ctx.ellipse(0, scarfY + r * 0.01, r * 0.45, r * 0.07, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#E0311E';
    ctx.beginPath();
    ctx.roundRect(r * 0.16, scarfY + r * 0.03, r * 0.16, r * 0.26, r * 0.05);
    ctx.fill();
    ctx.restore();
  }

  // 6. 官方奶龙灵魂「上圆下宽婴儿肥大腮帮圆馒头脑袋」（顶圆滑、下颊肉嘟嘟微宽！）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.98);
      // 头顶圆润饱满，往下过渡到肉嘟嘟宽脸颊大腮帮
      c.bezierCurveTo(r * 0.46, -r * 0.98, r * 0.66, -r * 0.72, r * 0.68, -r * 0.40);
      // 婴儿肥圆润宽下颌收拢至圆下巴
      c.bezierCurveTo(r * 0.70, -r * 0.16, r * 0.40, -r * 0.08, 0, -r * 0.08);
      c.bezierCurveTo(-r * 0.40, -r * 0.08, -r * 0.70, -r * 0.16, -r * 0.68, -r * 0.40);
      c.bezierCurveTo(-r * 0.66, -r * 0.72, -r * 0.46, -r * 0.98, 0, -r * 0.98);
      c.closePath();
    },
    { cx: 0, cy: -r * 0.52, rx: r * 0.68, ry: r * 0.46 },
    glaze,
    brilliance,
    { outlineAlpha: 0.05, specScale: 1.22 }
  );

  // 7. 官方真图面部五官：无鼻孔光滑小脸 + 森林翡翠绿虹膜灵动大眼 + 暖橘脸颊晕 + 呆萌小粉舌嘴
  const eyeX = r * 0.27;
  const eyeY = -r * 0.53;
  const eyeRx = r * 0.142;
  const eyeRy = r * 0.148;

  // 7a. 婴儿肥大腮帮上的柔和暖橘红晕
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * r * 0.42, -r * 0.37);
    ctx.scale(1, 0.72);
    const bGrad = ctx.createRadialGradient(0, 0, 0.2, 0, 0, r * 0.18);
    bGrad.addColorStop(0, glaze.blush || 'rgba(255, 118, 72, 0.36)');
    bGrad.addColorStop(1, 'rgba(255, 118, 72, 0)');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7b. 森林翡翠绿虹膜圈大圆眼（无黑粗眉，仅用极柔和的肉感上眼窝线烘托幼态！）
  if (mood === 'zen' || (mood !== 'happy' && blink > 0.78)) {
    ctx.strokeStyle = '#332010';
    ctx.lineWidth = Math.max(1.15, r * 0.052);
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      const cx = dir * eyeX;
      ctx.beginPath();
      ctx.moveTo(cx - eyeRx * 0.9, eyeY);
      ctx.quadraticCurveTo(cx, eyeY + eyeRy * 0.52, cx + eyeRx * 0.9, eyeY);
      ctx.stroke();
    }
  } else {
    const openK = mood === 'surprised' ? 1.12 : Math.max(0.18, 1 - blink * 0.92);
    for (const dir of [-1, 1]) {
      const cx = dir * eyeX;
      const curRy = eyeRy * openK;

      // 肉感眼窝微凹暖影
      ctx.fillStyle = rgba(glaze.lo, 0.32);
      ctx.beginPath();
      ctx.ellipse(cx, eyeY - r * 0.012, eyeRx * 1.10, curRy * 1.10, 0, 0, Math.PI * 2);
      ctx.fill();

      // 干净微拱圆眼眶眼白（仅在边缘露出一弯纯净月牙眼白）
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, eyeY, eyeRx, curRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FAF8F5';
      ctx.fill();
      ctx.clip();

      // 官方标志性：森林翡翠绿虹膜环（Emerald Green Iris Ring）！
      const irisX = cx - dir * r * 0.024;
      const irisR = eyeRx * 0.84;
      const irisGrad = ctx.createRadialGradient(
        irisX,
        eyeY + irisR * 0.25,
        irisR * 0.15,
        irisX,
        eyeY,
        irisR
      );
      irisGrad.addColorStop(0, '#52C46E');
      irisGrad.addColorStop(0.65, '#1E7E3A');
      irisGrad.addColorStop(1, '#104A21');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(irisX, eyeY + r * 0.006, irisR, 0, Math.PI * 2);
      ctx.fill();

      // 中央超大深邃纯黑圆瞳仁
      const pupilR = irisR * 0.72;
      ctx.fillStyle = '#12100E';
      ctx.beginPath();
      ctx.arc(irisX, eyeY + r * 0.006, pupilR, 0, Math.PI * 2);
      ctx.fill();

      // 右上主晶亮圆高光 + 左下微反光（与官方 3D 渲染眼神光一致）
      if (openK > 0.35) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(irisX + pupilR * 0.36, eyeY - pupilR * 0.36, Math.max(0.65, pupilR * 0.33), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(irisX - pupilR * 0.34, eyeY + pupilR * 0.36, Math.max(0.35, pupilR * 0.15), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 柔和自然上眼睑阴影线
      ctx.strokeStyle = rgba('#593714', 0.45);
      ctx.lineWidth = Math.max(0.75, r * 0.032);
      ctx.beginPath();
      ctx.ellipse(cx, eyeY, eyeRx, curRy, 0, Math.PI * 1.06, Math.PI * 1.94);
      ctx.stroke();
    }
  }

  // 7c. 官方真图嘴巴（无鼻孔！直接在光滑两眼偏下绘制呆萌微张圆角梯形小口或开心大口）
  const mouthY = -r * 0.33;
  if (mood === 'surprised') {
    ctx.fillStyle = '#591814';
    ctx.beginPath();
    ctx.ellipse(0, mouthY, r * 0.085, r * 0.095, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'happy') {
    // 花海奔跑款官方开心大笑口（上平微弧露细白牙边 + 粉嫩大舌头）
    const mw = r * 0.25;
    const mh = r * 0.18;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-mw, mouthY - mh * 0.22);
    ctx.quadraticCurveTo(0, mouthY - mh * 0.10, mw, mouthY - mh * 0.22);
    ctx.bezierCurveTo(mw * 0.95, mouthY + mh * 1.05, -mw * 0.95, mouthY + mh * 1.05, -mw, mouthY - mh * 0.22);
    ctx.closePath();
    ctx.fillStyle = '#4F1512';
    ctx.fill();
    ctx.clip();

    ctx.fillStyle = '#E8747C';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + mh * 0.72, mw * 0.76, mh * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // 上牙床细白萌牙边
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-mw * 0.72, mouthY - mh * 0.26, mw * 1.44, mh * 0.20);
    ctx.restore();
  } else if (mood === 'zen') {
    ctx.strokeStyle = '#4A2B13';
    ctx.lineWidth = Math.max(1.0, r * 0.044);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.11, mouthY);
    ctx.quadraticCurveTo(0, mouthY + r * 0.06, r * 0.11, mouthY);
    ctx.stroke();
  } else {
    // 官方立绘最标志性的「呆萌微张小圆角梯形嘴巴 + 粉嫩小舌头」（对应官方白底全身图神态！）
    const mw = r * 0.125;
    const mh = r * 0.105;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-mw * 0.88, mouthY - mh * 0.32);
    ctx.quadraticCurveTo(0, mouthY - mh * 0.42, mw * 0.88, mouthY - mh * 0.32);
    ctx.quadraticCurveTo(mw * 1.05, mouthY + mh * 0.58, 0, mouthY + mh * 0.62);
    ctx.quadraticCurveTo(-mw * 1.05, mouthY + mh * 0.58, -mw * 0.88, mouthY - mh * 0.32);
    ctx.closePath();
    ctx.fillStyle = '#521512';
    ctx.fill();
    ctx.clip();

    ctx.fillStyle = '#E8767E';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + mh * 0.46, mw * 0.78, mh * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 8. 圣诞树限定：歪戴在圆馒头脑袋顶上的 3D 蓬松雪绒圣诞小红帽
  if (wearSantaHat) {
    ctx.save();
    ctx.translate(-r * 0.03, -r * 0.90);
    ctx.rotate(-0.12);

    const hatGrad = ctx.createLinearGradient(-r * 0.36, -r * 0.48, r * 0.42, r * 0.08);
    hatGrad.addColorStop(0, '#FF5C40');
    hatGrad.addColorStop(0.55, '#DC2616');
    hatGrad.addColorStop(1, '#8F1309');
    ctx.fillStyle = hatGrad;
    ctx.beginPath();
    ctx.moveTo(-r * 0.44, r * 0.04);
    ctx.bezierCurveTo(-r * 0.28, -r * 0.50, r * 0.22, -r * 0.52, r * 0.52, -r * 0.15);
    ctx.quadraticCurveTo(r * 0.34, -r * 0.05, r * 0.42, r * 0.05);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FAF6EE';
    ctx.beginPath();
    ctx.arc(r * 0.52, -r * 0.14, r * 0.13, 0, Math.PI * 2);
    ctx.fill();

    const brimGrad = ctx.createLinearGradient(0, -r * 0.10, 0, r * 0.14);
    brimGrad.addColorStop(0, '#FFFFFF');
    brimGrad.addColorStop(0.7, '#F5EFE6');
    brimGrad.addColorStop(1, '#CFC6B6');
    ctx.fillStyle = brimGrad;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.04, r * 0.48, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * 1. `naiwa`（正版开创者奶娃）& 8. `naifen`（奶粉）：
 * 1:1 复刻原图标志性比例：小巧微倾的圆头 + 修长溜肩过渡出的浑圆微挺大肚腩 + 双手合拢乖巧捧在肚前 + 两根纤巧直立小腿与微翘小脚丫
 */
function sculptStandingPearMochi(ctx, r, glaze, brilliance, mood, blink, isPinkSpecies = false) {
  const legSub = createSubGlaze(glaze, 0.10);
  const armSub = createSubGlaze(glaze, 0.05);

  // 1. 下方两根纤巧修长的直立小短腿 + 微外八小脚丫（撑起圆鼓鼓的梨形大肚皮）
  drawSoftCapsule(ctx, -r * 0.24, r * 0.62, -r * 0.27, r * 1.08, r * 0.175, legSub, brilliance);
  drawSoftCapsule(ctx, r * 0.24, r * 0.62, r * 0.27, r * 1.08, r * 0.175, legSub, brilliance);
  // 呆萌向前微翘的小脚板
  drawSoftEllipsoid(ctx, -r * 0.31, r * 1.11, r * 0.145, r * 0.082, -0.14, legSub, brilliance);
  drawSoftEllipsoid(ctx, r * 0.31, r * 1.11, r * 0.145, r * 0.082, 0.14, legSub, brilliance);

  // 2. 经典高挑花生黄梨形躯干（小头顶 -> 柔顺长脖溜肩 -> 圆滚滚向前鼓起的大肚腩）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 1.08);
      // 右上小巧圆头与修长颈部溜肩
      c.bezierCurveTo(r * 0.33, -r * 1.08, r * 0.38, -r * 0.66, r * 0.46, -r * 0.32);
      // 右侧圆润鼓起的大肚腩曲线
      c.bezierCurveTo(r * 0.66, r * 0.16, r * 0.60, r * 0.72, 0, r * 0.73);
      // 左侧对称饱满大肚腩曲线
      c.bezierCurveTo(-r * 0.60, r * 0.72, -r * 0.66, r * 0.16, -r * 0.46, -r * 0.32);
      // 左上颈部与小头顶收合
      c.bezierCurveTo(-r * 0.38, -r * 0.66, -r * 0.33, -r * 1.08, 0, -r * 1.08);
      c.closePath();
    },
    { cx: 0, cy: -r * 0.06, rx: r * 0.62, ry: r * 0.96 },
    glaze,
    brilliance
  );

  // 3. 圆肚腩正中央温润饱满的奶香高光晕
  drawBellyGlow(ctx, -r * 0.04, r * 0.24, r * 0.39, r * 0.38, glaze, isPinkSpecies ? 0.38 : 0.34);

  // 4. 双手从溜肩自然弯向肚皮正前方乖巧捧肚（原图奶娃最灵魂的捧肚小手姿态！）
  // 手臂下方贴着圆肚的细微柔和立体接触投影
  ctx.fillStyle = rgba(glaze.deep, 0.16);
  ctx.beginPath();
  ctx.ellipse(0, r * 0.11, r * 0.34, r * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();

  // 左右两只小软手从肩侧弧形合抱至肚皮正前方
  drawSoftCapsule(ctx, -r * 0.44, -r * 0.14, -r * 0.11, r * 0.08, r * 0.155, armSub, brilliance, { specScale: 1.1 });
  drawSoftCapsule(ctx, r * 0.44, -r * 0.14, r * 0.11, r * 0.08, r * 0.155, armSub, brilliance, { specScale: 1.1 });

  // 5. 小头顶偏上区域的清澈小黑豆眼与极简呆萌小抿嘴
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.72,
    scale: 0.62,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.39,
    eyeSize: 0.105,
    mouthOffsetY: 0.11
  });
}

/**
 * 2. `sigma`（西格玛奶娃）：
 * 壮硕宽肩斜方肌 + 胸前交叉抱臂的饱满立体双肱二头肌与前臂 + 笃定眼神
 */
function sculptSigmaMochi(ctx, r, glaze, brilliance, mood, blink) {
  const muscleShade = createSubGlaze(glaze, 0.08);

  // 沉稳敦实的宽下盘与短粗底座腿
  drawSoftEllipsoid(ctx, -r * 0.42, r * 0.84, r * 0.26, r * 0.18, -0.06, muscleShade, brilliance);
  drawSoftEllipsoid(ctx, r * 0.42, r * 0.84, r * 0.26, r * 0.18, 0.06, muscleShade, brilliance);

  // 倒梯形壮硕胸背与饱满斜方肌躯干
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.58);
      c.bezierCurveTo(r * 0.68, -r * 0.56, r * 1.08, -r * 0.22, r * 1.02, r * 0.28);
      c.bezierCurveTo(r * 0.96, r * 0.76, r * 0.62, r * 0.88, 0, r * 0.88);
      c.bezierCurveTo(-r * 0.62, r * 0.88, -r * 0.96, r * 0.76, -r * 1.02, r * 0.28);
      c.bezierCurveTo(-r * 1.08, -r * 0.22, -r * 0.68, -r * 0.56, 0, -r * 0.58);
      c.closePath();
    },
    { cx: 0, cy: r * 0.18, rx: r * 1.04, ry: r * 0.76 },
    glaze,
    brilliance
  );

  // 左右两侧浑圆鼓起的立体三角肌大肩头 + 肱二头肌峰
  drawSoftEllipsoid(ctx, -r * 0.82, r * 0.08, r * 0.36, r * 0.42, 0.22, glaze, brilliance, { specScale: 1.15 });
  drawSoftEllipsoid(ctx, r * 0.82, r * 0.08, r * 0.36, r * 0.42, -0.22, glaze, brilliance, { specScale: 1.15 });

  // 胸肌中缝微弱立体沟壑暗影
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.22);
  ctx.lineTo(0, r * 0.12);
  ctx.strokeStyle = rgba(glaze.deep, 0.34);
  ctx.lineWidth = Math.max(1.0, r * 0.048);
  ctx.lineCap = 'round';
  ctx.stroke();

  // 精悍圆润的头部（稳坐于宽厚斜方肌之上）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.98);
      c.bezierCurveTo(r * 0.44, -r * 0.98, r * 0.50, -r * 0.58, r * 0.46, -r * 0.32);
      c.bezierCurveTo(r * 0.36, -r * 0.12, -r * 0.36, -r * 0.12, -r * 0.46, -r * 0.32);
      c.bezierCurveTo(-r * 0.50, -r * 0.58, -r * 0.44, -r * 0.98, 0, -r * 0.98);
      c.closePath();
    },
    { cx: 0, cy: -r * 0.56, rx: r * 0.48, ry: r * 0.44 },
    glaze,
    brilliance
  );

  // 抱臂下方的深邃胸腹环境光遮蔽（凸显交叉双臂的悬空立体厚度）
  ctx.fillStyle = rgba(glaze.deep, 0.34);
  ctx.beginPath();
  ctx.ellipse(0, r * 0.45, r * 0.78, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // 左肱二头肌内鼓球 + 右臂下叠粗壮前臂
  drawSoftEllipsoid(ctx, -r * 0.52, r * 0.22, r * 0.30, r * 0.24, 0.28, glaze, brilliance, { specScale: 1.2 });
  drawSoftEllipsoid(ctx, r * 0.52, r * 0.22, r * 0.30, r * 0.24, -0.28, glaze, brilliance, { specScale: 1.2 });

  // 下层交叠前臂（从右侧抱向左侧）
  drawSoftCapsule(ctx, r * 0.62, r * 0.36, -r * 0.36, r * 0.48, r * 0.42, muscleShade, brilliance);

  // 两臂交叠处的立体接触阴影
  ctx.fillStyle = rgba(glaze.deep, 0.32);
  ctx.beginPath();
  ctx.ellipse(r * 0.04, r * 0.42, r * 0.52, r * 0.16, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // 上层主交叠粗壮前臂（从左侧霸气横抱向右侧，肌肉高光饱满）
  drawSoftCapsule(ctx, -r * 0.64, r * 0.34, r * 0.46, r * 0.46, r * 0.45, glaze, brilliance, { specScale: 1.25 });

  // 搭在右臂内侧的抱臂小拳头微凸
  drawSoftEllipsoid(ctx, r * 0.54, r * 0.40, r * 0.18, r * 0.15, -0.2, glaze, brilliance);

  // 笃定深邃的西格玛五官
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.56,
    scale: 0.74,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.34,
    variant: 'sigma'
  });
}

/**
 * 3. `naidan`（奶蛋）：
 * 浑圆饱满无四肢黄金比例蛋形软团，极致通透柔滑
 */
function sculptEggMochi(ctx, r, glaze, brilliance, mood, blink) {
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.96);
      c.bezierCurveTo(r * 0.58, -r * 0.96, r * 0.90, -r * 0.26, r * 0.88, r * 0.32);
      c.bezierCurveTo(r * 0.86, r * 0.80, r * 0.48, r * 0.94, 0, r * 0.94);
      c.bezierCurveTo(-r * 0.48, r * 0.94, -r * 0.86, r * 0.80, -r * 0.88, r * 0.32);
      c.bezierCurveTo(-r * 0.90, -r * 0.26, -r * 0.58, -r * 0.96, 0, -r * 0.96);
      c.closePath();
    },
    { cx: 0, cy: r * 0.04, rx: r * 0.88, ry: r * 0.95 },
    glaze,
    brilliance,
    { specScale: 1.25 }
  );

  drawBellyGlow(ctx, -r * 0.06, r * 0.22, r * 0.52, r * 0.46, glaze, 0.28);

  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.22,
    scale: 0.95,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.34
  });
}

/**
 * 4. `xiaonaiwa`（小奶娃）：
 * 欢快张开双臂 + 一脚着地一脚俏皮微抬踢起的元气蹦跳小团子
 */
function sculptSpriteMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const wave = Math.sin(time * 4.2) * 0.12;
  const limbShade = createSubGlaze(glaze, 0.1);

  ctx.save();
  ctx.rotate(-0.06); // 元气俏皮微侧倾

  // 左腿稳稳踩地，右腿欢快向上微抬翘起
  drawSoftCapsule(ctx, -r * 0.28, r * 0.52, -r * 0.32, r * 0.92, r * 0.26, limbShade, brilliance);
  drawSoftCapsule(ctx, r * 0.26, r * 0.48, r * 0.54, r * 0.72 - wave * r * 0.2, r * 0.26, limbShade, brilliance);

  // 向左右斜上方大大张开欢呼的两只迷你小短手
  drawSoftCapsule(
    ctx,
    -r * 0.52,
    -r * 0.02,
    -r * 0.96,
    -r * (0.30 + wave * 0.45),
    r * 0.25,
    glaze,
    brilliance
  );
  drawSoftCapsule(
    ctx,
    r * 0.52,
    -r * 0.04,
    r * 0.96,
    -r * (0.36 - wave * 0.45),
    r * 0.25,
    glaze,
    brilliance
  );

  // 娇小圆滚滚的头身合一糯米团躯干
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.84);
      c.bezierCurveTo(r * 0.58, -r * 0.84, r * 0.78, -r * 0.24, r * 0.74, r * 0.26);
      c.bezierCurveTo(r * 0.70, r * 0.68, r * 0.38, r * 0.74, 0, r * 0.74);
      c.bezierCurveTo(-r * 0.38, r * 0.74, -r * 0.70, r * 0.68, -r * 0.74, r * 0.26);
      c.bezierCurveTo(-r * 0.78, -r * 0.24, -r * 0.58, -r * 0.84, 0, -r * 0.84);
      c.closePath();
    },
    { cx: 0, cy: -r * 0.04, rx: r * 0.75, ry: r * 0.80 },
    glaze,
    brilliance
  );

  drawBellyGlow(ctx, 0, r * 0.18, r * 0.42, r * 0.36, glaze, 0.28);

  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.30,
    scale: 0.88,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.34
  });

  ctx.restore();
}

/**
 * 5. `naigou`（奶狗）：
 * 四足站立小身体 + 两侧深一阶软糯焦糖垂耳 + 欢快摇摆小尾巴 + 小狗鼻点
 */
function sculptPuppyMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const earGlaze = createSubGlaze(glaze, 0.44);
  const backLegGlaze = createSubGlaze(glaze, 0.24);
  const wag = Math.sin(time * 6.5) * 0.22;

  // 1. 身后欢快摇摆的上翘小狗尾巴
  drawSoftCapsule(
    ctx,
    r * 0.58,
    r * 0.22,
    r * (0.94 + wag * 0.25),
    -r * (0.14 - Math.abs(wag) * 0.15),
    r * 0.20,
    glaze,
    brilliance
  );

  // 2. 后层两条敦实小短腿（带景深色差）
  drawSoftCapsule(ctx, -r * 0.18, r * 0.48, -r * 0.20, r * 0.90, r * 0.24, backLegGlaze, brilliance);
  drawSoftCapsule(ctx, r * 0.54, r * 0.46, r * 0.58, r * 0.88, r * 0.24, backLegGlaze, brilliance);

  // 3. 四足站立的饱满小狗胸腹躯干（右侧延伸出圆润小狗背臀）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(-r * 0.58, r * 0.08);
      c.bezierCurveTo(-r * 0.62, -r * 0.26, r * 0.72, -r * 0.22, r * 0.76, r * 0.22);
      c.bezierCurveTo(r * 0.78, r * 0.60, r * 0.36, r * 0.66, 0, r * 0.64);
      c.bezierCurveTo(-r * 0.42, r * 0.64, -r * 0.56, r * 0.42, -r * 0.58, r * 0.08);
      c.closePath();
    },
    { cx: r * 0.08, cy: r * 0.24, rx: r * 0.70, ry: r * 0.44 },
    glaze,
    brilliance
  );

  // 4. 前层两条挺立的小狗短腿
  drawSoftCapsule(ctx, -r * 0.42, r * 0.46, -r * 0.44, r * 0.93, r * 0.26, glaze, brilliance);
  drawSoftCapsule(ctx, r * 0.26, r * 0.46, r * 0.28, r * 0.93, r * 0.26, glaze, brilliance);

  // 5. 圆润饱满的小狗脑袋（位于左前方，略微歪头卖萌）
  // 后侧右垂耳（先画在头后半侧）
  drawSoftEllipsoid(ctx, r * 0.34, -r * 0.36, r * 0.19, r * 0.38, -0.36, earGlaze, brilliance);

  fillVolumetricShape(
    ctx,
    (c) => {
      c.ellipse(-r * 0.12, -r * 0.36, r * 0.56, r * 0.50, 0, 0, Math.PI * 2);
    },
    { cx: -r * 0.12, cy: -r * 0.36, rx: r * 0.56, ry: r * 0.50 },
    glaze,
    brilliance
  );

  // 前侧左软糯垂耳（贴在脸颊旁轻轻晃动）
  drawSoftEllipsoid(
    ctx,
    -r * 0.64,
    -r * 0.34,
    r * 0.19,
    r * 0.39,
    0.34 + wag * 0.18,
    earGlaze,
    brilliance
  );

  // 小狗鼻点与开朗表情
  drawMochiFace(ctx, {
    x: -r * 0.10,
    y: -r * 0.36,
    scale: 0.84,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.33,
    variant: 'dog'
  });
}

/**
 * 6. `naishu`（奶鼠）：
 * 头顶两只超大正圆招风耳（内嵌淡粉内耳窝）+ 圆润鼠身 + 细俏弯曲小尾巴
 */
function sculptMouseMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const tailSway = Math.sin(time * 3.6) * r * 0.08;
  const legSub = createSubGlaze(glaze, 0.12);

  // 1. 身后探出的细俏弯曲软尾巴
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r * 0.45, r * 0.56);
  ctx.bezierCurveTo(r * 0.96, r * 0.62, r * 1.12, r * 0.16 + tailSway, r * 0.88, -r * 0.06 + tailSway);
  ctx.strokeStyle = glaze.lo;
  ctx.lineWidth = Math.max(1.4, r * 0.11);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = glaze.mid;
  ctx.lineWidth = Math.max(0.9, r * 0.065);
  ctx.stroke();
  ctx.restore();

  // 2. 头顶两侧标志性超大正圆招风耳 + 温暖淡粉内耳窝
  for (const dir of [-1, 1]) {
    const ex = dir * r * 0.56;
    const ey = -r * 0.68;
    const er = r * 0.36;
    drawSoftEllipsoid(ctx, ex, ey, er, er * 0.96, dir * 0.15, glaze, brilliance);

    // 淡粉珊瑚色内耳窝渐变
    const innerR = er * 0.62;
    const inGrad = ctx.createRadialGradient(ex - dir * innerR * 0.15, ey - innerR * 0.1, 0.2, ex, ey, innerR);
    inGrad.addColorStop(0, '#FAD2D8');
    inGrad.addColorStop(0.7, '#E598A4');
    inGrad.addColorStop(1, rgba(glaze.mid, 0));
    ctx.fillStyle = inGrad;
    ctx.beginPath();
    ctx.arc(ex + dir * er * 0.04, ey + er * 0.04, innerR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 两只小巧站立短脚
  drawSoftEllipsoid(ctx, -r * 0.34, r * 0.86, r * 0.19, r * 0.14, -0.1, legSub, brilliance);
  drawSoftEllipsoid(ctx, r * 0.34, r * 0.86, r * 0.19, r * 0.14, 0.1, legSub, brilliance);

  // 4. 左手俏皮微举打招呼
  drawSoftCapsule(ctx, -r * 0.54, r * 0.08, -r * 0.86, -r * 0.14, r * 0.23, glaze, brilliance);

  // 5. 圆滚滚梨形小鼠肚躯干
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.78);
      c.bezierCurveTo(r * 0.56, -r * 0.78, r * 0.78, -r * 0.18, r * 0.74, r * 0.34);
      c.bezierCurveTo(r * 0.70, r * 0.78, r * 0.38, r * 0.84, 0, r * 0.84);
      c.bezierCurveTo(-r * 0.38, r * 0.84, -r * 0.70, r * 0.78, -r * 0.74, r * 0.34);
      c.bezierCurveTo(-r * 0.78, -r * 0.18, -r * 0.56, -r * 0.78, 0, -r * 0.78);
      c.closePath();
    },
    { cx: 0, cy: r * 0.06, rx: r * 0.75, ry: r * 0.82 },
    glaze,
    brilliance
  );

  drawBellyGlow(ctx, 0, r * 0.26, r * 0.44, r * 0.38, glaze, 0.30);

  // 右手乖巧贴在肚皮旁
  drawSoftEllipsoid(ctx, r * 0.62, r * 0.22, r * 0.14, r * 0.24, -0.35, glaze, brilliance);

  // 灵动鼠脸五官
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.24,
    scale: 0.88,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.35,
    variant: 'mouse'
  });
}

/**
 * 7. `naidou`（奶豆）：
 * 比奶蛋更扁圆宽阔的横向小黄豆软团 + 宽眼距大弯月开心笑脸
 */
function sculptBeanMochi(ctx, r, glaze, brilliance, mood, blink) {
  // 宽扁饱满的软黄豆椭球曲线（带极轻微的豆荚腰线曲率）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.76);
      c.bezierCurveTo(r * 0.72, -r * 0.78, r * 1.08, -r * 0.34, r * 1.06, r * 0.12);
      c.bezierCurveTo(r * 1.04, r * 0.62, r * 0.60, r * 0.82, 0, r * 0.80);
      c.bezierCurveTo(-r * 0.60, r * 0.82, -r * 1.04, r * 0.62, -r * 1.06, r * 0.12);
      c.bezierCurveTo(-r * 1.08, -r * 0.34, -r * 0.72, -r * 0.78, 0, -r * 0.76);
      c.closePath();
    },
    { cx: 0, cy: r * 0.04, rx: r * 1.06, ry: r * 0.78 },
    glaze,
    brilliance,
    { specScale: 1.3 }
  );

  drawBellyGlow(ctx, -r * 0.08, r * 0.18, r * 0.60, r * 0.38, glaze, 0.28);

  // 宽眼距与大弯月开心笑脸
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.08,
    scale: 0.98,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.44,
    eyeSize: 0.10,
    mouthOffsetY: 0.11,
    variant: 'bean'
  });
}

/**
 * 9. `naiji`（奶鸡）：
 * 头顶三瓣瑞士朱砂红（#E8431F）立体软鸡冠 + 橙黄小尖喙 + 高翘三羽蓬松尾羽 + 立体小翅膀
 */
function sculptChickMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const crestGlaze = {
    hi: '#FF8A70',
    mid: VERMILION_RED,
    lo: '#AD2409',
    deep: '#661102',
    rim: '#FFD6CC',
    blush: glaze.blush
  };
  const wingFlap = Math.sin(time * 4.0) * 0.08;

  // 1. 琥珀橙黄纤巧小鸡爪
  ctx.strokeStyle = '#E07A00';
  ctx.lineWidth = Math.max(1.2, r * 0.075);
  ctx.lineCap = 'round';
  for (const lx of [-r * 0.22, r * 0.16]) {
    ctx.beginPath();
    ctx.moveTo(lx, r * 0.70);
    ctx.lineTo(lx, r * 0.95);
    ctx.moveTo(lx - r * 0.12, r * 0.97);
    ctx.lineTo(lx, r * 0.93);
    ctx.lineTo(lx + r * 0.11, r * 0.97);
    ctx.stroke();
  }

  // 2. 身后高高翘起的三羽扇形蓬松立体黄尾羽
  const tailAngles = [0.55, 0.28, 0.02];
  for (let i = 0; i < 3; i++) {
    const ang = tailAngles[i];
    drawSoftEllipsoid(
      ctx,
      -r * (0.66 + i * 0.08),
      -r * (0.04 + i * 0.18),
      r * 0.34,
      r * 0.16,
      ang,
      glaze,
      brilliance
    );
  }

  // 3. 头顶三瓣饱满圆润的瑞士朱砂红（#E8431F）3D 软鸡冠
  drawSoftEllipsoid(ctx, -r * 0.16, -r * 0.84, r * 0.13, r * 0.18, -0.32, crestGlaze, brilliance);
  drawSoftEllipsoid(ctx, r * 0.20, -r * 0.82, r * 0.13, r * 0.17, 0.34, crestGlaze, brilliance);
  drawSoftEllipsoid(ctx, r * 0.02, -r * 0.92, r * 0.155, r * 0.22, 0.04, crestGlaze, brilliance, { specScale: 1.25 });

  // 4. 胸脯饱满前挺、尾部丰润圆翘的小肥鸡身躯
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(r * 0.06, -r * 0.80);
      c.bezierCurveTo(r * 0.54, -r * 0.80, r * 0.64, -r * 0.32, r * 0.76, r * 0.06);
      c.bezierCurveTo(r * 0.86, r * 0.52, r * 0.48, r * 0.80, -r * 0.06, r * 0.80);
      c.bezierCurveTo(-r * 0.60, r * 0.80, -r * 0.82, r * 0.44, -r * 0.70, 0);
      c.bezierCurveTo(-r * 0.56, -r * 0.30, -r * 0.40, -r * 0.80, r * 0.06, -r * 0.80);
      c.closePath();
    },
    { cx: r * 0.02, cy: r * 0.05, rx: r * 0.76, ry: r * 0.82 },
    glaze,
    brilliance
  );

  drawBellyGlow(ctx, r * 0.12, r * 0.22, r * 0.44, r * 0.38, glaze, 0.28);

  // 5. 体侧圆润饱满的立体小翅膀（随呼吸微微轻扇）
  drawSoftEllipsoid(
    ctx,
    -r * 0.18,
    r * 0.20,
    r * 0.33,
    r * 0.21,
    -0.24 + wingFlap,
    glaze,
    brilliance,
    { outlineAlpha: 0.30 }
  );

  // 6. 灵动圆眼与立体橙黄小尖喙
  drawMochiFace(ctx, {
    x: r * 0.12,
    y: -r * 0.40,
    scale: 0.82,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.34,
    variant: 'chick'
  });
}

/**
 * 10. `naimao`（奶猫）：
 * 尖尖三角猫耳 + 趴卧揣手猫猫虫吐司团子造型（Cat Loaf） + 慵懒微摆猫尾
 */
function sculptCatLoafMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const tailWag = Math.sin(time * 2.8) * r * 0.10;

  // 1. 身后右侧慵懒卷出的圆头软猫尾
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r * 0.68, r * 0.58);
  ctx.bezierCurveTo(r * 1.12, r * 0.56, r * 1.16, r * 0.08 + tailWag, r * 0.90, -r * 0.04 + tailWag);
  ctx.strokeStyle = glaze.lo;
  ctx.lineWidth = Math.max(2.0, r * 0.20);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = glaze.mid;
  ctx.lineWidth = Math.max(1.2, r * 0.13);
  ctx.stroke();
  ctx.restore();

  // 2. 头顶两侧饱满尖润的 3D 三角猫耳（含浅粉内耳）
  for (const dir of [-1, 1]) {
    const baseX = dir * r * 0.35;
    const tipX = dir * r * 0.56;
    const tipY = -r * 0.92;
    fillVolumetricShape(
      ctx,
      (c) => {
        c.moveTo(baseX - dir * r * 0.22, -r * 0.46);
        c.quadraticCurveTo(tipX - dir * r * 0.06, tipY, tipX, tipY);
        c.quadraticCurveTo(tipX + dir * r * 0.08, -r * 0.62, baseX + dir * r * 0.22, -r * 0.32);
        c.closePath();
      },
      { cx: baseX, cy: -r * 0.64, rx: r * 0.26, ry: r * 0.28 },
      glaze,
      brilliance
    );

    // 柔和粉嫩猫内耳
    ctx.fillStyle = 'rgba(235, 148, 160, 0.52)';
    ctx.beginPath();
    ctx.moveTo(baseX - dir * r * 0.08, -r * 0.48);
    ctx.lineTo(tipX - dir * r * 0.04, tipY + r * 0.14);
    ctx.lineTo(baseX + dir * r * 0.12, -r * 0.40);
    ctx.closePath();
    ctx.fill();
  }

  // 3. 趴卧在地的丰满“猫猫虫吐司团子”一体式软身躯（前高后圆伏）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(-r * 0.08, -r * 0.72);
      c.bezierCurveTo(r * 0.46, -r * 0.72, r * 0.62, -r * 0.24, r * 0.84, r * 0.18);
      c.bezierCurveTo(r * 0.98, r * 0.48, r * 0.86, r * 0.78, r * 0.36, r * 0.78);
      c.lineTo(-r * 0.46, r * 0.78);
      c.bezierCurveTo(-r * 0.88, r * 0.78, -r * 0.92, r * 0.34, -r * 0.74, -r * 0.10);
      c.bezierCurveTo(-r * 0.64, -r * 0.42, -r * 0.52, -r * 0.72, -r * 0.08, -r * 0.72);
      c.closePath();
    },
    { cx: 0, cy: r * 0.08, rx: r * 0.88, ry: r * 0.78 },
    glaze,
    brilliance
  );

  drawBellyGlow(ctx, -r * 0.10, r * 0.26, r * 0.48, r * 0.36, glaze, 0.28);

  // 4. 揣在胸脯正下方的两只圆乎乎小猫爪（揣手手特征！）
  drawSoftEllipsoid(ctx, -r * 0.30, r * 0.70, r * 0.21, r * 0.135, 0.08, glaze, brilliance, { outlineAlpha: 0.32 });
  drawSoftEllipsoid(ctx, r * 0.14, r * 0.70, r * 0.21, r * 0.135, -0.08, glaze, brilliance, { outlineAlpha: 0.32 });

  // 5. 软萌猫系五官
  drawMochiFace(ctx, {
    x: -r * 0.08,
    y: -r * 0.24,
    scale: 0.86,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.35,
    variant: 'cat'
  });
}

/**
 * 11. `naishi`（奶屎）：
 * 三层黄金阿基米德螺旋盘绕向上的软萌冰淇淋团子造型，层间具深邃体积接触阴影与独立高光
 */
function sculptSwirlMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const tipWobble = Math.sin(time * 3.8) * r * 0.06;

  // 第 1 层（最底层）：最宽阔厚实的圆润螺旋底座软盘
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(-r * 0.76, r * 0.30);
      c.bezierCurveTo(-r * 1.06, r * 0.34, -r * 1.08, r * 0.88, 0, r * 0.88);
      c.bezierCurveTo(r * 1.08, r * 0.88, r * 1.06, r * 0.34, r * 0.76, r * 0.30);
      c.quadraticCurveTo(0, r * 0.18, -r * 0.76, r * 0.30);
      c.closePath();
    },
    { cx: 0, cy: r * 0.56, rx: r * 0.98, ry: r * 0.34 },
    glaze,
    brilliance
  );

  // 底层与中层之间的螺旋压叠环境光遮蔽（AO 弧形暗影）
  ctx.fillStyle = rgba(glaze.deep, 0.36);
  ctx.beginPath();
  ctx.ellipse(0, r * 0.34, r * 0.74, r * 0.14, 0.03, 0, Math.PI * 2);
  ctx.fill();

  // 第 2 层（中层）：饱满盘绕中段软团
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(-r * 0.54, -r * 0.16);
      c.bezierCurveTo(-r * 0.84, -r * 0.10, -r * 0.86, r * 0.40, 0, r * 0.40);
      c.bezierCurveTo(r * 0.86, r * 0.40, r * 0.84, -r * 0.10, r * 0.54, -r * 0.16);
      c.quadraticCurveTo(0, -r * 0.26, -r * 0.54, -r * 0.16);
      c.closePath();
    },
    { cx: 0, cy: r * 0.10, rx: r * 0.76, ry: r * 0.30 },
    glaze,
    brilliance
  );

  // 中层与顶层之间的接触 AO 暗影
  ctx.fillStyle = rgba(glaze.deep, 0.34);
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.13, r * 0.52, r * 0.11, -0.03, 0, Math.PI * 2);
  ctx.fill();

  // 第 3 层（顶层 + Q 弹上卷软冰淇淋螺旋翘尖）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(-r * 0.52, -r * 0.14);
      c.bezierCurveTo(-r * 0.60, -r * 0.54, -r * 0.24, -r * 0.76, -r * 0.04 + tipWobble, -r * 0.98);
      c.bezierCurveTo(r * 0.14 + tipWobble, -r * 1.04, r * 0.12 + tipWobble, -r * 0.80, r * 0.26, -r * 0.66);
      c.bezierCurveTo(r * 0.56, -r * 0.50, r * 0.58, -r * 0.14, r * 0.48, -r * 0.10);
      c.quadraticCurveTo(0, 0, -r * 0.52, -r * 0.14);
      c.closePath();
    },
    { cx: 0, cy: -r * 0.46, rx: r * 0.54, ry: r * 0.48 },
    glaze,
    brilliance,
    { specScale: 1.25 }
  );

  // 在中上层黄金视觉区绘制俏皮五官
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.22,
    scale: 0.78,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.33
  });
}

/**
 * 12. `dounai`（豆奶）：
 * 拥有立体可可棕齐刘海波波头（妹妹头 Bob-Cut）发型的温婉拟人小奶娃
 */
function sculptBobCutMochi(ctx, r, glaze, brilliance, mood, blink) {
  const hairGlaze = {
    hi: '#7A5035',
    mid: '#4D2E1B',
    lo: '#2E1A0E',
    deep: '#1A0D06',
    rim: '#B08261',
    blush: glaze.blush
  };
  const limbSub = createSubGlaze(glaze, 0.1);

  // 1. 脑后内扣的波波头深棕发底衬层
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.96);
      c.bezierCurveTo(r * 0.68, -r * 0.96, r * 0.70, -r * 0.28, r * 0.54, -r * 0.08);
      c.lineTo(-r * 0.54, -r * 0.08);
      c.bezierCurveTo(-r * 0.70, -r * 0.28, -r * 0.68, -r * 0.96, 0, -r * 0.96);
      c.closePath();
    },
    { cx: 0, cy: -r * 0.50, rx: r * 0.66, ry: r * 0.48 },
    hairGlaze,
    brilliance * 0.8
  );

  // 2. 乖巧并拢直立的两只纤巧小腿与微张双臂
  drawSoftCapsule(ctx, -r * 0.22, r * 0.52, -r * 0.24, r * 0.94, r * 0.23, limbSub, brilliance);
  drawSoftCapsule(ctx, r * 0.22, r * 0.52, r * 0.24, r * 0.94, r * 0.23, limbSub, brilliance);
  drawSoftCapsule(ctx, -r * 0.36, -r * 0.02, -r * 0.56, r * 0.42, r * 0.20, glaze, brilliance);
  drawSoftCapsule(ctx, r * 0.36, -r * 0.02, r * 0.56, r * 0.42, r * 0.20, glaze, brilliance);

  // 3. 拟人圆润小肚肚躯干
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.18);
      c.bezierCurveTo(r * 0.38, -r * 0.18, r * 0.50, r * 0.24, r * 0.44, r * 0.58);
      c.bezierCurveTo(r * 0.38, r * 0.74, -r * 0.38, r * 0.74, -r * 0.44, r * 0.58);
      c.bezierCurveTo(-r * 0.50, r * 0.24, -r * 0.38, -r * 0.18, 0, -r * 0.18);
      c.closePath();
    },
    { cx: 0, cy: r * 0.28, rx: r * 0.46, ry: r * 0.46 },
    glaze,
    brilliance
  );

  // 4. 圆润乖巧的小脸蛋
  drawSoftEllipsoid(ctx, 0, -r * 0.46, r * 0.49, r * 0.44, 0, glaze, brilliance);

  // 5. 温婉五官（在齐刘海下方）
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.38,
    scale: 0.74,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.34
  });

  // 6. 前层标志性可可棕齐刘海与包裹双颊的内扣妹妹头发片
  fillVolumetricShape(
    ctx,
    (c) => {
      // 头顶圆弧到右侧内扣发梢
      c.moveTo(0, -r * 0.98);
      c.bezierCurveTo(r * 0.58, -r * 0.98, r * 0.66, -r * 0.46, r * 0.48, -r * 0.10);
      c.quadraticCurveTo(r * 0.40, -r * 0.24, r * 0.40, -r * 0.54);
      // 整齐饱满带一道微巧分缝的齐刘海底沿
      c.quadraticCurveTo(r * 0.18, -r * 0.51, r * 0.10, -r * 0.54);
      c.lineTo(r * 0.06, -r * 0.63);
      c.lineTo(r * 0.01, -r * 0.53);
      c.quadraticCurveTo(-r * 0.20, -r * 0.51, -r * 0.40, -r * 0.54);
      // 左侧内扣发梢回到头顶
      c.quadraticCurveTo(-r * 0.40, -r * 0.24, -r * 0.48, -r * 0.10);
      c.bezierCurveTo(-r * 0.66, -r * 0.46, -r * 0.58, -r * 0.98, 0, -r * 0.98);
      c.closePath();
    },
    { cx: 0, cy: -r * 0.64, rx: r * 0.58, ry: r * 0.42 },
    hairGlaze,
    brilliance
  );

  // 发丝天使环丝缎弧形高光带
  ctx.beginPath();
  ctx.arc(0, -r * 0.48, r * 0.38, -Math.PI * 0.80, -Math.PI * 0.20);
  ctx.strokeStyle = rgba('#D9B391', 0.34 + 0.22 * brilliance);
  ctx.lineWidth = Math.max(1.0, r * 0.058);
  ctx.lineCap = 'round';
  ctx.stroke();
}

/**
 * 13. `naitu`（奶兔）：
 * 头顶两只修长竖立且随 `time` 轻柔摇曳的长兔耳 + 圆绒球小短腿与兔团身
 */
function sculptBunnyMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const earSwayL = Math.sin(time * 2.4) * 0.08;
  const earSwayR = Math.sin(time * 2.4 + 0.9) * 0.08;
  const legSub = createSubGlaze(glaze, 0.1);

  // 侧面微露的圆绒球小兔尾
  drawSoftEllipsoid(ctx, r * 0.64, r * 0.58, r * 0.18, r * 0.17, 0, glaze, brilliance);

  // 头顶两只修长饱满的竖立长兔耳（随微风柔和摇晃）
  const ears = [
    { x: -r * 0.24, y: -r * 0.52, angle: -0.14 + earSwayL },
    { x: r * 0.24, y: -r * 0.52, angle: 0.12 + earSwayR }
  ];
  for (const ear of ears) {
    ctx.save();
    ctx.translate(ear.x, ear.y);
    ctx.rotate(ear.angle);
    // 兔耳外廓
    drawSoftEllipsoid(ctx, 0, -r * 0.38, r * 0.19, r * 0.46, 0, glaze, brilliance);
    // 柔粉修长兔耳窝
    const inGrad = ctx.createLinearGradient(0, -r * 0.70, 0, -r * 0.08);
    inGrad.addColorStop(0, 'rgba(244, 162, 176, 0.62)');
    inGrad.addColorStop(1, 'rgba(244, 162, 176, 0.12)');
    ctx.fillStyle = inGrad;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.36, r * 0.095, r * 0.30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 两只圆绒球小短腿
  drawSoftEllipsoid(ctx, -r * 0.30, r * 0.86, r * 0.20, r * 0.15, -0.06, legSub, brilliance);
  drawSoftEllipsoid(ctx, r * 0.30, r * 0.86, r * 0.20, r * 0.15, 0.06, legSub, brilliance);

  // 圆糯软萌的兔团身子（上头下腹一体柔和葫芦梨形）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.62);
      c.bezierCurveTo(r * 0.54, -r * 0.62, r * 0.72, -r * 0.08, r * 0.68, r * 0.42);
      c.bezierCurveTo(r * 0.64, r * 0.80, r * 0.36, r * 0.86, 0, r * 0.86);
      c.bezierCurveTo(-r * 0.36, r * 0.86, -r * 0.64, r * 0.80, -r * 0.68, r * 0.42);
      c.bezierCurveTo(-r * 0.72, -r * 0.08, -r * 0.54, -r * 0.62, 0, -r * 0.62);
      c.closePath();
    },
    { cx: 0, cy: r * 0.14, rx: r * 0.69, ry: r * 0.74 },
    glaze,
    brilliance
  );

  drawBellyGlow(ctx, 0, r * 0.34, r * 0.40, r * 0.34, glaze, 0.30);

  // 胸前乖巧收拢的两只小短兔爪
  drawSoftEllipsoid(ctx, -r * 0.50, r * 0.28, r * 0.13, r * 0.21, 0.38, glaze, brilliance);
  drawSoftEllipsoid(ctx, r * 0.50, r * 0.28, r * 0.13, r * 0.21, -0.38, glaze, brilliance);

  // 兔兔温柔表情
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.16,
    scale: 0.84,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.34,
    variant: 'cat'
  });
}

/**
 * 14. `naiyu`（奶鱼）：
 * 流线型圆润海豹/人鱼上半身 + 随 `time` 柔顺摆动的分叉月牙尾鳍 + 两侧流线小胸鳍
 */
function sculptMermaidFishMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const swim = Math.sin(time * 3.5) * r * 0.16;
  const finSub = createSubGlaze(glaze, 0.10);

  // 1. 后侧小胸鳍（Flipper）
  drawSoftEllipsoid(ctx, -r * 0.54, -r * 0.02, r * 0.26, r * 0.13, -0.45 + swim * 0.008, finSub, brilliance);

  // 2. 末端随水流灵动摆动的分叉月牙海豹/人鱼尾鳍
  const tailTipX = -r * 0.48 + swim * 0.75;
  const tailTipY = r * 0.80;
  drawSoftEllipsoid(ctx, tailTipX - r * 0.16, tailTipY - r * 0.04, r * 0.24, r * 0.11, -0.65, finSub, brilliance);
  drawSoftEllipsoid(ctx, tailTipX + r * 0.12, tailTipY + r * 0.11, r * 0.24, r * 0.11, 0.45, finSub, brilliance);

  // 3. 优雅微倾的 S 形流线海豹/人鱼一体躯干（从右上方圆润头部柔滑收细至左下方鱼尾柄）
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(r * 0.24, -r * 0.90);
      c.bezierCurveTo(r * 0.68, -r * 0.86, r * 0.72, -r * 0.22, r * 0.48, r * 0.22);
      c.bezierCurveTo(r * 0.26, r * 0.58, -r * 0.10, r * 0.78, tailTipX, tailTipY);
      c.bezierCurveTo(tailTipX - r * 0.12, tailTipY - r * 0.12, -r * 0.36, r * 0.42, -r * 0.34, -r * 0.04);
      c.bezierCurveTo(-r * 0.32, -r * 0.52, -r * 0.16, -r * 0.92, r * 0.24, -r * 0.90);
      c.closePath();
    },
    { cx: r * 0.10, cy: -r * 0.06, rx: r * 0.64, ry: r * 0.88 },
    glaze,
    brilliance,
    { specScale: 1.2 }
  );

  drawBellyGlow(ctx, r * 0.12, -r * 0.02, r * 0.36, r * 0.44, glaze, 0.28);

  // 4. 前侧拍水流线小胸鳍
  drawSoftEllipsoid(ctx, r * 0.56, r * 0.10, r * 0.27, r * 0.135, 0.42 - swim * 0.01, glaze, brilliance);

  // 5. 头部灵动五官
  drawMochiFace(ctx, {
    x: r * 0.20,
    y: -r * 0.48,
    scale: 0.76,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.33
  });
}

/**
 * 15. `naicha`（奶茶）：
 * 圆润马克杯身体 + 右侧立体杯耳把手 + 顶部椭圆杯口荡漾红茶/黑糖珍珠液面 + 可可棕蝴蝶领结 + 双小短腿
 */
function sculptMilkTeaMugMochi(ctx, r, glaze, brilliance, mood, blink, time) {
  const legSub = createSubGlaze(glaze, 0.14);
  const ripple = Math.sin(time * 2.6) * r * 0.03;

  // 1. 右侧立体 C 形马克杯耳把手
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(r * 0.74, -r * 0.02, r * 0.30, r * 0.34, 0, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.strokeStyle = glaze.lo;
  ctx.lineWidth = Math.max(2.2, r * 0.20);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = glaze.mid;
  ctx.lineWidth = Math.max(1.4, r * 0.13);
  ctx.stroke();
  ctx.strokeStyle = rgba(glaze.rim, 0.55);
  ctx.lineWidth = Math.max(0.7, r * 0.045);
  ctx.stroke();
  ctx.restore();

  // 2. 下方两只稳健分开的小短腿
  drawSoftCapsule(ctx, -r * 0.36, r * 0.58, -r * 0.38, r * 0.94, r * 0.25, legSub, brilliance);
  drawSoftCapsule(ctx, r * 0.36, r * 0.58, r * 0.38, r * 0.94, r * 0.25, legSub, brilliance);

  // 3. 圆润厚壁陶瓷软胶马克杯主体
  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(-r * 0.76, -r * 0.54);
      c.lineTo(r * 0.76, -r * 0.54);
      c.bezierCurveTo(r * 0.80, r * 0.14, r * 0.68, r * 0.76, 0, r * 0.76);
      c.bezierCurveTo(-r * 0.68, r * 0.76, -r * 0.80, r * 0.14, -r * 0.76, -r * 0.54);
      c.closePath();
    },
    { cx: 0, cy: r * 0.12, rx: r * 0.78, ry: r * 0.68 },
    glaze,
    brilliance
  );

  // 4. 顶部立体椭圆杯口厚壁外沿与内壁暗调
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.54, r * 0.76, r * 0.23, 0, 0, Math.PI * 2);
  const rimGrad = ctx.createLinearGradient(-r * 0.76, -r * 0.76, r * 0.76, -r * 0.32);
  rimGrad.addColorStop(0, glaze.rim);
  rimGrad.addColorStop(0.5, glaze.hi);
  rimGrad.addColorStop(1, glaze.lo);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(glaze.deep, 0.25);
  ctx.lineWidth = Math.max(0.6, r * 0.03);
  ctx.stroke();

  // 杯口内部荡漾的醇香深琥珀红茶液面
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.53, r * 0.63, r * 0.165, 0, 0, Math.PI * 2);
  ctx.clip();

  const brewGrad = ctx.createRadialGradient(-r * 0.16, -r * 0.56, r * 0.04, 0, -r * 0.53, r * 0.66);
  brewGrad.addColorStop(0, '#9E582A');
  brewGrad.addColorStop(0.55, '#5E2E12');
  brewGrad.addColorStop(1, '#331606');
  ctx.fillStyle = brewGrad;
  ctx.fillRect(-r * 0.7, -r * 0.75, r * 1.4, r * 0.45);

  // 浮在茶汤里的三颗晶莹黑糖珍珠（Boba Pearls）
  const pearls = [
    { x: -r * 0.24 + ripple, y: -r * 0.51, pr: r * 0.085 },
    { x: r * 0.18 - ripple, y: -r * 0.54, pr: r * 0.09 },
    { x: -r * 0.02, y: -r * 0.48 + ripple * 0.5, pr: r * 0.078 }
  ];
  for (const p of pearls) {
    ctx.fillStyle = '#241006';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 226, 185, 0.55)';
    ctx.beginPath();
    ctx.arc(p.x - p.pr * 0.3, p.y - p.pr * 0.3, p.pr * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  // 茶汤微光液面涟漪弧
  ctx.beginPath();
  ctx.ellipse(ripple, -r * 0.55, r * 0.38, r * 0.065, 0, 0, Math.PI);
  ctx.strokeStyle = 'rgba(255, 238, 210, 0.36)';
  ctx.lineWidth = Math.max(0.7, r * 0.032);
  ctx.stroke();
  ctx.restore();

  // 5. 杯身正面开心绅士五官
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.12,
    scale: 0.84,
    r,
    mood,
    blink,
    glaze,
    eyeSpread: 0.35
  });

  // 6. 胸前标志性精致可可焦糖棕立体蝴蝶领结（Bowtie）
  const bowY = r * 0.34;
  const bowGlaze = {
    hi: '#8A5636',
    mid: '#57331D',
    lo: '#361D0E',
    deep: '#1F0F06',
    rim: '#C49370',
    blush: glaze.blush
  };
  // 左右蝴蝶结翼
  for (const dir of [-1, 1]) {
    fillVolumetricShape(
      ctx,
      (c) => {
        c.moveTo(0, bowY);
        c.quadraticCurveTo(dir * r * 0.24, bowY - r * 0.17, dir * r * 0.28, bowY - r * 0.08);
        c.quadraticCurveTo(dir * r * 0.31, bowY, dir * r * 0.28, bowY + r * 0.09);
        c.quadraticCurveTo(dir * r * 0.24, bowY + r * 0.17, 0, bowY);
        c.closePath();
      },
      { cx: dir * r * 0.15, cy: bowY, rx: r * 0.16, ry: r * 0.13 },
      bowGlaze,
      brilliance
    );
  }
  // 领结中央立体小圆结
  drawSoftEllipsoid(ctx, 0, bowY, r * 0.085, r * 0.095, 0, bowGlaze, brilliance, { specScale: 1.3 });
}

/**
 * 16. `naiping`（奶瓶）：
 * 上窄下宽半透凝乳质感梨形奶瓶身 + 顶部晶莹琥珀色软胶小奶嘴 + 侧面刻度微光
 */
function sculptMilkBottleMochi(ctx, r, glaze, brilliance, mood, blink) {
  // 1. 顶部晶莹琥珀色半透软胶小奶嘴（Nipple）
  const nippleGlaze = {
    hi: '#FFE39E',
    mid: '#E59F38',
    lo: '#A86214',
    deep: '#6B3905',
    rim: '#FFF8E6',
    blush: glaze.blush
  };
  drawSoftEllipsoid(ctx, 0, -r * 0.90, r * 0.145, r * 0.17, 0, nippleGlaze, brilliance, { specScale: 1.4 });
  // 奶嘴底座软胶环圈
  drawSoftEllipsoid(ctx, 0, -r * 0.76, r * 0.26, r * 0.09, 0, nippleGlaze, brilliance);

  // 2. 上窄下宽半透凝乳质感梨形葫芦奶瓶身（上部泛乳白高光，下部浓郁暖奶色）
  const bottleGlaze = {
    hi: mixHex(glaze.hi, CREAM_PAPER, 0.58),
    mid: mixHex(glaze.mid, CREAM_PAPER, 0.22),
    lo: glaze.lo,
    deep: glaze.deep,
    rim: CREAM_PAPER,
    blush: glaze.blush
  };

  fillVolumetricShape(
    ctx,
    (c) => {
      c.moveTo(0, -r * 0.74);
      c.bezierCurveTo(r * 0.30, -r * 0.74, r * 0.38, -r * 0.44, r * 0.58, -r * 0.10);
      c.bezierCurveTo(r * 0.88, r * 0.38, r * 0.70, r * 0.92, 0, r * 0.92);
      c.bezierCurveTo(-r * 0.70, r * 0.92, -r * 0.88, r * 0.38, -r * 0.58, -r * 0.10);
      c.bezierCurveTo(-r * 0.38, -r * 0.44, -r * 0.30, -r * 0.74, 0, -r * 0.74);
      c.closePath();
    },
    { cx: 0, cy: r * 0.16, rx: r * 0.78, ry: r * 0.86 },
    bottleGlaze,
    brilliance,
    { specScale: 1.35 }
  );

  // 3. 奶瓶上部乳白清透渐变与左侧玻璃流光高光条
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-r * 0.36, -r * 0.24);
  ctx.quadraticCurveTo(-r * 0.56, r * 0.22, -r * 0.44, r * 0.58);
  ctx.strokeStyle = rgba(CREAM_PAPER, 0.34 + 0.26 * brilliance);
  ctx.lineWidth = Math.max(1.1, r * 0.085);
  ctx.lineCap = 'round';
  ctx.stroke();

  // 右侧精致半透明容量微光刻度线
  ctx.strokeStyle = rgba(CREAM_PAPER, 0.42);
  ctx.lineWidth = Math.max(0.7, r * 0.032);
  for (let i = 0; i < 3; i++) {
    const ty = r * (0.04 + i * 0.20);
    const tw = i === 1 ? r * 0.17 : r * 0.11;
    ctx.beginPath();
    ctx.moveTo(r * 0.34, ty);
    ctx.lineTo(r * 0.34 + tw, ty);
    ctx.stroke();
  }
  ctx.restore();

  // 4. 瓶颈偏上小巧灵动的豆豆眼五官（忠实还原参考原图奶瓶神韵！）
  drawMochiFace(ctx, {
    x: 0,
    y: -r * 0.48,
    scale: 0.60,
    r,
    mood,
    blink,
    glaze: bottleGlaze,
    eyeSpread: 0.33
  });
}

// 各物种专属头顶挂环锚点、底部阴影基准线与捧杯高度微调表
const SPECIES_METRICS = {
  naiwa:       { crownY: -1.07, shadowY: 1.15, shadowW: 0.68, cupY: 0.16, portraitScale: 0.80, portraitY: 0.01 },
  naiwa_heart: { crownY: -1.05, shadowY: 1.12, shadowW: 0.72, cupY: 0.16, portraitScale: 0.80, portraitY: 0.01 },
  nailoong:    { crownY: -0.95, shadowY: 1.05, shadowW: 0.90, cupY: 0.24, portraitScale: 0.84, portraitY: 0.03 },
  sigma:     { crownY: -0.97, shadowY: 0.96, shadowW: 1.02, cupY: 0.34, portraitScale: 0.78, portraitY: 0.04 },
  naidan:    { crownY: -0.95, shadowY: 0.98, shadowW: 0.84, cupY: 0.28, portraitScale: 0.90, portraitY: 0.02 },
  xiaonaiwa: { crownY: -0.83, shadowY: 0.98, shadowW: 0.78, cupY: 0.22, portraitScale: 0.84, portraitY: 0.03 },
  naigou:    { crownY: -0.85, shadowY: 0.98, shadowW: 0.86, cupY: 0.26, portraitScale: 0.82, portraitY: 0.03 },
  naishu:    { crownY: -0.77, shadowY: 0.95, shadowW: 0.78, cupY: 0.28, portraitScale: 0.78, portraitY: 0.08 },
  naidou:    { crownY: -0.75, shadowY: 0.86, shadowW: 1.02, cupY: 0.30, portraitScale: 0.82, portraitY: 0.02 },
  naifen:    { crownY: -1.07, shadowY: 1.15, shadowW: 0.68, cupY: 0.16, portraitScale: 0.80, portraitY: 0.01 },
  naiji:     { crownY: -1.10, shadowY: 1.00, shadowW: 0.80, cupY: 0.26, portraitScale: 0.80, portraitY: 0.08 },
  naimao:    { crownY: -0.71, shadowY: 0.84, shadowW: 0.96, cupY: 0.34, portraitScale: 0.80, portraitY: 0.06 },
  naishi:    { crownY: -0.98, shadowY: 0.93, shadowW: 0.96, cupY: 0.32, portraitScale: 0.82, portraitY: 0.05 },
  dounai:    { crownY: -0.97, shadowY: 1.00, shadowW: 0.66, cupY: 0.28, portraitScale: 0.86, portraitY: 0.02 },
  naitu:     { crownY: -0.62, shadowY: 0.96, shadowW: 0.74, cupY: 0.34, portraitScale: 0.78, portraitY: 0.12 },
  naiyu:     { crownY: -0.89, shadowY: 0.95, shadowW: 0.78, cupY: 0.16, portraitScale: 0.84, portraitY: 0.03 },
  naicha:    { crownY: -0.75, shadowY: 0.99, shadowW: 0.82, cupY: 0.32, portraitScale: 0.80, portraitY: 0.04 },
  naiping:   { crownY: -1.04, shadowY: 0.96, shadowW: 0.78, cupY: 0.28, portraitScale: 0.84, portraitY: 0.06 }
};

/**
 * 在指定 Canvas 2D 上下文上绘制《奶家族谱》任一 3D 软体团子角色
 * @param {CanvasRenderingContext2D} ctx Canvas 2D 绘图上下文
 * @param {object} options 角色渲染配置项
 */
export function drawMochiCharacter(ctx, options = {}) {
  if (!ctx) return;

  const {
    speciesId = 'naiwa',
    x = 0,
    y = 0,
    radius = 28,
    scaleX = 1,
    scaleY = 1,
    rotation = 0,
    glazeId = 'classic',
    mood = 'smirk',
    blink = 0,
    time = 0,
    showHook = true,
    holdingCup = false,
    highlight = 0,
    brilliance = 0.86,
    showShadow = true,
    festiveSeed = 0
  } = options;

  const r = Math.max(2, Number(radius) || 28);
  // 智能兼容 0~1 与 20~100 两种光泽度输入尺度
  const normBrilliance = Math.max(0, Math.min(1.25, brilliance > 2 ? brilliance / 100 : brilliance));
  const normBlink = Math.max(0, Math.min(1, Number(blink) || 0));
  const normHighlight = Math.max(0, Math.min(1, Number(highlight) || 0));
  const glaze = resolveSpeciesGlaze(speciesId, glazeId);
  const metrics = SPECIES_METRICS[speciesId] || SPECIES_METRICS.sigma;

  ctx.save();
  ctx.translate(x, y);

  // 1. 底部柔和接地/空间环境投影（随软体横向拉伸同步舒展）
  if (showShadow) {
    drawGroundShadow(
      ctx,
      r * metrics.shadowY * Math.max(0.55, Math.abs(scaleY)),
      r * metrics.shadowW,
      r,
      scaleX
    );
  }

  if (rotation) {
    ctx.rotate(rotation);
  }

  // 2. 交互悬停/选中/融合高光辉光环（highlight > 0）
  if (normHighlight > 0.01) {
    const haloR = r * 1.48;
    const haloGrad = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, haloR);
    haloGrad.addColorStop(0, `rgba(255, 232, 158, ${(0.44 * normHighlight).toFixed(3)})`);
    haloGrad.addColorStop(0.55, `rgba(226, 178, 62, ${(0.22 * normHighlight).toFixed(3)})`);
    haloGrad.addColorStop(1, 'rgba(226, 178, 62, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 应用软体流变 Q 弹挤压与拉伸矩阵（Squash & Stretch）
  ctx.scale(scaleX || 1, scaleY || 1);

  // 4. 顶部精致 3D 鎏金小挂环（位于角色头顶结构后方自然衔接）
  if (showHook) {
    drawOrnamentHook(ctx, r * metrics.crownY, r, normBrilliance);
  }

  // 5. 分发绘制官方正版《奶龙》与《奶家族谱》16 种软体造型
  switch (speciesId) {
    case 'nailoong':
      sculptOfficialNailoong(ctx, r, glaze, normBrilliance, mood, normBlink, time, glazeId, festiveSeed);
      break;
    case 'naiwa':
    case 'naiwa_heart':
      sculptStandingPearMochi(ctx, r, glaze, normBrilliance, mood, normBlink, false);
      break;
    case 'sigma':
      sculptSigmaMochi(ctx, r, glaze, normBrilliance, mood, normBlink);
      break;
    case 'naidan':
      sculptEggMochi(ctx, r, glaze, normBrilliance, mood, normBlink);
      break;
    case 'xiaonaiwa':
      sculptSpriteMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'naigou':
      sculptPuppyMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'naishu':
      sculptMouseMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'naidou':
      sculptBeanMochi(ctx, r, glaze, normBrilliance, mood, normBlink);
      break;
    case 'naifen':
      sculptStandingPearMochi(ctx, r, glaze, normBrilliance, mood, normBlink, true);
      break;
    case 'naiji':
      sculptChickMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'naimao':
      sculptCatLoafMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'naishi':
      sculptSwirlMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'dounai':
      sculptBobCutMochi(ctx, r, glaze, normBrilliance, mood, normBlink);
      break;
    case 'naitu':
      sculptBunnyMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'naiyu':
      sculptMermaidFishMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'naicha':
      sculptMilkTeaMugMochi(ctx, r, glaze, normBrilliance, mood, normBlink, time);
      break;
    case 'naiping':
      sculptMilkBottleMochi(ctx, r, glaze, normBrilliance, mood, normBlink);
      break;
    default:
      sculptSigmaMochi(ctx, r, glaze, normBrilliance, mood, normBlink);
      break;
  }

  // 6. 围炉夜话手捧发光热饮小瓷杯
  if (holdingCup) {
    drawHoldingWarmCup(ctx, 0, r * metrics.cupY, r, glaze, normBrilliance, time);
  }

  ctx.restore();
}

/**
 * 在独立肖像画布（如 16 全员图鉴卡、左上角微徽章、挤出机预览窗）上渲染带呼吸眨眼的实时角色肖像
 * 自适应 26x26 迷你徽章至 160x160 高清图鉴画布，光学配平防裁切
 * @param {HTMLCanvasElement} canvas 目标画布元素
 * @param {string} speciesId 角色品种 ID
 * @param {string} glazeId 软糖釉色 ID
 * @param {string} mood 角色神态
 * @param {number} time 动画时间秒数（驱动软体微呼吸与自然周期眨眼）
 */
export function renderPortraitCanvas(
  canvas,
  speciesId = 'naiwa',
  glazeId = 'classic',
  mood = 'smirk',
  time = 0
) {
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 自适应高分屏 DPR 尺寸（仅依赖只读 clientWidth/Height 或现有属性，绝不修改 style 防止循环扩容）
  const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
  const cssW = canvas.clientWidth || canvas.width || 64;
  const cssH = canvas.clientHeight || canvas.height || 64;

  if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
    const targetW = Math.max(16, Math.round(cssW * dpr));
    const targetH = Math.max(16, Math.round(cssH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  const w = canvas.width || 64;
  const h = canvas.height || 64;
  ctx.clearRect(0, 0, w, h);

  const validId = SPECIES_METRICS[speciesId] ? speciesId : 'naiwa';
  const metrics = SPECIES_METRICS[validId];
  const minDim = Math.min(w, h);
  const isMiniBadge = minDim <= 42 * dpr;
  const t = Number(time) || 0;
  const breath = t > 0 ? Math.sin(t * 2.4) * 0.026 : 0;

  // 优先绘制由 `.glb` 真 3D 模型实时烘焙的 3/4 展厅级高清立体肖像
  const thumb3D = Mochi3DThumbnails.get(validId);
  if (thumb3D) {
    const drawSize = minDim * (isMiniBadge ? 0.96 : 0.92);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.51);
    if (!isMiniBadge) {
      drawGroundShadow(ctx, drawSize * 0.42, drawSize * 0.28, drawSize * 0.35, 1 + breath);
    }
    if (t > 0) {
      ctx.rotate(Math.sin(t * 1.35) * 0.022);
    }
    ctx.scale(1 + breath, 1 - breath);
    ctx.drawImage(thumb3D, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    ctx.restore();
    return;
  }

  let autoBlink = 0;
  if (t > 0) {
    // 根据 speciesId 生成固定相位差，让 16 全员图鉴里的团子错落有致地自然眨眼
    let hash = 0;
    for (let i = 0; i < validId.length; i++) {
      hash = (hash * 31 + validId.charCodeAt(i)) & 1023;
    }
    const cycle = (t + (hash % 17) * 0.23) % 3.8;
    if (cycle > 3.58) {
      const phase = (cycle - 3.58) / 0.22; // 0 -> 1
      autoBlink = Math.sin(phase * Math.PI);
    }
  }

  const baseRadius = minDim * (isMiniBadge ? 0.43 : 0.39) * metrics.portraitScale;
  const cx = w * 0.5;
  const cy = h * (0.52 + metrics.portraitY * 0.7);

  drawMochiCharacter(ctx, {
    speciesId: validId,
    x: cx,
    y: cy,
    radius: baseRadius,
    scaleX: 1 + breath,
    scaleY: 1 - breath,
    rotation: t > 0 ? Math.sin(t * 1.4) * 0.025 : 0,
    glazeId,
    mood,
    blink: autoBlink,
    time: t,
    showHook: false,
    holdingCup: false,
    highlight: 0,
    brilliance: 0.9,
    showShadow: !isMiniBadge
  });
}
