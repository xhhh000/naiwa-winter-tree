/**
 * ============================================================================
 * 奶家冬日树 · 真 3D (.glb PBR) 实例化 WebGL 渲染与立体肖像引擎
 * ============================================================================
 * 核心职责：
 * 1. 优先秒速加载默认主角 `naiwa.glb`（正版挺肚揣腹奶娃），并后台并行预取全族 17 款 32k 面 PBR `.glb` 模型。
 * 2. 基于 `THREE.InstancedMesh` 实现 60fps 零卡顿硬件实例化渲染，支持真正的 360° 全角度立体旋转（正脸、灵魂 3/4 侧身、圆肚腩剪影、小短腿后背）。
 * 3. 与 `SpatialEngine` 共享严格零误差的相机基向量与光轴偏移矩阵，并支持按深度前后分层合成至 `#stageCanvas`（保留树干丝带前后遮挡与拍立得一键留影）。
 * 4. 支持三维体积守恒果冻挤压回弹（Squash & Stretch）以及吹气强风脱离树枝后的真 3D 空中立体翻滚飘飞。
 * 5. 自动为每款加载就绪的 `.glb` 烘焙 160×160 高清 3/4 展厅级 3D 肖像缩略图，供左上角头像、换角色卡片与拍立得徽章实时调用。
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { AppState, Bus, MOCHI_SPECIES, Mochi3DThumbnails, getCurrentGlaze } from './state.js';

export { Mochi3DThumbnails };

const MAX_INSTANCES_PER_SPECIES = 300;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * 按空间坐标平滑重合顶点的法线（保留 UV 贴图接缝，消除简化网格的多边形折面感）
 */
function smoothNormalsByPosition(geom) {
  geom.computeVertexNormals();
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  if (!pos || !norm) return;
  const map = new Map();
  const count = pos.count;
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)}_${Math.round(pos.getY(i) * 2000)}_${Math.round(pos.getZ(i) * 2000)}`;
    let acc = map.get(key);
    if (!acc) {
      acc = [0, 0, 0, []];
      map.set(key, acc);
    }
    acc[0] += norm.getX(i);
    acc[1] += norm.getY(i);
    acc[2] += norm.getZ(i);
    acc[3].push(i);
  }
  for (const acc of map.values()) {
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    const nx = acc[0] / len;
    const ny = acc[1] / len;
    const nz = acc[2] / len;
    for (const idx of acc[3]) {
      norm.setXYZ(idx, nx, ny, nz);
    }
  }
  norm.needsUpdate = true;
}

export class Mochi3DRenderer {
  constructor() {
    this.supported = false;
    this.width = 1280;
    this.height = 800;
    this.dpr = 1;

    // 离屏透明 WebGL 主画布（每帧合成到 #stageCanvas）
    this.domElement = document.createElement('canvas');

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.domElement,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        premultipliedAlpha: true
      });
      this.supported = true;
    } catch (err) {
      console.warn('[Mochi3DRenderer] WebGL 初始化失败，回退至 2D 矢量模式:', err);
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.LinearToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.setClearColor(0x000000, 0);

    // 主 3D 场景与零误差手动矩阵透视相机
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 20, 4600);
    this.camera.matrixAutoUpdate = false;

    // 暖冬盲盒展厅级三点柔光系统（哑光暖硅胶黏土质感，暗部通透不发灰不死黑）
    this.hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xd4b075, 2.22);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4de, 1.82);
    this.keyLight.position.set(-280, 520, 620);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xf2f7ff, 0.78);
    this.fillLight.position.set(420, -140, 480);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xffe19c, 1.08);
    this.rimLight.position.set(120, 460, -580);
    this.scene.add(this.rimLight);

    this.loader = new GLTFLoader();
    // speciesId -> { geometry, material, instancedMesh, normScale, halfHeight }
    this.models = new Map();
    this.loadingSet = new Set();
    // 失败退避重试状态：speciesId -> { count, retryAfter }
    this.failedState = new Map();
    this._onDemandQueue = [];
    this._activeOnDemandCount = 0;

    // 复用的矩阵与四元数临时对象（零 GC 分配）
    this._dummyMatrix = new THREE.Matrix4();
    this._dummyPos = new THREE.Vector3();
    this._dummyQuat = new THREE.Quaternion();
    this._dummyEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._dummyScale = new THREE.Vector3();
    this._dummyColor = new THREE.Color();
    this._glazeTint = new THREE.Color();
    this._white = new THREE.Color(0xffffff);
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._camBack = new THREE.Vector3();
    this._camPos = new THREE.Vector3();

    // 监听角色切换事件：用户点选新角色时立即 VIP 插队置顶秒载，告别排队等待
    Bus.on('state:change', ({ key, value }) => {
      if (key === 'activeSpeciesFilter') {
        this.prioritizeSpecies(value);
      }
    });

    // 启动模型加载流水线：优先秒载默认主角 naiwa，随后快速预热全族轻量模型
    this._preloadAllModels();
  }

  /**
   * 同步画布像素尺寸与 DPR
   */
  resize(width, height, dpr = 1) {
    if (!this.supported) return;
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
    this.dpr = clamp(dpr, 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
  }

  /**
   * 查询指定角色 3D 模型是否已就绪；若尚未加载则自动加入受控并发按需队列
   */
  hasModel(speciesId) {
    if (this.models.has(speciesId)) return true;
    this.requestSpeciesModel(speciesId);
    return false;
  }

  /**
   * 查询是否至少已有任意一款 3D 模型加载就绪（用于在切换新角色下载途中借用 3D 模型平滑过渡，永不露出 2D 扁平替身）
   */
  hasAnyModel() {
    return this.models.size > 0;
  }

  /**
   * 解析当前可立即用于 3D 渲染的模型标识：目标模型已就绪则直接返回，下载途中优先借用已就绪的 `naiwa` 3D 模型过渡
   */
  resolveRenderableSpeciesId(speciesId) {
    if (this.models.has(speciesId)) return speciesId;
    this.requestSpeciesModel(speciesId);
    if (this.models.has('naiwa')) return 'naiwa';
    const firstReady = this.models.keys().next();
    return firstReady.done ? null : firstReady.value;
  }

  /**
   * 用户切换角色时立即将该角色 VIP 插队至下载队列最顶端（若切全族混排则并发提速拉取）
   */
  prioritizeSpecies(speciesId) {
    if (!this.supported || !speciesId) return;
    if (speciesId === 'all') {
      for (const sp of MOCHI_SPECIES) {
        if (!this.models.has(sp.id) && !this.loadingSet.has(sp.id)) {
          this.requestSpeciesModel(sp.id);
        }
      }
      return;
    }
    if (this.models.has(speciesId) || this.loadingSet.has(speciesId)) {
      return;
    }
    this.failedState.delete(speciesId);
    this._onDemandQueue = [speciesId, ...this._onDemandQueue.filter((id) => id !== speciesId)];
    this._drainOnDemandQueue(true);
  }

  /**
   * 按需受控并发加载角色 3D 模型（最多 5 路并发 + 失败冷却退避重试）
   */
  requestSpeciesModel(speciesId) {
    if (!this.supported || !speciesId || this.models.has(speciesId) || this.loadingSet.has(speciesId)) {
      return;
    }
    const failInfo = this.failedState.get(speciesId);
    if (failInfo) {
      if (failInfo.count >= 3 || performance.now() < failInfo.retryAfter) {
        return;
      }
    }
    if (!this._onDemandQueue.includes(speciesId)) {
      this._onDemandQueue.push(speciesId);
      this._drainOnDemandQueue(false);
    }
  }

  /**
   * 推进按需 3D 模型并发加载队列（常规 4 路并发，VIP 手动切角色允许最高 6 路即时冲刺）
   */
  _drainOnDemandQueue(vipBurst = false) {
    const maxConcurrency = vipBurst ? 6 : 4;
    while (this._activeOnDemandCount < maxConcurrency && this._onDemandQueue.length > 0) {
      const nextId = this._onDemandQueue.shift();
      if (!nextId || this.models.has(nextId) || this.loadingSet.has(nextId)) {
        continue;
      }
      const spec = MOCHI_SPECIES.find((s) => s.id === nextId);
      if (!spec) continue;
      if (!this._thumbBaker) {
        this._thumbBaker = this._createThumbnailBaker();
      }
      this._activeOnDemandCount += 1;
      this._loadSpeciesModel(spec, this._thumbBaker).finally(() => {
        this._activeOnDemandCount = Math.max(0, this._activeOnDemandCount - 1);
        this._drainOnDemandQueue(false);
      });
    }
  }

  /**
   * 首屏仅秒载当前主角（默认 `naiwa.glb` 1.1MB），其余家族成员延迟空闲串行加载，且自动为摄像头 MediaPipe 模型让路
   */
  async _preloadAllModels() {
    if (!this.supported) return;

    this._thumbBaker = this._createThumbnailBaker();

    const primaryId = AppState.activeSpeciesFilter !== 'all' ? AppState.activeSpeciesFilter : 'naiwa';
    const primarySpec = MOCHI_SPECIES.find((s) => s.id === primaryId) || MOCHI_SPECIES[0];

    if (primarySpec) {
      await this._loadSpeciesModel(primarySpec, this._thumbBaker);
    }

    // 首屏主角就绪后留出 4.5 秒纯净空闲窗口（确保用户一进来就点“换角色”时独占 100% 带宽秒切），随后单路温柔预热其余轻量模型
    Bus.emit('models3d:primaryReady', { speciesId: primarySpec?.id || 'naiwa' });

    await new Promise((r) => setTimeout(r, 4500));

    const rest = MOCHI_SPECIES.filter((s) => s.id !== primarySpec?.id);
    for (const sp of rest) {
      while (
        this._activeOnDemandCount > 0 ||
        AppState.handEngineMode === 'loading' ||
        (AppState.handTracking && AppState.handEngineMode !== 'mediapipe')
      ) {
        await new Promise((r) => setTimeout(r, 800));
      }
      if (!this.models.has(sp.id) && !this.loadingSet.has(sp.id)) {
        await this._loadSpeciesModel(sp, this._thumbBaker);
      }
    }

    if (this._thumbBaker && this.models.size >= MOCHI_SPECIES.length) {
      this._thumbBaker.dispose();
      this._thumbBaker = null;
    }
    Bus.emit('models3d:allReady', { count: this.models.size });
  }

  /**
   * 加载单个角色的 `.glb` 网格，归一化原点至几何中心并注册 `InstancedMesh`
   */
  async _loadSpeciesModel(species, thumbBaker) {
    if (!species?.glb || this.models.has(species.id) || this.loadingSet.has(species.id)) {
      return;
    }
    this.loadingSet.add(species.id);

    try {
      const modelUrl = species.glb.includes('?') ? species.glb : `${species.glb}?v=20261209c`;
      const gltf = await this.loader.loadAsync(modelUrl);
      let foundMesh = null;
      gltf.scene.traverse((obj) => {
        if (!foundMesh && obj.isMesh && obj.geometry) {
          foundMesh = obj;
        }
      });

      if (!foundMesh) {
        throw new Error(`GLB 中未找到有效 Mesh: ${species.glb}`);
      }

      const geometry = foundMesh.geometry.clone();
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      const cx = (box.min.x + box.max.x) * 0.5;
      const cy = (box.min.y + box.max.y) * 0.5;
      const cz = (box.min.z + box.max.z) * 0.5;
      const rawHeight = Math.max(0.25, box.max.y - box.min.y);
      const rawWidth = Math.max(0.25, box.max.x - box.min.x);
      const rawDepth = Math.max(0.25, box.max.z - box.min.z);

      // 将几何中心移至 (0, 0, 0)，使树上定位、Q 弹形变与空中翻滚均围绕肚子质心自然运动
      geometry.translate(-cx, -cy, -cz);
      smoothNormalsByPosition(geometry);

      // 调校温润丝滑软硅胶黏土 PBR 材质（显式关闭 GLTFLoader 在无 NORMAL 属性时默认开启的 flatShading）
      const srcMat = Array.isArray(foundMesh.material) ? foundMesh.material[0] : foundMesh.material;
      const material = srcMat ? srcMat.clone() : new THREE.MeshStandardMaterial({ color: 0xf7cb4d });
      if (material.map) {
        material.map.colorSpace = THREE.SRGBColorSpace;
        material.map.needsUpdate = true;
      }
      material.flatShading = false;
      material.metalness = 0.0;
      material.metalnessMap = null;
      material.roughness = 0.70;
      material.envMapIntensity = 1.0;
      material.needsUpdate = true;

      // 计算统一视觉体量归一化比例（兼顾瘦高型如奶娃与扁宽型如奶猫/小奶娃，使视觉大小和谐匀称）
      const maxSpan = Math.max(rawHeight, Math.max(rawWidth, rawDepth) * 1.08);
      const normScale = 1.0 / maxSpan;

      const instancedMesh = new THREE.InstancedMesh(geometry, material, MAX_INSTANCES_PER_SPECIES);
      instancedMesh.count = 0;
      instancedMesh.frustumCulled = false;
      instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(instancedMesh);

      const entry = {
        speciesId: species.id,
        geometry,
        material,
        instancedMesh,
        normScale,
        rawHeight,
        halfHeightNorm: (rawHeight * normScale) * 0.5
      };
      this.models.set(species.id, entry);
      this.failedState.delete(species.id);

      // 烘焙 160×160 高清 3/4 展厅级真 3D 肖像缩略图
      if (thumbBaker) {
        const thumbCanvas = thumbBaker.bake(species.id, geometry, material, normScale);
        if (thumbCanvas) {
          Mochi3DThumbnails.set(species.id, thumbCanvas);
        }
      }

      Bus.emit('models3d:thumbReady', { speciesId: species.id });
    } catch (err) {
      const prev = this.failedState.get(species.id) || { count: 0, retryAfter: 0 };
      this.failedState.set(species.id, {
        count: prev.count + 1,
        retryAfter: performance.now() + 3500 * (prev.count + 1)
      });
      console.warn(`[Mochi3DRenderer] 加载模型失败 (${species.id}, 重试 ${prev.count + 1}/3):`, err);
    } finally {
      this.loadingSet.delete(species.id);
    }
  }

  /**
   * 创建临时 160×160 展厅肖像烘焙器，拍摄透明底高清 3D 角色肖像后立即释放
   */
  _createThumbnailBaker() {
    try {
      const size = 160;
      const cv = document.createElement('canvas');
      cv.width = size;
      cv.height = size;
      const r = new THREE.WebGLRenderer({
        canvas: cv,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true
      });
      r.setPixelRatio(1);
      r.setSize(size, size, false);
      r.outputColorSpace = THREE.SRGBColorSpace;
      r.toneMapping = THREE.LinearToneMapping;
      r.toneMappingExposure = 0.94;
      r.setClearColor(0x000000, 0);

      const sc = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
      cam.position.set(0, 0.16, 2.55);
      cam.lookAt(0, -0.02, 0);

      sc.add(new THREE.HemisphereLight(0xfffaf0, 0xd4b075, 2.28));
      const k = new THREE.DirectionalLight(0xfff4de, 1.85);
      k.position.set(-2.4, 3.8, 4.2);
      sc.add(k);
      const f = new THREE.DirectionalLight(0xffffff, 0.85);
      f.position.set(3.2, 1.2, 2.5);
      sc.add(f);

      return {
        bake(speciesId, geometry, material, normScale) {
          const mesh = new THREE.Mesh(geometry, material);
          mesh.scale.setScalar(normScale * 1.04);
          // 经典奶娃与奶粉采用最具灵魂的 ~22° 微侧挺肚角度，其余角色微侧 14° 展现立体五官与耳朵
          const yaw = (speciesId === 'naiwa' || speciesId === 'naifen') ? 0.38 : 0.22;
          mesh.rotation.set(0.03, yaw, 0);
          sc.add(mesh);

          r.clear();
          r.render(sc, cam);
          sc.remove(mesh);

          const out = document.createElement('canvas');
          out.width = size;
          out.height = size;
          const octx = out.getContext('2d');
          octx.drawImage(cv, 0, 0);
          return out;
        },
        dispose() {
          try {
            r.dispose();
            r.forceContextLoss();
          } catch (_) {
            // 忽略释放异常
          }
        }
      };
    } catch (_) {
      return null;
    }
  }

  /**
   * 同步 `SpatialEngine` 相机矩阵与三点跟随柔光方向（像素级零偏差对齐）
   */
  syncCamera(engineCam, width, height, cx, cy) {
    if (!this.supported) return;

    if (width !== this.width || height !== this.height) {
      this.resize(width, height, window.devicePixelRatio || 1);
    }

    const fovRad = 2 * Math.atan((height * 0.5) / Math.max(120, engineCam.focal));
    this.camera.fov = THREE.MathUtils.radToDeg(fovRad);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.near = 22;
    this.camera.far = 4800;

    // 同步光心微偏移 (cx, cy)，确保与 2D 投影 sx = cx + ..., sy = cy - ... 0.00px 绝对重合
    const offsetX = width * 0.5 - cx;
    const offsetY = height * 0.5 - cy;
    this.camera.setViewOffset(width, height, offsetX, offsetY, width, height);
    this.camera.updateProjectionMatrix();

    // 直接使用 SpatialEngine 预计算的正交相机基向量写入相机世界矩阵
    this._camRight.set(engineCam.right.x, engineCam.right.y, engineCam.right.z);
    this._camUp.set(engineCam.up.x, engineCam.up.y, engineCam.up.z);
    this._camBack.set(-engineCam.fwd.x, -engineCam.fwd.y, -engineCam.fwd.z);
    this._camPos.set(engineCam.pos.x, engineCam.pos.y, engineCam.pos.z);

    this.camera.matrixWorld.makeBasis(this._camRight, this._camUp, this._camBack);
    this.camera.matrixWorld.setPosition(this._camPos);
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();

    // 让主光与轮廓补光随相机方位保持最佳影棚夹角，旋转 360° 任何角度都温润通透
    this.keyLight.position
      .set(0, 0, 0)
      .addScaledVector(this._camBack, 520)
      .addScaledVector(this._camRight, -340)
      .addScaledVector(this._camUp, 460);

    this.fillLight.position
      .set(0, 0, 0)
      .addScaledVector(this._camBack, 420)
      .addScaledVector(this._camRight, 420)
      .addScaledVector(this._camUp, -160);

    this.rimLight.position
      .set(0, 0, 0)
      .addScaledVector(this._camBack, -520)
      .addScaledVector(this._camUp, 420);
  }

  /**
   * 批量渲染一组奶家实体（例如后景层或前景层）到离屏透明 WebGL 画布并返回该画布
   * @param {Array} items 形如 `[{ entity, proj }, ...]` 的待渲染子集
   * @param {object} opts `{ time, windForce, mode, collapsed, brilliance }`
   * @returns {HTMLCanvasElement|null}
   */
  renderEntitiesBatch(items, opts = {}) {
    if (!this.supported || !items || items.length === 0) return null;

    const {
      time = 0,
      windForce = 0,
      mode = 'tree',
      collapsed = false,
      brilliance = 0.86
    } = opts;

    // 曝光随界面辉度滑块温和响应
    this.renderer.toneMappingExposure = 0.84 + brilliance * 0.15;

    // 计算当前釉色柔和滤镜（默认 classic 保持 100% 纯正原版贴图色彩）
    const glazeId = AppState.glaze || 'classic';
    const curGlaze = getCurrentGlaze();
    const useTint = glazeId !== 'classic';
    if (useTint) {
      this._glazeTint.set(curGlaze.hi || '#ffffff').lerp(this._white, 0.45);
    } else {
      this._glazeTint.set(0xffffff);
    }

    // 先把所有 InstancedMesh 计数清零
    for (const entry of this.models.values()) {
      entry.instancedMesh.count = 0;
    }

    let renderedAny = false;

    for (let i = 0; i < items.length; i++) {
      const m = items[i].entity;
      const renderSpId = this.resolveRenderableSpeciesId(m.speciesId);
      const entry = renderSpId ? this.models.get(renderSpId) : null;
      if (!entry) continue;

      const idx = entry.instancedMesh.count;
      if (idx >= MAX_INSTANCES_PER_SPECIES) continue;

      // 1. 计算世界尺度与三维体积守恒果冻挤压形变 (scaleX * scaleY * scaleZ = 1)
      const rareMul = m.isRareFusion ? 1.32 : 1.0;
      const targetWorldSize = m.baseRadius * 2.52 * rareMul;
      const baseScale = targetWorldSize * entry.normScale;

      const sq = clamp(m.squash || 0, -0.44, 0.48);
      const stretchY = 1 + sq;
      const stretchXZ = 1 / Math.sqrt(Math.max(0.45, stretchY));

      this._dummyScale.set(
        baseScale * stretchXZ,
        baseScale * stretchY,
        baseScale * stretchXZ
      );

      // 2. 解算真正的 360° 三维空间姿态角 (Euler YXZ)
      let yaw = 0;
      let pitch = 0;
      let roll = 0;

      if (m.gustAirborne) {
        // 强风吹脱树枝漫天飘飞：在三维空中随湍流立体翻滚旋转！
        const spinDir = m.index % 2 === 0 ? 1 : -1;
        const speedMul = 2.1 + (m.index % 4) * 0.48;
        yaw = Math.atan2(m.x, m.z) + time * speedMul * spinDir + m.phase;
        pitch = Math.sin(time * 3.9 + m.phase) * 0.62;
        roll = -(m.gustRoll || 0.65) * 1.12;
      } else if (collapsed) {
        // 重力散落：东倒西歪躺在圆盘底座上
        yaw = m.collapseAngle + m.phase;
        pitch = m.collapseRoll * 1.18;
        roll = m.collapseRoll * 0.85;
      } else if (m.holdingCup) {
        // 围炉夜话：12 只代表转身面向中央篝火圆心
        yaw = Math.atan2(-m.x, -m.z) + Math.sin(time * 1.6 + m.phase) * 0.08;
        pitch = -0.04;
        roll = m.swayAngle * 0.65;
      } else if (mode === 'heart') {
        // 心阵：主体面向正前方 (+Z) 并带灵动个体侧倾角
        yaw = Math.atan2(m.x * 0.32, 135) + Math.sin(m.phase * 2.1) * 0.32;
        pitch = Math.sin(time * 1.7 + m.phase) * 0.05;
        roll = -(m.swayAngle + windForce * 0.36);
      } else {
        // 圣树 / 镜湖 / 星图 / 星轨：每只奶娃沿树冠径向朝外站立 + 个体 3/4 微侧好奇角！
        // 麦吹起风时在树枝上顺风偏头与弹性倾斜摇晃，稳稳扒住树枝不飞走
        const radialLen = Math.hypot(m.x, m.z);
        const outwardYaw = radialLen > 6 ? Math.atan2(m.x, m.z) : m.phase;
        const individualPose = Math.sin(m.phase * 2.3) * 0.42;
        const idleBreathYaw = Math.sin(time * 1.45 + m.phase) * 0.09;
        const windHeadTurn = windForce * (0.24 + Math.sin(time * 8.5 + m.phase) * 0.10);
        yaw = outwardYaw + individualPose + idleBreathYaw + windHeadTurn;
        pitch = Math.sin(time * 1.8 + m.phase * 0.7) * 0.045 + windForce * 0.08;
        roll = -(m.swayAngle + windForce * 0.18);
      }

      this._dummyEuler.set(pitch, yaw, roll, 'YXZ');
      this._dummyQuat.setFromEuler(this._dummyEuler);

      // 3. 世界位置（Q 弹挤压时轻微补偿底部锚点，落地回弹更自然）
      const squashFootShift = (stretchY - 1) * targetWorldSize * 0.22;
      this._dummyPos.set(m.x, m.y + squashFootShift, m.z);

      this._dummyMatrix.compose(this._dummyPos, this._dummyQuat, this._dummyScale);
      entry.instancedMesh.setMatrixAt(idx, this._dummyMatrix);

      // 4. 实例色调与点击/悬停受激柔亮反馈
      this._dummyColor.copy(this._glazeTint);
      const hl = m._renderHighlight ?? m.highlight ?? 0;
      if (hl > 0.02) {
        const boost = 1 + hl * 0.24;
        this._dummyColor.r = Math.min(1.25, this._dummyColor.r * boost);
        this._dummyColor.g = Math.min(1.25, this._dummyColor.g * boost);
        this._dummyColor.b = Math.min(1.25, this._dummyColor.b * boost);
      }
      entry.instancedMesh.setColorAt(idx, this._dummyColor);

      entry.instancedMesh.count = idx + 1;
      renderedAny = true;
    }

    if (!renderedAny) return null;

    for (const entry of this.models.values()) {
      if (entry.instancedMesh.count > 0) {
        entry.instancedMesh.instanceMatrix.needsUpdate = true;
        if (entry.instancedMesh.instanceColor) {
          entry.instancedMesh.instanceColor.needsUpdate = true;
        }
      }
    }

    this.renderer.clear(true, true, false);
    this.renderer.render(this.scene, this.camera);
    return this.domElement;
  }
}
