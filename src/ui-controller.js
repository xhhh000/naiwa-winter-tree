/**
 * 奶家冬日空间软体树（MochiFamily 3D Soft-Body Tree）
 * 极简剧场界面、外观设置抽屉、16 角色切换图鉴与冬日拍立得海报控制器
 */

import {
  AppState,
  Bus,
  setState,
  MOCHI_SPECIES,
  SPECIES_MAP,
  PALETTES,
  GLAZES,
  SPATIAL_MODES,
  ARRANGEMENTS,
  MOODS,
  FRAMINGS,
  WEATHERS,
  NOTE_INSPIRATIONS,
  getCurrentPalette,
  getCurrentGlaze,
  Mochi3DThumbnails
} from './state.js';
import { drawMochiCharacter, renderPortraitCanvas } from './mochi-family.js';

// 隔空手势识别码对应的双语 HUD 状态说明
const GESTURE_LABELS = {
  NONE: { code: 'READY', text: '待命 · 开启摄像头做手势，或点击下方十键直接体验' },
  IDLE: { code: 'READY', text: '待命 · 开启摄像头做手势，或点击下方十键直接体验' },
  PALM_MOVE: { code: 'PALM', text: '五指挥手 · 360° 拨转圣树与星尘风场' },
  PALM_WAVE: { code: 'PALM', text: '全息挥手 · 360° 拨转圣树与星尘风场' },
  PINCH_DRAG: { code: 'PINCH', text: '捏合拖拽 · 隔空揉捏软团与微距推拉' },
  PINCH_SQUISH: { code: 'PINCH', text: '全息捏合 · 隔空揉捏软体奶娃' },
  FIST_CHARGE: { code: 'CHARGE', text: '握拳蓄力 · 星核向心聚能颤动中' },
  FIST_BURST: { code: 'BURST', text: '五指怒放 · 超新星谐波轰然绽放' },
  VICTORY_MORPH: { code: 'MORPH', text: '剪刀比耶 · 切换五维空间几何形态' },
  THUMB_SPAWN: { code: 'LIKE+', text: '竖大拇指 · 大军破空飞入与神评弹幕刷屏' },
  OK_SNAPSHOT: { code: 'HEART', text: 'OK 手势 · 召唤立体心阵与拍立得快门' },
  ROCK_DISCO: { code: 'DISCO', text: '摇滚手势 · 极光幻彩全树奶娃蹦迪狂欢' },
  SHAKA_GATHER: { code: '666', text: '比 666 手势 · 篝火围炉干杯与喝彩弹幕' },
  POINT_FUSE: { code: 'WAND', text: '单指仙女棒 · 双员贴贴合体进化与换天气' },
  TRIPLE_DROP: { code: 'DROP', text: '三指手势 · 重力散落打滚 / 万星飞回归位' },
  DUAL_CARNIVAL: { code: 'GRAND', text: '双手同框比心 · 十七全族水晶穹顶盛典' }
};

export class UIController {
  /**
   * @param {Object} deps 模块依赖注入
   * @param {import('./spatial-engine.js').SpatialEngine} deps.engine 空间 3D 渲染引擎
   * @param {import('./gesture-engine.js').GestureEngine} deps.gesture 双引擎手势与吹气体感系统
   * @param {import('./audio-synth.js').AudioSynth} deps.audio 空间合成音效引擎
   */
  constructor({ engine, gesture, audio } = {}) {
    this.engine = engine;
    this.gesture = gesture;
    this.audio = audio;

    // 内部交互与动画状态
    this._toastTimer = null;
    this._zenTimer = null;
    this._zenDelayMs = 14000;
    this._audioUnlocked = false;
    this._artworkWriteCursor = 0;

    // 挤出机物理拉杆状态
    this._leverDragging = false;
    this._leverStartY = 0;
    this._leverOffset = 0;
    this._leverVelocity = 0;
    this._leverMaxTravel = 104;
    this._leverLastStep = 0;
    this._leverHoldAccum = 0;

    // 围炉右滑轨道状态
    this._hearthDragging = false;
    this._hearthStartX = 0;
    this._hearthOffset = 0;
    this._hearthVelocity = 0;
    this._hearthMovedDist = 0;

    // 弹窗、信笺与拍立得状态
    this._activeModalId = null;
    this._draftNoteTheme = 'custard';
    this._inspireCursor = 0;
    this._noteViewIndex = 0;
    this._latestPosterDataUrl = '';
    this._codexCanvases = new Map();
    this._hoveredCodexSpecies = null;

    // 动画帧时间戳
    this._lastRafTime = performance.now();

    this._cacheElements();
    this._buildDynamicViews();
    this._bindGlobalUnlockAndZen();
    this._bindTooltipSystem();
    this._bindIslandControls();
    this._bindHandHudControls();
    this._bindTopRightTools();
    this._bindPaletteDock();
    this._bindDispenserControls();
    this._bindBottomDocks();
    this._bindAtelierDrawer();
    this._bindFamilyCodexModal();
    this._bindNoteModals();
    this._bindCaptureModal();
    this._bindModalDismiss();
    this._bindBusEvents();

    // 确保默认角色有效（若存在旧版无效角色 ID 则自动归位到经典正版「奶娃」）
    if (AppState.activeSpeciesFilter !== 'all' && !SPECIES_MAP[AppState.activeSpeciesFilter]) {
      AppState.activeSpeciesFilter = 'naiwa';
    }
    if (!SPECIES_MAP[AppState.dispenseSpecies]) {
      AppState.dispenseSpecies = 'naiwa';
    }

    // 初次全量同步 DOM 状态
    this._syncAllStateToDOM();

    // 启动轻量 UI 动画循环（肖像微画布、流变示波器、拉杆弹簧与麦克风电平）
    this._rafLoop = this._rafLoop.bind(this);
    this._rafId = requestAnimationFrame(this._rafLoop);

    // 初始欢迎状态铭牌
    setTimeout(() => {
      Bus.emit('toast:show', {
        zh: '满树奶娃已就位 · 拖拽旋转，或点右上角「麦吹」「手势」互动',
        en: 'MOCHI FAMILY · WINTER 3D TREE READY',
        accent: false
      });
    }, 360);
  }

  /**
   * 缓存全部核心界面 DOM 引用
   */
  _cacheElements() {
    const byId = (id) => document.getElementById(id);

    this.els = {
      toast: byId('spatialToast'),
      toastZh: byId('toastZh'),
      toastEn: byId('toastEn'),
      tooltip: byId('hudTooltip'),
      tipZh: byId('hudTipZh'),
      tipEn: byId('hudTipEn'),

      // 左上舞台控制岛
      island: byId('installationIsland'),
      islandToggleBtn: byId('islandToggleBtn'),
      islandPortraitTrigger: byId('islandPortraitTrigger'),
      islandPortraitCanvas: byId('islandPortraitCanvas'),
      islandActiveRoleName: byId('islandActiveRoleName'),
      mochiCountBadge: byId('mochiCountBadge'),
      btnHarmonicWave: byId('btnHarmonicWave'),
      btnIslandGather: byId('btnIslandGather'),
      btnStageCollapse: byId('btnStageCollapse'),
      btnFamilyCodex: byId('btnFamilyCodex'),
      roleDropdownWrap: byId('roleDropdownWrap'),
      roleSelectBtn: byId('roleSelectBtn'),
      roleSelectLabel: byId('roleSelectLabel'),
      roleSelectMenu: byId('roleSelectMenu'),
      btnQuickSummon: byId('btnQuickSummon'),
      btnQuickGestureDeck: byId('btnQuickGestureDeck'),
      quickGestureDot: byId('quickGestureDot'),
      quickGestureTag: byId('quickGestureTag'),

      // 左上偏下隔空手势 HUD 指挥舱
      handHud: byId('handHud'),
      handLiveDot: byId('handLiveDot'),
      handEngineBadge: byId('handEngineBadge'),
      btnHandPrivacy: byId('btnHandPrivacy'),
      btnHandMiniToggle: byId('btnHandMiniToggle'),
      handMiniBtnLabel: byId('handMiniBtnLabel'),
      btnHandCamSwitch: byId('btnHandCamSwitch'),
      handCamBtnLabel: byId('handCamBtnLabel'),
      btnCloseHandHud: byId('btnCloseHandHud'),
      handHudCanvas: byId('handHudCanvas'),
      handGestureCode: byId('handGestureCode'),
      handGestureText: byId('handGestureText'),

      // 右上精简工具栏
      btnHoldGust: byId('btnHoldGust'),
      btnComposeNote: byId('btnComposeNote'),
      noteCountBadge: byId('noteCountBadge'),
      btnReadNotes: byId('btnReadNotes'),
      btnOpenAtelier: byId('btnOpenAtelier'),
      btnToggleBreeze: byId('btnToggleBreeze'),
      btnMicBreeze: byId('btnMicBreeze'),
      micMeterFill: byId('micMeterFill'),
      btnHandTracking: byId('btnHandTracking'),
      btnUploadArtwork: byId('btnUploadArtwork'),
      artworkFileInput: byId('artworkFileInput'),
      btnCaptureFrame: byId('btnCaptureFrame'),
      btnMobileQr: byId('btnMobileQr'),
      stageQrDock: byId('stageQrDock'),
      btnQrZoom: byId('btnQrZoom'),
      btnQrClose: byId('btnQrClose'),
      btnToggleAudio: byId('btnToggleAudio'),
      audioIconOn: byId('audioIconOn'),
      audioIconOff: byId('audioIconOff'),

      // 左侧高定色彩交响坞
      paletteOrbsList: byId('paletteOrbsList'),
      btnAutoSymphony: byId('btnAutoSymphony'),

      // 右侧物理软体挤出机
      btnCycleSpecies: byId('btnCycleSpecies'),
      dispenserSpeciesCanvas: byId('dispenserSpeciesCanvas'),
      dispenserSpeciesLabel: byId('dispenserSpeciesLabel'),
      btnToggleSpeciesMenu: byId('btnToggleSpeciesMenu'),
      dispenserSpeciesMenu: byId('dispenserSpeciesMenu'),
      extrudeLeverTrack: byId('extrudeLeverTrack'),
      leverFillBar: byId('leverFillBar'),
      extrudeHandle: byId('extrudeHandle'),
      btnDispenseOne: byId('btnDispenseOne'),
      btnDispenseCascade: byId('btnDispenseCascade'),

      // 底部围炉条与单层精简主控栏
      hearthPartyHud: byId('hearthPartyHud'),
      hearthSlideTrack: byId('hearthSlideTrack'),
      hearthSlideProgress: byId('hearthSlideProgress'),
      hearthSlideThumb: byId('hearthSlideThumb'),
      hearthActiveBar: byId('hearthActiveBar'),
      hearthSeatsCount: byId('hearthSeatsCount'),
      btnHearthToast: byId('btnHearthToast'),
      btnFirstPerson: byId('btnFirstPerson'),
      btnReturnTree: byId('btnReturnTree'),
      spatialControlDock: byId('spatialControlDock'),
      btnCycleMood: byId('btnCycleMood'),
      cycleMoodLabel: byId('cycleMoodLabel'),
      btnCycleLens: byId('btnCycleLens'),
      cycleLensLabel: byId('cycleLensLabel'),
      btnQuickHearth: byId('btnQuickHearth'),

      // 流变学与氛围控制台抽屉
      atelierDrawer: byId('atelierDrawer'),
      oscTelemetry: byId('oscTelemetry'),
      rheologyWavePath: byId('rheologyWavePath'),
      rheologyHarmonicPath: byId('rheologyHarmonicPath'),
      sliderElasticity: byId('sliderElasticity'),
      valElasticity: byId('valElasticity'),
      sliderTempo: byId('sliderTempo'),
      valTempo: byId('valTempo'),
      sliderBrilliance: byId('sliderBrilliance'),
      valBrilliance: byId('valBrilliance'),
      drawerPaletteGrid: byId('drawerPaletteGrid'),
      btnToggleDome: byId('btnToggleDome'),
      domeStateTag: byId('domeStateTag'),
      btnToggleMusicBox: byId('btnToggleMusicBox'),
      musicBoxStateTag: byId('musicBoxStateTag'),

      // 四大暖米纸弹窗
      modalBackdrop: byId('modalBackdrop'),
      familyCodexModal: byId('familyCodexModal'),
      codexLineupText: byId('codexLineupText'),
      btnCodexOnlyNaiwa: byId('btnCodexOnlyNaiwa'),
      btnCodexRestoreAll: byId('btnCodexRestoreAll'),
      btnCodexFusion: byId('btnCodexFusion'),
      codexGrid: byId('codexGrid'),

      noteStudioModal: byId('noteStudioModal'),
      noteStationerySheet: byId('noteStationerySheet'),
      noteToInput: byId('noteToInput'),
      noteBodyInput: byId('noteBodyInput'),
      noteCharCount: byId('noteCharCount'),
      noteFromInput: byId('noteFromInput'),
      btnNoteInspire: byId('btnNoteInspire'),
      btnHangNote: byId('btnHangNote'),

      noteViewerModal: byId('noteViewerModal'),
      notePageIndicator: byId('notePageIndicator'),
      viewerStationeryCard: byId('viewerStationeryCard'),
      viewNoteTo: byId('viewNoteTo'),
      viewNoteIdTag: byId('viewNoteIdTag'),
      viewNoteBody: byId('viewNoteBody'),
      viewNoteEn: byId('viewNoteEn'),
      viewNoteFrom: byId('viewNoteFrom'),
      btnPrevNote: byId('btnPrevNote'),
      btnNextNote: byId('btnNextNote'),
      btnCopyNote: byId('btnCopyNote'),
      btnSwitchToCompose: byId('btnSwitchToCompose'),

      captureModal: byId('captureModal'),
      capturePreviewImg: byId('capturePreviewImg'),
      btnRetakeCapture: byId('btnRetakeCapture'),
      btnDownloadCapture: byId('btnDownloadCapture')
    };

    this._leverTicks = Array.from(document.querySelectorAll('.lever-tick'));
  }

  /**
   * 动态构建高定色球、抽屉色板卡、挤出品种菜单与 16 全员族谱网格
   */
  _buildDynamicViews() {
    // 1. 左侧 6 颗精密双环色球
    if (this.els.paletteOrbsList) {
      this.els.paletteOrbsList.innerHTML = '';
      PALETTES.forEach((pal, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'palette-orb-btn';
        btn.dataset.paletteIdx = String(idx);
        btn.dataset.tip = pal.tip;
        btn.dataset.tipZh = pal.zh;
        btn.dataset.tipEn = pal.en.toUpperCase();
        btn.setAttribute('aria-label', `${pal.zh} ${pal.en}`);

        const core = document.createElement('span');
        core.className = 'palette-orb-core';
        const [c0, c1, c2] = pal.swatch;
        core.style.background = `radial-gradient(circle at 30% 28%, ${c2} 0%, ${c1} 48%, ${c0} 100%)`;
        btn.appendChild(core);
        this.els.paletteOrbsList.appendChild(btn);
      });
    }

    // 2. 右侧抽屉内 6 套高定色板快选块
    if (this.els.drawerPaletteGrid) {
      this.els.drawerPaletteGrid.innerHTML = '';
      PALETTES.forEach((pal, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mf-btn drawer-pal-btn';
        btn.dataset.paletteIdx = String(idx);

        const dots = document.createElement('span');
        dots.className = 'pal-tri-dots';
        pal.swatch.forEach((hex) => {
          const dot = document.createElement('i');
          dot.style.backgroundColor = hex;
          dots.appendChild(dot);
        });

        const txt = document.createElement('span');
        txt.className = 'pal-name-txt';
        txt.textContent = pal.zh;

        btn.appendChild(dots);
        btn.appendChild(txt);
        this.els.drawerPaletteGrid.appendChild(btn);
      });
    }

    // 3. 挤出机品种快选清单（ALL 随机全族 + 16 位成员）
    if (this.els.dispenserSpeciesMenu) {
      this.els.dispenserSpeciesMenu.innerHTML = '';

      const allBtn = document.createElement('button');
      allBtn.type = 'button';
      allBtn.className = 'species-opt-btn span-full is-active';
      allBtn.dataset.dispenseSpecies = 'random';
      allBtn.textContent = 'ALL · 全族 16 员随机挤出';
      this.els.dispenserSpeciesMenu.appendChild(allBtn);

      MOCHI_SPECIES.forEach((sp) => {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'species-opt-btn';
        opt.dataset.dispenseSpecies = sp.id;
        opt.textContent = sp.name;
        this.els.dispenserSpeciesMenu.appendChild(opt);
      });
    }

    // 3b. 左上角「换角色」下拉选项列表（默认经典奶娃 + 17 全员混排 + 其余 16 位成员）
    this._roleOptionCanvases = new Map();
    if (this.els.roleSelectMenu) {
      this.els.roleSelectMenu.innerHTML = '';

      const makeRoleOption = (val, label, subText, withThumbId = null) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'role-opt-item';
        item.setAttribute('role', 'option');
        item.dataset.roleOption = val;

        const thumbBox = document.createElement('span');
        thumbBox.className = 'role-opt-thumb';
        if (withThumbId) {
          const cvs = document.createElement('canvas');
          cvs.width = 48;
          cvs.height = 48;
          cvs.style.width = '22px';
          cvs.style.height = '22px';
          thumbBox.appendChild(cvs);
          this._roleOptionCanvases.set(withThumbId, cvs);
        } else {
          thumbBox.textContent = '✦';
          thumbBox.style.color = '#E2B23E';
          thumbBox.style.fontSize = '12px';
        }

        const nameSpan = document.createElement('span');
        nameSpan.className = 'role-opt-name';
        nameSpan.textContent = label;

        const subSpan = document.createElement('span');
        subSpan.className = 'role-opt-sub';
        subSpan.textContent = subText;

        const checkSpan = document.createElement('span');
        checkSpan.className = 'role-opt-check';
        checkSpan.textContent = '✓';

        item.appendChild(thumbBox);
        item.appendChild(nameSpan);
        item.appendChild(subSpan);
        item.appendChild(checkSpan);
        return item;
      };

      const naiwaSp = SPECIES_MAP.naiwa || MOCHI_SPECIES[0];
      this.els.roleSelectMenu.appendChild(
        makeRoleOption('naiwa', `${naiwaSp.name}（默认）`, '满树纯享', 'naiwa')
      );
      this.els.roleSelectMenu.appendChild(
        makeRoleOption('all', '全族 17 款混排', '大团圆', null)
      );

      const divider = document.createElement('div');
      divider.className = 'role-opt-divider';
      this.els.roleSelectMenu.appendChild(divider);

      MOCHI_SPECIES.forEach((sp) => {
        if (sp.id === 'naiwa') return;
        this.els.roleSelectMenu.appendChild(
          makeRoleOption(sp.id, sp.name, sp.title, sp.id)
        );
      });

      this._refreshRoleDropdownThumbs();
    }

    // 4. 《奶家族谱》4x4 瑞士硬边立体图鉴网格
    if (this.els.codexGrid) {
      this.els.codexGrid.innerHTML = '';
      this._codexCanvases.clear();

      MOCHI_SPECIES.forEach((sp) => {
        const card = document.createElement('article');
        card.className = 'codex-card';
        card.dataset.speciesCard = sp.id;

        const head = document.createElement('div');
        head.className = 'codex-card-head';
        const genSpan = document.createElement('span');
        genSpan.className = 'mf-tnum';
        genSpan.textContent = sp.tag;
        const bounceSpan = document.createElement('span');
        bounceSpan.className = 'mf-tnum';
        bounceSpan.textContent = `Q·${sp.bounceScale.toFixed(2)}`;
        head.append(genSpan, bounceSpan);

        const stageBox = document.createElement('div');
        stageBox.className = 'codex-stage-box';
        const cvs = document.createElement('canvas');
        cvs.className = 'codex-portrait-canvas';
        cvs.width = 156;
        cvs.height = 156;
        stageBox.appendChild(cvs);
        this._codexCanvases.set(sp.id, cvs);

        const body = document.createElement('div');
        body.className = 'codex-card-body';

        const nameRow = document.createElement('div');
        nameRow.className = 'codex-name-row';
        const zhName = document.createElement('h3');
        zhName.className = 'codex-zh-name';
        zhName.textContent = sp.name;
        const titleBadge = document.createElement('span');
        titleBadge.className = 'codex-title-badge';
        titleBadge.textContent = sp.title;
        nameRow.append(zhName, titleBadge);

        const enName = document.createElement('div');
        enName.className = 'codex-en-name';
        enName.textContent = sp.en;

        const desc = document.createElement('p');
        desc.className = 'codex-desc';
        desc.textContent = sp.desc;

        body.append(nameRow, enName, desc);

        const actions = document.createElement('div');
        actions.className = 'codex-card-actions';

        const btnOnlyIt = document.createElement('button');
        btnOnlyIt.type = 'button';
        btnOnlyIt.className = 'mf-btn codex-mini-act';
        btnOnlyIt.dataset.codexFilter = sp.id;
        btnOnlyIt.textContent = '满树皆它';

        const btnSpawnFive = document.createElement('button');
        btnSpawnFive.type = 'button';
        btnSpawnFive.className = 'mf-btn mf-btn-primary codex-mini-act mf-tnum';
        btnSpawnFive.dataset.codexSpawn = sp.id;
        btnSpawnFive.textContent = '挤出 +5';

        actions.append(btnOnlyIt, btnSpawnFive);
        card.append(head, stageBox, body, actions);

        card.addEventListener('pointerenter', () => {
          this._hoveredCodexSpecies = sp.id;
        });
        card.addEventListener('pointerleave', () => {
          if (this._hoveredCodexSpecies === sp.id) {
            this._hoveredCodexSpecies = null;
          }
        });

        this.els.codexGrid.appendChild(card);
      });
    }
  }

  /**
   * 绑定首次交互音频解锁、全局快捷键与 14 秒禅意静置模式 (.zen-idle)
   */
  _bindGlobalUnlockAndZen() {
    const unlockOnce = () => {
      if (!this._audioUnlocked) {
        this._audioUnlocked = true;
        this.audio?.unlock?.();
      }
    };

    const resetZenIdle = () => {
      if (document.body.classList.contains('zen-idle')) {
        document.body.classList.remove('zen-idle');
      }
      if (this._zenTimer) clearTimeout(this._zenTimer);
      this._zenTimer = setTimeout(() => {
        // 仅在没有弹窗或抽屉打开时进入禅意半透沉浸态
        const drawerOpen = this.els.atelierDrawer && !this.els.atelierDrawer.hidden;
        if (!this._activeModalId && !drawerOpen) {
          document.body.classList.add('zen-idle');
        }
      }, this._zenDelayMs);
    };

    ['pointerdown', 'keydown'].forEach((evt) => {
      window.addEventListener(evt, unlockOnce, { passive: true });
    });

    ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'keydown'].forEach((evt) => {
      window.addEventListener(evt, resetZenIdle, { passive: true });
    });

    // Escape 键依次收起菜单、弹窗或抽屉
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.els.dispenserSpeciesMenu && !this.els.dispenserSpeciesMenu.hidden) {
          this._toggleSpeciesQuickMenu(false);
          return;
        }
        if (this._activeModalId) {
          this.closeModal();
          return;
        }
        if (this.els.atelierDrawer && !this.els.atelierDrawer.hidden) {
          this.toggleAtelierDrawer(false);
        }
      }
    });

    resetZenIdle();
  }

  /**
   * 绑定全局硬边双语悬浮微胶囊提示 (#hudTooltip)
   */
  _bindTooltipSystem() {
    const tipEl = this.els.tooltip;
    if (!tipEl) return;

    let activeTarget = null;

    const showForTarget = (target) => {
      let zh = target.dataset.tipZh || '';
      let en = target.dataset.tipEn || '';

      if (!zh && target.dataset.tip) {
        const parts = target.dataset.tip.split('·').map((s) => s.trim());
        zh = parts[0] || target.dataset.tip;
        en = parts[1] || '';
      }
      if (!zh) return;

      this.els.tipZh.textContent = zh;
      this.els.tipEn.textContent = en;
      this.els.tipEn.hidden = !en;

      tipEl.classList.add('is-visible');
      tipEl.setAttribute('aria-hidden', 'false');
      this._positionTooltip(target);
    };

    const hideTip = () => {
      activeTarget = null;
      tipEl.classList.remove('is-visible');
      tipEl.setAttribute('aria-hidden', 'true');
    };

    document.addEventListener('pointerover', (e) => {
      const target = e.target.closest('[data-tip-zh], [data-tip]');
      if (target && target !== activeTarget) {
        activeTarget = target;
        showForTarget(target);
      } else if (!target && activeTarget) {
        hideTip();
      }
    });

    document.addEventListener('pointerdown', () => {
      if (activeTarget) hideTip();
    });

    window.addEventListener('blur', hideTip);
  }

  /**
   * 智能计算悬浮提示坐标，防止四边溢出屏幕
   */
  _positionTooltip(target) {
    const tipEl = this.els.tooltip;
    if (!tipEl || !target) return;

    const rect = target.getBoundingClientRect();
    const tipW = tipEl.offsetWidth || 190;
    const tipH = tipEl.offsetHeight || 42;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 10;

    let left = rect.left + rect.width / 2 - tipW / 2;
    let top = rect.bottom + gap;

    // 若元素靠近底部主控坞，则向上弹出
    if (rect.bottom > vh * 0.68 || top + tipH > vh - 10) {
      top = rect.top - tipH - gap;
    }

    // 若元素位于左侧色球坞或右侧挤出机，优先向内侧水平弹出避免遮挡相邻色球
    if (rect.right < 92 && rect.top > 120 && rect.bottom < vh - 120) {
      left = rect.right + gap;
      top = rect.top + rect.height / 2 - tipH / 2;
    } else if (rect.left > vw - 130 && rect.top > 120 && rect.bottom < vh - 120) {
      left = rect.left - tipW - gap;
      top = rect.top + rect.height / 2 - tipH / 2;
    }

    left = Math.max(10, Math.min(vw - tipW - 10, left));
    top = Math.max(10, Math.min(vh - tipH - 10, top));

    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
  }

  /**
   * 绑定左上角舞台控制岛交互 (#installationIsland)
   */
  _bindIslandControls() {
    // 折叠 / 展开舞台控制岛
    this.els.islandToggleBtn?.addEventListener('click', () => {
      const collapsed = this.els.island.classList.toggle('is-collapsed');
      this.els.islandToggleBtn.setAttribute('aria-expanded', String(!collapsed));
    });

    // 点击左上角代表肖像或「换角色」下拉按钮：展开 / 收起轻量角色下拉菜单
    const toggleRoleDropdown = (forceOpen) => {
      if (!this.els.roleSelectMenu || !this.els.roleSelectBtn) return;
      const willOpen = typeof forceOpen === 'boolean' ? forceOpen : this.els.roleSelectMenu.hidden;
      this.els.roleSelectMenu.hidden = !willOpen;
      this.els.roleSelectBtn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) {
        this._refreshRoleDropdownThumbs();
      }
    };
    this._closeRoleDropdown = () => toggleRoleDropdown(false);

    this.els.roleSelectBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleRoleDropdown();
    });

    this.els.islandPortraitTrigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleRoleDropdown();
    });

    this.els.roleSelectMenu?.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-role-option]');
      if (!opt) return;
      this.audio?.unlock?.();
      const val = opt.dataset.roleOption;
      setState('activeSpeciesFilter', val);
      if (val !== 'all') {
        setState('dispenseSpecies', val);
      }
      Bus.emit('mochi:speciesFilter', { speciesId: val });
      const spObj = SPECIES_MAP[val];
      this.audio?.playNaiwaClip?.('ganbatte', {
        rate: this.audio?._resolveVoiceRate?.(val, spObj?.pitch || 1.0) || 1.0,
        priority: 2,
        volume: 0.90,
        cooldownMs: 360
      });
      const labelName = val === 'all' ? '全族 17 款大混排' : `「${spObj?.name || '奶娃'}」专场`;
      const alreadyLoaded = val === 'all' || Mochi3DThumbnails.has(val);
      Bus.emit('toast:show', {
        zh: alreadyLoaded ? `树上角色已切换为：${labelName}` : `正在秒速加载 ${labelName} 3D 模型…`,
        en: val === 'all' ? 'ALL 17 CHARACTERS' : `CHARACTER · ${(SPECIES_MAP[val]?.en || val).toUpperCase()}`
      });
      if (!alreadyLoaded && val !== 'all') {
        const unsubOnce = Bus.on('models3d:thumbReady', ({ speciesId }) => {
          if (speciesId === val) {
            unsubOnce();
            if (AppState.activeSpeciesFilter === val) {
              Bus.emit('toast:show', {
                zh: `树上角色已切换为：${labelName}`,
                en: `CHARACTER READY · ${(SPECIES_MAP[val]?.en || val).toUpperCase()}`
              });
            }
          }
        });
      }
      toggleRoleDropdown(false);
    });

    document.addEventListener('pointerdown', (e) => {
      if (
        this.els.roleSelectMenu &&
        !this.els.roleSelectMenu.hidden &&
        !this.els.roleDropdownWrap?.contains(e.target) &&
        !this.els.islandPortraitTrigger?.contains(e.target)
      ) {
        toggleRoleDropdown(false);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.els.roleSelectMenu && !this.els.roleSelectMenu.hidden) {
        toggleRoleDropdown(false);
      }
    });

    // 当真 3D 角色肖像烘焙完成时，自动刷新下拉菜单缩略图
    Bus.on('models3d:thumbReady', () => {
      if (this.els.roleSelectMenu && !this.els.roleSelectMenu.hidden) {
        this._refreshRoleDropdownThumbs();
      }
    });
    Bus.on('models3d:allReady', () => {
      this._refreshRoleDropdownThumbs();
    });

    // 3 种排列阵型分段器
    document.querySelectorAll('[data-arrangement]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const arrId = btn.dataset.arrangement;
        setState('arrangement', arrId);
        const found = ARRANGEMENTS.find((a) => a.id === arrId);
        if (found) {
          Bus.emit('toast:show', {
            zh: `空间排列阵型：${found.zh}`,
            en: `ARRANGEMENT · ${found.en.toUpperCase()}`
          });
        }
      });
    });

    // 4 个核心舞台动作按钮
    this.els.btnHarmonicWave?.addEventListener('click', () => {
      this.audio?.unlock?.();
      this.audio?.playNaiwaClip?.('hora', { priority: 2, volume: 0.90, cooldownMs: 420 });
      Bus.emit('stage:wave', { intensity: 1 });
      Bus.emit('toast:show', {
        zh: '谐波律动：正弦弹性波传导全树',
        en: 'STAGE · HARMONIC WAVE'
      });
    });

    this.els.btnIslandGather?.addEventListener('click', () => {
      this.setHearthGathering(!AppState.hearthActive);
    });

    this.els.btnStageCollapse?.addEventListener('click', () => {
      this.audio?.unlock?.();
      const prevCollapsed = AppState.collapsed;
      Bus.emit('stage:collapse');
      // 若舞台引擎未翻转状态则由控制器安全兜底翻转，避免重复翻转
      if (AppState.collapsed === prevCollapsed) {
        setState('collapsed', !prevCollapsed);
      }
      Bus.emit('toast:show', {
        zh: AppState.collapsed ? '重力坍缩：奶家全员滚落仪式圆盘' : '反重力归位：奶家全员弹回空间树冠',
        en: AppState.collapsed ? 'GRAVITY COLLAPSE ACTIVE' : 'RETURNED TO CANOPY'
      });
    });

    this.els.btnFamilyCodex?.addEventListener('click', () => {
      this.openModal('familyCodexModal');
    });

    // 快捷展开隔空手势舱（免开摄像头直接体验全息手势）
    this.els.btnQuickGestureDeck?.addEventListener('click', () => {
      const isHidden = this.els.handHud.hidden;
      this.toggleHandHud(isHidden, false);
    });
  }

  /**
   * 绑定双引擎摄像头隔空手势 HUD 指挥舱 (#handHud)
   */
  _bindHandHudControls() {
    // 隐私骨骼剪影保护开关
    this.els.btnHandPrivacy?.addEventListener('click', () => {
      if (typeof this.gesture?.togglePrivacyMask === 'function') {
        this.gesture.togglePrivacyMask();
      } else {
        setState('handPrivacyMask', !AppState.handPrivacyMask);
      }
      Bus.emit('toast:show', {
        zh: AppState.handPrivacyMask ? '隐私剪影已开启：仅渲染发光骨骼不露背景' : '隐私剪影已关闭：恢复暗调胶片视窗',
        en: AppState.handPrivacyMask ? 'PRIVACY SKELETON MASK · ON' : 'PRIVACY SKELETON MASK · OFF'
      });
    });

    // 切换画中画迷你小窗模式（折叠下方 11 个按键，手机端开摄像头后不挡圣诞树）
    this.els.btnHandMiniToggle?.addEventListener('click', () => {
      const compact = !this.els.handHud?.classList.contains('is-compact-pip');
      this.els.handHud?.classList.toggle('is-compact-pip', compact);
      if (this.els.handMiniBtnLabel) {
        this.els.handMiniBtnLabel.textContent = compact ? '十键' : '小窗';
      }
    });

    // HUD 内真实摄像头独立启停开关
    this.els.btnHandCamSwitch?.addEventListener('click', async () => {
      this.audio?.unlock?.();
      const target = !AppState.handTracking;
      await this._setCameraTracking(target);
      // 手机窄屏开启真实前置摄像头成功后，自动折叠为清爽小窗模式方便看树与飞入弹幕
      if (target && AppState.handTracking && window.innerWidth <= 768) {
        this.els.handHud?.classList.add('is-compact-pip');
        if (this.els.handMiniBtnLabel) {
          this.els.handMiniBtnLabel.textContent = '十键';
        }
      }
    });

    // 收起手势 HUD 面板
    this.els.btnCloseHandHud?.addEventListener('click', () => {
      this.toggleHandHud(false, false);
    });

    // 底部 6 枚纯 SVG 全息手势快捷模拟键
    document.querySelectorAll('[data-sim-gesture]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.simGesture;
        if (!type) return;
        this.audio?.unlock?.();
        btn.classList.add('is-firing');
        setTimeout(() => btn.classList.remove('is-firing'), 520);

        if (typeof this.gesture?.simulateGesture === 'function') {
          this.gesture.simulateGesture(type);
        } else {
          Bus.emit('gesture:simulate', { type });
        }
      });
    });
  }

  /**
   * 展开或收起左上角下方的手势 HUD 指挥舱
   * @param {boolean} open 是否展开面板
   * @param {boolean} autoStartCamera 展开时是否同步请求真实摄像头
   */
  async toggleHandHud(open, autoStartCamera = false) {
    if (!this.els.handHud) return;
    this.els.handHud.hidden = !open;
    document.body.classList.toggle('hand-hud-open', open);
    this.els.btnQuickGestureDeck?.classList.toggle('is-active', open);

    if (open) {
      // 用户主动打开手势面板时再预热同源 MediaPipe 骨骼文件，避免首屏挤占 3D 奶娃模型下载带宽
      this.gesture?._prefetchLocalMediaPipeAssets?.();
    }

    if (open && autoStartCamera && !AppState.handTracking) {
      await this._setCameraTracking(true);
    } else if (open && !AppState.handTracking) {
      // 触发一帧柔和的全息手挥手预览或保持待命雷达
      if (AppState.handEngineMode === 'idle') {
        setState('handEngineMode', 'simulated');
      }
    }
  }

  /**
   * 调用双引擎手势模块启停真实摄像头追踪
   */
  async _setCameraTracking(enable) {
    try {
      if (typeof this.gesture?.toggleCamera === 'function') {
        await this.gesture.toggleCamera(enable);
      } else if (typeof this.gesture?.toggleHandTracking === 'function') {
        await this.gesture.toggleHandTracking(enable);
      } else {
        setState('handTracking', enable);
      }
    } catch (err) {
      console.warn('[UIController] 摄像头切换降级至全息模拟模式:', err);
      setState('handTracking', false);
      setState('handEngineMode', 'simulated');
    }
  }

  /**
   * 绑定右上角体感与创作工具簇交互 (#topRightIcons)
   */
  _bindTopRightTools() {
    // 左上角一键召唤 +3 只当前角色
    this.els.btnQuickSummon?.addEventListener('click', () => {
      this.audio?.unlock?.();
      const targetSp = AppState.activeSpeciesFilter !== 'all' ? AppState.activeSpeciesFilter : 'naiwa';
      const sp = SPECIES_MAP[targetSp];
      this.audio?.playNaiwaClip?.('shout_kachi', {
        rate: this.audio?._resolveVoiceRate?.(targetSp, sp?.pitch || 1.0) || 1.0,
        priority: 2,
        volume: 0.92,
        cooldownMs: 400
      });
      Bus.emit('mochi:dispense', { count: 3, speciesId: targetSp });
      Bus.emit('toast:show', {
        zh: `已召唤 +3 只「${sp?.name || '奶娃'}」跳上冬日树`,
        en: 'SUMMONED +3 MOCHIS'
      });
    });

    // 1. 书写信笺
    this.els.btnComposeNote?.addEventListener('click', () => {
      this.openModal('noteStudioModal');
    });

    // 2. 阅览信笺
    this.els.btnReadNotes?.addEventListener('click', () => {
      this._renderNoteViewer();
      this.openModal('noteViewerModal');
    });

    // 3. 流变学与氛围抽屉
    this.els.btnOpenAtelier?.addEventListener('click', () => {
      const nextOpen = this.els.atelierDrawer ? this.els.atelierDrawer.hidden : false;
      this.toggleAtelierDrawer(nextOpen);
    });

    // 4. 自然微风呼吸开关
    this.els.btnToggleBreeze?.addEventListener('click', () => {
      const next = !AppState.breeze;
      setState('breeze', next);
      Bus.emit('toast:show', {
        zh: next ? '自然微风呼吸已开启' : '自然微风已静止',
        en: next ? 'NATURAL BREEZE · ON' : 'NATURAL BREEZE · OFF'
      });
    });

    // 5. 麦克风吹气起风体感开关
    this.els.btnMicBreeze?.addEventListener('click', async () => {
      this.audio?.unlock?.();
      if (typeof this.gesture?.toggleMicBreeze === 'function') {
        await this.gesture.toggleMicBreeze();
      } else {
        setState('micBreezeActive', !AppState.micBreezeActive);
      }
    });

    // 6. 摄像头隔空手势 HUD 开关
    this.els.btnHandTracking?.addEventListener('click', async () => {
      this.audio?.unlock?.();
      if (this.els.handHud.hidden) {
        await this.toggleHandHud(true, true);
      } else if (AppState.handTracking) {
        await this._setCameraTracking(false);
      } else {
        await this.toggleHandHud(false, false);
      }
    });

    // 7. 上传本地图片装裱树上 11 个悬浮画框
    this.els.btnUploadArtwork?.addEventListener('click', () => {
      this.els.artworkFileInput?.click();
    });

    this.els.artworkFileInput?.addEventListener('change', (e) => {
      const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
      if (!files.length) return;
      this._handleArtworkFiles(files);
      e.target.value = '';
    });

    // 8. 拍立得纪念海报抓拍
    this.els.btnCaptureFrame?.addEventListener('click', () => {
      this.openCaptureModal();
    });

    // 8.5 课堂投屏专用「手机扫码即玩」暖纸反相浮牌开关
    const setQrOpen = (open) => {
      if (!this.els.stageQrDock) return;
      this.els.stageQrDock.hidden = !open;
      if (!open) {
        this.els.stageQrDock.classList.remove('is-large');
        if (this.els.btnQrZoom) this.els.btnQrZoom.textContent = '放大';
      }
      this.els.btnMobileQr?.classList.toggle('is-active', open);
      this.els.btnMobileQr?.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    this.els.btnMobileQr?.addEventListener('click', () => {
      const next = this.els.stageQrDock ? this.els.stageQrDock.hidden : false;
      setQrOpen(next);
    });
    this.els.btnQrClose?.addEventListener('click', () => setQrOpen(false));
    this.els.btnQrZoom?.addEventListener('click', () => {
      if (!this.els.stageQrDock) return;
      const large = this.els.stageQrDock.classList.toggle('is-large');
      if (this.els.btnQrZoom) this.els.btnQrZoom.textContent = large ? '小窗' : '放大';
    });

    // 9. 全局空间合成音效静音切换
    this.els.btnToggleAudio?.addEventListener('click', () => {
      this.audio?.unlock?.();
      const nextMuted = !AppState.audioMuted;
      setState('audioMuted', nextMuted);
      Bus.emit('toast:show', {
        zh: nextMuted ? '空间合成音效已静音' : '空间合成音效已激活',
        en: nextMuted ? 'SPATIAL AUDIO · MUTED' : 'SPATIAL AUDIO · ACTIVE'
      });
    });
  }

  /**
   * 读取用户本地图片并装入 AppState.artworks 的 11 个悬浮画框槽位
   */
  _handleArtworkFiles(files) {
    const maxSlots = AppState.artworks.length || 11;
    const selected = files.slice(0, maxSlots);
    let loadedCount = 0;

    selected.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const slot = this._artworkWriteCursor % maxSlots;
          AppState.artworks[slot] = reader.result;
          this._artworkWriteCursor = (slot + 1) % maxSlots;
        }
        loadedCount += 1;
        if (loadedCount === selected.length) {
          Bus.emit('artwork:updated', {
            artworks: AppState.artworks,
            count: selected.length
          });
          Bus.emit('state:change', {
            key: 'artworks',
            value: AppState.artworks,
            state: AppState
          });
          Bus.emit('toast:show', {
            zh: `已将 ${selected.length} 幅记忆画作装裱至树梢悬浮相框`,
            en: `${selected.length} ARTWORK FRAMES MOUNTED`,
            accent: true
          });
        }
      };
      reader.readAsDataURL(file);
    });
  }

  /**
   * 绑定左侧高定色彩交响坞 (#couturePaletteDock)
   */
  _bindPaletteDock() {
    this.els.paletteOrbsList?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-palette-idx]');
      if (!btn) return;
      const idx = Number(btn.dataset.paletteIdx);
      this._selectPalette(idx);
    });

    this.els.btnAutoSymphony?.addEventListener('click', () => {
      const next = !AppState.autoSymphony;
      setState('autoSymphony', next);
      Bus.emit('toast:show', {
        zh: next ? '自动流光交响已开启：六套高定色板循环流转' : '自动流光交响已锁定当前色板',
        en: next ? 'AUTO COLOR SYMPHONY · ON' : 'AUTO COLOR SYMPHONY · LOCKED'
      });
    });
  }

  /**
   * 切换高定色板并弹出双语提示
   */
  _selectPalette(idx) {
    if (Number.isNaN(idx) || idx < 0 || idx >= PALETTES.length) return;
    setState('paletteIndex', idx);
    const pal = PALETTES[idx];
    Bus.emit('toast:show', {
      zh: `高定色板：${pal.zh}`,
      en: `COUTURE PALETTE · ${pal.en.toUpperCase()}`
    });
  }

  /**
   * 绑定右侧物理软体挤出机与弹簧拉杆交互 (#dispenserDock)
   */
  _bindDispenserControls() {
    // 点击主选择器循环切换挤出品种（random -> 16 位成员）
    this.els.btnCycleSpecies?.addEventListener('click', () => {
      const seq = ['random', ...MOCHI_SPECIES.map((s) => s.id)];
      const curIdx = seq.indexOf(AppState.dispenseSpecies);
      const nextId = seq[(curIdx + 1) % seq.length];
      this._setDispenseSpecies(nextId);
    });

    // 展开 / 收起品种快选清单
    this.els.btnToggleSpeciesMenu?.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = this.els.dispenserSpeciesMenu.hidden;
      this._toggleSpeciesQuickMenu(isHidden);
    });

    this.els.dispenserSpeciesMenu?.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-dispense-species]');
      if (!opt) return;
      this._setDispenseSpecies(opt.dataset.dispenseSpecies);
      this._toggleSpeciesQuickMenu(false);
    });

    document.addEventListener('pointerdown', (e) => {
      if (
        this.els.dispenserSpeciesMenu &&
        !this.els.dispenserSpeciesMenu.hidden &&
        !e.target.closest('.dispenser-species-box')
      ) {
        this._toggleSpeciesQuickMenu(false);
      }
    });

    // 单次挤出 +1（附带拉杆机械点动冲程）
    this.els.btnDispenseOne?.addEventListener('click', () => {
      this.audio?.unlock?.();
      this._triggerSingleDispense(1);
      if (!this._leverDragging) {
        this._leverOffset = Math.min(this._leverMaxTravel, 48);
        this._leverVelocity = 120;
        this._applyLeverVisuals();
      }
    });

    // 连续喷涌自动开关
    this.els.btnDispenseCascade?.addEventListener('click', () => {
      this.audio?.unlock?.();
      const next = !AppState.cascadeActive;
      setState('cascadeActive', next);
      Bus.emit('toast:show', {
        zh: next ? '连续喷涌模式已开启：源源不断挤出软体团子' : '连续喷涌模式已停止',
        en: next ? 'DISPENSE CASCADE · ACTIVE' : 'DISPENSE CASCADE · STOPPED'
      });
    });

    // 垂直滑轨物理拉杆拖拽（支持鼠标与触屏 Pointer Capture）
    const track = this.els.extrudeLeverTrack;
    const handle = this.els.extrudeHandle;
    if (!track || !handle) return;

    const recalcMaxTravel = () => {
      const th = track.clientHeight || 152;
      const hh = handle.offsetHeight || 32;
      this._leverMaxTravel = Math.max(64, th - hh - 16);
    };

    const onPointerDown = (e) => {
      this.audio?.unlock?.();
      recalcMaxTravel();
      this._leverDragging = true;
      this._leverVelocity = 0;
      this._leverHoldAccum = 0;

      const trackRect = track.getBoundingClientRect();
      const handleCenterInTrack = e.clientY - trackRect.top - (handle.offsetHeight || 32) / 2 - 8;
      if (e.target !== handle) {
        this._leverOffset = Math.max(0, Math.min(this._leverMaxTravel, handleCenterInTrack));
      }
      this._leverStartY = e.clientY - this._leverOffset;
      this._leverLastStep = Math.floor((this._leverOffset / this._leverMaxTravel) * 4);

      handle.classList.add('is-dragging');
      try {
        track.setPointerCapture(e.pointerId);
      } catch (_) {
        // 忽略合成测试事件无真实 pointerId 的情况
      }
      this._applyLeverVisuals();
    };

    const onPointerMove = (e) => {
      if (!this._leverDragging) return;
      const rawY = e.clientY - this._leverStartY;
      this._leverOffset = Math.max(0, Math.min(this._leverMaxTravel, rawY));
      const ratio = this._leverOffset / this._leverMaxTravel;

      // 下拉行程按 4 段机械棘轮刻度实时触发挤出
      const curStep = Math.floor(ratio * 4.2);
      if (curStep > this._leverLastStep) {
        const burstCount = curStep - this._leverLastStep;
        this._triggerSingleDispense(burstCount);
        this._leverLastStep = curStep;
      } else if (curStep < this._leverLastStep) {
        this._leverLastStep = curStep;
      }

      this._applyLeverVisuals();
    };

    const onPointerUp = (e) => {
      if (!this._leverDragging) return;
      this._leverDragging = false;
      this._leverLastStep = 0;
      this._leverHoldAccum = 0;
      handle.classList.remove('is-dragging');
      try {
        track.releasePointerCapture(e.pointerId);
      } catch (_) {
        // 忽略合成事件释放
      }
    };

    track.addEventListener('pointerdown', onPointerDown);
    track.addEventListener('pointermove', onPointerMove);
    track.addEventListener('pointerup', onPointerUp);
    track.addEventListener('pointercancel', onPointerUp);

    // 键盘无障碍拉动支持
    handle.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this.audio?.unlock?.();
        this._triggerSingleDispense(1);
        this._leverOffset = Math.min(this._leverMaxTravel, 62);
        this._applyLeverVisuals();
      }
    });
  }

  /**
   * 更新物理拉杆位移、进度条与 8 道机械刻度高亮
   */
  _applyLeverVisuals() {
    const handle = this.els.extrudeHandle;
    if (!handle) return;
    const ratio = this._leverMaxTravel > 0 ? this._leverOffset / this._leverMaxTravel : 0;
    const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));

    handle.style.transform = `translateY(${this._leverOffset.toFixed(1)}px)`;
    handle.setAttribute('aria-valuenow', String(pct));

    if (this.els.leverFillBar) {
      this.els.leverFillBar.style.height = `${pct}%`;
    }

    const litCount = Math.round(ratio * this._leverTicks.length);
    this._leverTicks.forEach((tick, idx) => {
      tick.classList.toggle('is-lit', idx < litCount);
    });
  }

  /**
   * 发射软体奶娃挤出事件
   */
  _triggerSingleDispense(count = 1) {
    const spId = AppState.dispenseSpecies === 'random' ? null : AppState.dispenseSpecies;
    Bus.emit('mochi:dispense', { count, speciesId: spId });
  }

  /**
   * 设置挤出机目标品种
   */
  _setDispenseSpecies(speciesId) {
    setState('dispenseSpecies', speciesId);
    const label = speciesId === 'random' ? '全族随机' : (SPECIES_MAP[speciesId]?.name || '奶娃');
    Bus.emit('toast:show', {
      zh: `挤出机装填：${label}`,
      en: `EXTRUDER · ${speciesId.toUpperCase()}`
    });
  }

  /**
   * 切换挤出品种快选菜单显隐
   */
  _toggleSpeciesQuickMenu(open) {
    if (!this.els.dispenserSpeciesMenu) return;
    this.els.dispenserSpeciesMenu.hidden = !open;
    this.els.btnToggleSpeciesMenu?.classList.toggle('is-active', open);
  }

  /**
   * 绑定底部围炉聚会滑轨与四维空间主控坞 (#hearthPartyHud + #spatialControlDock)
   */
  _bindBottomDocks() {
    // 1. 围炉夜话水平右滑轨道（兼容拖拽到底与一键点击滑入）
    const sTrack = this.els.hearthSlideTrack;
    const sThumb = this.els.hearthSlideThumb;

    if (sTrack && sThumb) {
      const getMaxSlide = () => Math.max(120, (sTrack.clientWidth || 316) - (sThumb.offsetWidth || 42) - 6);

      sTrack.addEventListener('pointerdown', (e) => {
        this.audio?.unlock?.();
        this._hearthDragging = true;
        this._hearthVelocity = 0;
        this._hearthMovedDist = 0;
        this._hearthStartX = e.clientX - this._hearthOffset;
        try {
          sTrack.setPointerCapture(e.pointerId);
        } catch (_) {
          // 忽略合成事件
        }
      });

      sTrack.addEventListener('pointermove', (e) => {
        if (!this._hearthDragging) return;
        const maxX = getMaxSlide();
        const nextX = Math.max(0, Math.min(maxX, e.clientX - this._hearthStartX));
        this._hearthMovedDist += Math.abs(nextX - this._hearthOffset);
        this._hearthOffset = nextX;
        this._applyHearthSliderVisuals(maxX);
      });

      const finishSlide = (e) => {
        if (!this._hearthDragging) return;
        this._hearthDragging = false;
        try {
          sTrack.releasePointerCapture(e.pointerId);
        } catch (_) {
          // 忽略合成事件
        }
        const maxX = getMaxSlide();
        // 右滑超过 66% 行程，或轻点轨道快捷滑入，即激活围炉聚会
        if (this._hearthOffset >= maxX * 0.66 || this._hearthMovedDist < 6) {
          this._hearthOffset = 0;
          this._applyHearthSliderVisuals(maxX);
          this.setHearthGathering(true);
        }
      };

      sTrack.addEventListener('pointerup', finishSlide);
      sTrack.addEventListener('pointercancel', finishSlide);

      sThumb.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
          e.preventDefault();
          this.setHearthGathering(true);
        }
      });
    }

    // 围炉激活态按钮：举杯、第一人称视角、返回树体
    this.els.btnHearthToast?.addEventListener('click', () => {
      this.audio?.unlock?.();
      Bus.emit('stage:toast');
      Bus.emit('toast:show', {
        zh: '围炉夜话：十二代表齐齐举杯干杯',
        en: 'HEARTH GATHERING · CHEERS!',
        accent: true
      });
    });

    this.els.btnFirstPerson?.addEventListener('click', () => {
      const nextFp = !AppState.firstPerson;
      setState('firstPerson', nextFp);
      Bus.emit('stage:firstPerson', { active: nextFp });
      Bus.emit('toast:show', {
        zh: nextFp ? '已切入圆桌第一人称围坐席位' : '已退出第一人称，恢复全景俯瞰',
        en: nextFp ? 'FIRST-PERSON SEAT VIEW' : 'ORBIT OVERVIEW'
      });
    });

    this.els.btnReturnTree?.addEventListener('click', () => {
      this.setHearthGathering(false);
    });

    // 单键循环切换表情（浅笑 -> 大笑 -> 禅意）
    this.els.btnCycleMood?.addEventListener('click', () => {
      this.audio?.unlock?.();
      const curIdx = MOODS.findIndex((m) => m.id === AppState.mood);
      const next = MOODS[(curIdx + 1) % MOODS.length];
      setState('mood', next.id);
      this.audio?.playMoodVoice?.(next.id);
      Bus.emit('toast:show', {
        zh: `表情切换：${next.zh}`,
        en: `EXPRESSION · ${next.en.toUpperCase()}`
      });
    });

    // 单键循环切换镜头视角（全景 -> 仰视 -> 微距）
    this.els.btnCycleLens?.addEventListener('click', () => {
      this.audio?.unlock?.();
      const nextIdx = (Number(AppState.framing) + 1) % FRAMINGS.length;
      setState('framing', nextIdx);
      const f = FRAMINGS.find((item) => item.id === nextIdx);
      if (f) {
        Bus.emit('toast:show', {
          zh: `镜头视角：${f.zh}`,
          en: `CAMERA LENS · ${f.en.toUpperCase()}`
        });
      }
    });

    // 单键开启 / 退出围炉夜话
    this.els.btnQuickHearth?.addEventListener('click', () => {
      this.setHearthGathering(!AppState.hearthActive);
    });

    // 2. 空间主控坞：五维形态切换
    this.els.spatialControlDock?.addEventListener('click', (e) => {
      this.audio?.unlock?.();

      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) {
        const modeId = modeBtn.dataset.mode;
        setState('mode', modeId);
        this.audio?.playModeMorph?.(modeId);
        const found = SPATIAL_MODES.find((m) => m.id === modeId);
        if (found) {
          Bus.emit('toast:show', {
            zh: `五维空间形态：${found.zh}`,
            en: `SPATIAL FORM · ${found.en.toUpperCase()}`
          });
        }
        return;
      }

      const moodBtn = e.target.closest('[data-mood]');
      if (moodBtn) {
        const moodId = moodBtn.dataset.mood;
        setState('mood', moodId);
        this.audio?.playMoodVoice?.(moodId);
        const found = MOODS.find((m) => m.id === moodId);
        if (found) {
          Bus.emit('toast:show', {
            zh: `全员神态切换：${found.zh}`,
            en: `MOCHI GAZE · ${found.en.toUpperCase()}`
          });
        }
        return;
      }

      const glazeBtn = e.target.closest('[data-glaze]');
      if (glazeBtn) {
        const glazeId = glazeBtn.dataset.glaze;
        setState('glaze', glazeId);
        const g = GLAZES[glazeId];
        if (g) {
          Bus.emit('toast:show', {
            zh: `软糖体积釉色：${g.zh}`,
            en: `SOFT GLAZE · ${g.en.toUpperCase()}`
          });
        }
        return;
      }

      const frameBtn = e.target.closest('[data-framing]');
      if (frameBtn) {
        const frameIdx = Number(frameBtn.dataset.framing);
        setState('framing', frameIdx);
        const f = FRAMINGS.find((item) => item.id === frameIdx);
        if (f) {
          Bus.emit('toast:show', {
            zh: `剧场镜头机位：${f.zh}`,
            en: `CAMERA LENS · ${f.en.toUpperCase()}`
          });
        }
      }
    });
  }

  /**
   * 更新围炉右滑滑块视觉位移
   */
  _applyHearthSliderVisuals(maxX = 268) {
    if (this.els.hearthSlideThumb) {
      this.els.hearthSlideThumb.style.transform = `translateX(${this._hearthOffset.toFixed(1)}px)`;
    }
    if (this.els.hearthSlideProgress) {
      const w = this._hearthOffset > 1 ? this._hearthOffset + 22 : 0;
      this.els.hearthSlideProgress.style.width = `${Math.min(maxX + 44, w).toFixed(1)}px`;
    }
  }

  /**
   * 开启或退出树底篝火围炉聚会
   */
  setHearthGathering(active) {
    this.audio?.unlock?.();
    if (!active && AppState.firstPerson) {
      setState('firstPerson', false);
      Bus.emit('stage:firstPerson', { active: false });
    }
    setState('hearthActive', active);
    Bus.emit('stage:gather', { active });
    Bus.emit('toast:show', {
      zh: active ? '篝火已燃起：十二位奶家代表围炉夜话' : '围炉散席：奶家伙伴飞回空间阵列',
      en: active ? 'CIRCLE GATHERING · 12/12 SEATED' : 'RETURNED TO SPATIAL TREE'
    });
  }

  /**
   * 绑定右侧流变学与空间氛围控制台抽屉 (#atelierDrawer)
   */
  _bindAtelierDrawer() {
    // 三根物理流变参数滑块
    this.els.sliderElasticity?.addEventListener('input', (e) => {
      setState('elasticity', Number(e.target.value));
    });

    this.els.sliderTempo?.addEventListener('input', (e) => {
      setState('tempo', Number(e.target.value));
    });

    this.els.sliderBrilliance?.addEventListener('input', (e) => {
      setState('brilliance', Number(e.target.value));
    });

    // 抽屉内 6 套高定色板快选
    this.els.drawerPaletteGrid?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-palette-idx]');
      if (!btn) return;
      this._selectPalette(Number(btn.dataset.paletteIdx));
    });

    // 抽屉内排列阵型与奶娃釉色切换
    this.els.atelierDrawer?.addEventListener('click', (e) => {
      const arrBtn = e.target.closest('[data-arrangement]');
      if (arrBtn) {
        const arrId = arrBtn.dataset.arrangement;
        setState('arrangement', arrId);
        const a = ARRANGEMENTS.find((x) => x.id === arrId);
        if (a) {
          Bus.emit('toast:show', {
            zh: `排列阵型：${a.zh}`,
            en: `ARRANGEMENT · ${a.en.toUpperCase()}`
          });
        }
        return;
      }
      const glzBtn = e.target.closest('[data-glaze]');
      if (glzBtn) {
        const gId = glzBtn.dataset.glaze;
        setState('glaze', gId);
        const g = GLAZES[gId];
        if (g) {
          Bus.emit('toast:show', {
            zh: `奶娃软糖釉色：${g.zh}`,
            en: `SOFT GLAZE · ${g.en.toUpperCase()}`
          });
        }
      }
    });

    // 4 种粒子天气切换
    this.els.atelierDrawer?.querySelectorAll('[data-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wIdx = Number(btn.dataset.weather);
        setState('weather', wIdx);
        const w = WEATHERS.find((item) => item.id === wIdx);
        if (w) {
          Bus.emit('toast:show', {
            zh: `粒子气象：${w.zh}`,
            en: `ATMOSPHERE · ${w.en.toUpperCase()}`
          });
        }
      });
    });

    // 水晶穹顶开关
    this.els.btnToggleDome?.addEventListener('click', () => {
      const next = !AppState.crystalDome;
      setState('crystalDome', next);
      Bus.emit('toast:show', {
        zh: next ? '水晶玻璃穹顶已降临：包裹空间圣树' : '水晶穹顶已收起：开放无界星空',
        en: next ? 'CRYSTAL DOME · ENGAGED' : 'CRYSTAL DOME · OPEN SKY'
      });
    });

    // 水晶八音盒开关
    this.els.btnToggleMusicBox?.addEventListener('click', () => {
      this.audio?.unlock?.();
      const next = !AppState.musicBox;
      if (next && AppState.audioMuted) {
        setState('audioMuted', false);
      }
      setState('musicBox', next);
      Bus.emit('toast:show', {
        zh: next ? '冬夜水晶八音盒已奏响 16 拍治愈旋律' : '水晶八音盒已静默',
        en: next ? 'CRYSTAL MUSIC BOX · PLAYING' : 'CRYSTAL MUSIC BOX · PAUSED'
      });
    });
  }

  /**
   * 展开或收起右侧流变学抽屉
   */
  toggleAtelierDrawer(open) {
    if (!this.els.atelierDrawer) return;
    const isOpen = Boolean(open);
    this.els.atelierDrawer.hidden = !isOpen;
    this.els.atelierDrawer.setAttribute('aria-hidden', String(!isOpen));
    this.els.btnOpenAtelier?.classList.toggle('is-active', isOpen);
    document.body.classList.toggle('atelier-drawer-open', isOpen);
    if (isOpen) {
      document.body.classList.remove('zen-idle');
    }
  }

  /**
   * 绑定《奶家族谱 · 16 全员立体图鉴与召唤工坊》 (#familyCodexModal)
   */
  _bindFamilyCodexModal() {
    // 一键切回只放经典正版「奶娃」
    this.els.btnCodexOnlyNaiwa?.addEventListener('click', () => {
      this.audio?.unlock?.();
      setState('activeSpeciesFilter', 'naiwa');
      setState('dispenseSpecies', 'naiwa');
      Bus.emit('mochi:speciesFilter', { speciesId: 'naiwa' });
      Bus.emit('toast:show', {
        zh: '已切换为经典「奶娃」真 3D 专场',
        en: 'CLASSIC NAIWA 3D ONLY'
      });
    });

    // 切换 17 全员混排上树
    this.els.btnCodexRestoreAll?.addEventListener('click', () => {
      this.audio?.unlock?.();
      setState('activeSpeciesFilter', 'all');
      Bus.emit('mochi:speciesFilter', { speciesId: 'all' });
      Bus.emit('toast:show', {
        zh: '已切换为《奶家族谱》17 全员真 3D 大团圆混排',
        en: 'GENEALOGY · ALL 17 3D ARCHETYPES RESTORED'
      });
    });

    // 双员贴贴融合奇遇（自动收起弹窗直击舞台前方融合动画）
    this.els.btnCodexFusion?.addEventListener('click', () => {
      this.audio?.unlock?.();
      this.closeModal();
      setTimeout(() => {
        Bus.emit('mochi:fuse');
      }, 110);
    });

    // 图鉴卡片内「满树皆它」与「挤出 +5」委托响应
    this.els.codexGrid?.addEventListener('click', (e) => {
      const filterBtn = e.target.closest('[data-codex-filter]');
      if (filterBtn) {
        this.audio?.unlock?.();
        const spId = filterBtn.dataset.codexFilter;
        const sp = SPECIES_MAP[spId];
        setState('activeSpeciesFilter', spId);
        Bus.emit('mochi:speciesFilter', { speciesId: spId });
        Bus.emit('toast:show', {
          zh: `专场变身：整棵树已化作「${sp?.name || spId}」海洋`,
          en: `FULL CANOPY · ${(sp?.en || spId).toUpperCase()}`
        });
        return;
      }

      const spawnBtn = e.target.closest('[data-codex-spawn]');
      if (spawnBtn) {
        this.audio?.unlock?.();
        const spId = spawnBtn.dataset.codexSpawn;
        const sp = SPECIES_MAP[spId];
        Bus.emit('mochi:dispense', { count: 5, speciesId: spId });
        Bus.emit('toast:show', {
          zh: `已向空间树召唤 +5 只「${sp?.name || spId}」`,
          en: `SUMMONED +5 · ${(sp?.en || spId).toUpperCase()}`
        });
      }
    });
  }

  /**
   * 绑定电子信笺书写工坊与阅览器 (#noteStudioModal & #noteViewerModal)
   */
  _bindNoteModals() {
    // 4 种信纸配色切换
    this.els.noteStudioModal?.querySelectorAll('[data-note-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._draftNoteTheme = btn.dataset.noteTheme || 'custard';
        this.els.noteStudioModal.querySelectorAll('[data-note-theme]').forEach((b) => {
          b.classList.toggle('is-selected', b === btn);
        });
        this._applyStationeryTheme(this.els.noteStationerySheet, this._draftNoteTheme);
      });
    });

    // 字数实时统计
    const updateCharCount = () => {
      const len = (this.els.noteBodyInput?.value || '').length;
      if (this.els.noteCharCount) {
        this.els.noteCharCount.textContent = `${len} / 140`;
      }
    };
    this.els.noteBodyInput?.addEventListener('input', updateCharCount);

    // Inspire 随机冬日灵感填入
    this.els.btnNoteInspire?.addEventListener('click', () => {
      const tpl = NOTE_INSPIRATIONS[this._inspireCursor % NOTE_INSPIRATIONS.length];
      this._inspireCursor += 1;
      if (this.els.noteToInput) this.els.noteToInput.value = tpl.to;
      if (this.els.noteBodyInput) this.els.noteBodyInput.value = tpl.body;
      if (this.els.noteFromInput) this.els.noteFromInput.value = tpl.from;
      updateCharCount();
    });

    // Hang Note 挂上树梢
    this.els.btnHangNote?.addEventListener('click', () => {
      this.audio?.unlock?.();
      const to = (this.els.noteToInput?.value || '').trim() || 'To You · 致冬日旅人';
      const body = (this.els.noteBodyInput?.value || '').trim();
      const from = (this.els.noteFromInput?.value || '').trim() || '— 冬夜看星人';

      if (!body) {
        this.els.noteBodyInput?.focus();
        Bus.emit('toast:show', {
          zh: '请先写下一句冬日心愿或点击「随机冬日灵感」',
          en: 'PLEASE ENTER YOUR WINTER MESSAGE',
          accent: true
        });
        return;
      }

      const newNote = {
        id: `note-${Date.now()}`,
        theme: this._draftNoteTheme,
        to,
        body,
        en: 'Hung upon the spatial boughs of MochiFamily Tree.',
        from
      };

      AppState.notes.push(newNote);
      this._noteViewIndex = AppState.notes.length - 1;
      this._syncNotesBadge();

      Bus.emit('notes:updated', { notes: AppState.notes, latest: newNote });
      Bus.emit('state:change', { key: 'notes', value: AppState.notes, state: AppState });
      this.audio?.playToastChime?.();

      if (this.els.noteBodyInput) this.els.noteBodyInput.value = '';
      updateCharCount();
      this.closeModal();

      Bus.emit('toast:show', {
        zh: `新信笺已挂上树梢（共 ${AppState.notes.length} 封冬日来信）`,
        en: `NOTE HUNG ON TREE · TOTAL ${AppState.notes.length}`,
        accent: true
      });
    });

    // 阅览器翻页、复制寄语与跳转写信
    this.els.btnPrevNote?.addEventListener('click', () => {
      const total = AppState.notes.length;
      if (!total) return;
      this._noteViewIndex = (this._noteViewIndex - 1 + total) % total;
      this._renderNoteViewer();
    });

    this.els.btnNextNote?.addEventListener('click', () => {
      const total = AppState.notes.length;
      if (!total) return;
      this._noteViewIndex = (this._noteViewIndex + 1) % total;
      this._renderNoteViewer();
    });

    this.els.btnCopyNote?.addEventListener('click', async () => {
      const note = AppState.notes[this._noteViewIndex];
      if (!note) return;
      const shareText = `${note.to}\n${note.body}\n${note.from} (奶家冬日树 · MochiFamily 3D Tree)`;
      await this._copyTextSafe(shareText);
      Bus.emit('toast:show', {
        zh: '冬日信笺寄语已复制至剪贴板',
        en: 'WINTER NOTE COPIED TO CLIPBOARD'
      });
    });

    this.els.btnSwitchToCompose?.addEventListener('click', () => {
      this.openModal('noteStudioModal');
    });
  }

  /**
   * 渲染当前页信笺阅览器卡片
   */
  _renderNoteViewer() {
    const notes = AppState.notes;
    if (!notes.length) return;
    if (this._noteViewIndex < 0 || this._noteViewIndex >= notes.length) {
      this._noteViewIndex = 0;
    }

    const item = notes[this._noteViewIndex];
    if (this.els.notePageIndicator) {
      this.els.notePageIndicator.textContent = `${this._noteViewIndex + 1} / ${notes.length}`;
    }
    if (this.els.viewNoteIdTag) {
      this.els.viewNoteIdTag.textContent = `NO.${String(this._noteViewIndex + 1).padStart(2, '0')}`;
    }
    if (this.els.viewNoteTo) this.els.viewNoteTo.textContent = item.to;
    if (this.els.viewNoteBody) this.els.viewNoteBody.textContent = item.body;
    if (this.els.viewNoteEn) {
      this.els.viewNoteEn.textContent = item.en || '';
      this.els.viewNoteEn.hidden = !item.en;
    }
    if (this.els.viewNoteFrom) this.els.viewNoteFrom.textContent = item.from;

    this._applyStationeryTheme(this.els.viewerStationeryCard, item.theme || 'custard');
  }

  /**
   * 切换信纸卡片配色类
   */
  _applyStationeryTheme(el, theme) {
    if (!el) return;
    el.classList.remove('theme-custard', 'theme-blush', 'theme-mint', 'theme-night');
    el.classList.add(`theme-${theme}`);
  }

  /**
   * 安全剪贴板写入（带离线非 HTTPS 环境降级）
   */
  async _copyTextSafe(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return;
      }
    } catch (_) {
      // 降级到临时文本框复制
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (_) {
      // 忽略受限沙箱异常
    }
    document.body.removeChild(ta);
  }

  /**
   * 绑定拍立得瑞士展览纪念海报工坊 (#captureModal)
   */
  _bindCaptureModal() {
    this.els.btnRetakeCapture?.addEventListener('click', () => {
      this.openCaptureModal();
    });

    this.els.btnDownloadCapture?.addEventListener('click', () => {
      if (!this._latestPosterDataUrl) return;
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const link = document.createElement('a');
      link.href = this._latestPosterDataUrl;
      link.download = `MochiFamily-WinterTree-${stamp}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      Bus.emit('toast:show', {
        zh: '已保存高清冬日纪念拍立得 PNG',
        en: 'POLAROID POSTER SAVED',
        accent: true
      });
    });
  }

  /**
   * 抓拍 3D 舞台画面并合成为冬日纪念拍立得海报
   */
  async openCaptureModal() {
    this.audio?.unlock?.();
    this.audio?.playShutter?.();

    let snapshotUrl = '';
    try {
      if (typeof this.engine?.captureSnapshotDataURL === 'function') {
        snapshotUrl = this.engine.captureSnapshotDataURL();
      }
    } catch (err) {
      console.warn('[UIController] 引擎快照调用回退至直接画布合成:', err);
    }

    // 兜底合成双画布快照
    if (!snapshotUrl) {
      snapshotUrl = this._fallbackStageSnapshot();
    }

    const posterDataUrl = await this._composeSwissPolaroidPoster(snapshotUrl);
    this._latestPosterDataUrl = posterDataUrl;
    if (this.els.capturePreviewImg) {
      this.els.capturePreviewImg.src = posterDataUrl;
    }

    this.openModal('captureModal');
    Bus.emit('toast:show', {
      zh: '拍立得快门已定格：瑞士展览纪念海报已生成',
      en: 'POLAROID EDITION COMPOSITED'
    });
  }

  /**
   * 当引擎快照未返回时，直接从 #stageCanvas 与 #fxCanvas 兜底提取高清图
   */
  _fallbackStageSnapshot() {
    const stage = document.getElementById('stageCanvas');
    const fx = document.getElementById('fxCanvas');
    const off = document.createElement('canvas');
    off.width = (stage && stage.width) || 1280;
    off.height = (stage && stage.height) || 800;
    const ctx = off.getContext('2d');
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, off.width, off.height);
    if (stage && stage.width > 0) ctx.drawImage(stage, 0, 0, off.width, off.height);
    if (fx && fx.width > 0) ctx.drawImage(fx, 0, 0, off.width, off.height);
    return off.toDataURL('image/png');
  }

  /**
   * 离屏高清 Canvas 合成冬日纪念拍立得海报 (1200 x 1480)
   */
  _composeSwissPolaroidPoster(stageDataUrl) {
    return new Promise((resolve) => {
      const W = 1200;
      const H = 1480;
      const poster = document.createElement('canvas');
      poster.width = W;
      poster.height = H;
      const ctx = poster.getContext('2d');

      const renderFrame = (img) => {
        ctx.fillStyle = '#F1EDE4';
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = '#141414';
        ctx.lineWidth = 4;
        ctx.strokeRect(26, 26, W - 52, H - 52);

        const padX = 68;
        ctx.fillStyle = '#141414';
        ctx.font = '700 18px "SF Mono", "JetBrains Mono", Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.fillText('MOCHI FAMILY  ·  WINTER 3D SOFT-BODY TREE', padX, 78);

        const now = new Date();
        const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
        ctx.textAlign = 'right';
        ctx.fillStyle = '#1E446E';
        ctx.fillText(`WINTER EDITION  ·  ${dateStr}`, W - padX, 78);

        ctx.beginPath();
        ctx.moveTo(padX, 98);
        ctx.lineTo(W - padX, 98);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#141414';
        ctx.stroke();

        const frameX = padX;
        const frameY = 122;
        const frameW = W - padX * 2;
        const frameH = 1040;

        ctx.fillStyle = '#141414';
        ctx.fillRect(frameX, frameY, frameW, frameH);

        if (img && img.width > 0 && img.height > 0) {
          const srcRatio = img.width / img.height;
          const dstRatio = frameW / frameH;
          let sx = 0;
          let sy = 0;
          let sw = img.width;
          let sh = img.height;

          if (srcRatio > dstRatio) {
            sw = img.height * dstRatio;
            sx = (img.width - sw) * 0.5;
          } else {
            sh = img.width / dstRatio;
            sy = (img.height - sh) * 0.5;
          }
          ctx.drawImage(img, sx, sy, sw, sh, frameX, frameY, frameW, frameH);
        }

        ctx.lineWidth = 3;
        ctx.strokeStyle = '#141414';
        ctx.strokeRect(frameX, frameY, frameW, frameH);

        const footTop = frameY + frameH + 34;
        ctx.beginPath();
        ctx.moveTo(padX, footTop);
        ctx.lineTo(W - padX, footTop);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#141414';
        ctx.stroke();

        // 左栏：绘制当前树上主角奶娃立体纪念肖像章
        const logoBoxX = padX;
        const logoBoxY = footTop + 26;
        const logoBoxSize = 148;
        ctx.fillStyle = '#181C24';
        ctx.fillRect(logoBoxX, logoBoxY, logoBoxSize, logoBoxSize);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#141414';
        ctx.strokeRect(logoBoxX, logoBoxY, logoBoxSize, logoBoxSize);
        this._drawMochiPosterCrest(ctx, logoBoxX, logoBoxY, logoBoxSize);

        // 中栏：作品主标题与当前配色圆点
        const midX = logoBoxX + logoBoxSize + 30;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#141414';
        ctx.font = '800 30px "PingFang SC", "Helvetica Neue", sans-serif';
        ctx.fillText('奶家冬日空间树', midX, footTop + 60);
        ctx.font = '800 22px "PingFang SC", "Helvetica Neue", sans-serif';
        ctx.fillText('MOCHI FAMILY 3D WINTER TREE', midX, footTop + 92);

        const activeSp = AppState.activeSpeciesFilter === 'all'
          ? '16 全员混排'
          : (SPECIES_MAP[AppState.activeSpeciesFilter]?.name || '奶娃');
        ctx.fillStyle = '#59554D';
        ctx.font = 'italic 20px "Iowan Old Style", Georgia, serif';
        ctx.fillText(`冬夜软体互动树纪念留影 · 主角：${activeSp}`, midX, footTop + 126);

        const pal = getCurrentPalette();
        const dotY = footTop + 158;
        pal.swatch.forEach((hex, idx) => {
          const cx = midX + 12 + idx * 30;
          ctx.beginPath();
          ctx.arc(cx, dotY, 10, 0, Math.PI * 2);
          ctx.fillStyle = hex;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#141414';
          ctx.stroke();
        });

        ctx.fillStyle = '#141414';
        ctx.font = '700 16px "SF Mono", "JetBrains Mono", Menlo, monospace';
        ctx.fillText(`${pal.zh} · ${pal.en.toUpperCase()}`, midX + 106, dotY + 6);

        // 右栏：空间形态与数量纪念印章
        const stampW = 286;
        const stampH = 148;
        const stampX = W - padX - stampW;
        const stampY = footTop + 26;

        ctx.fillStyle = '#FAF7F0';
        ctx.fillRect(stampX, stampY, stampW, stampH);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#141414';
        ctx.strokeRect(stampX, stampY, stampW, stampH);

        ctx.fillStyle = '#2E8B67';
        ctx.fillRect(stampX, stampY, stampW, 34);
        ctx.fillStyle = '#FAF7F0';
        ctx.font = '700 14px "SF Mono", "JetBrains Mono", Menlo, monospace';
        ctx.fillText('WINTER SNAPSHOT', stampX + 16, stampY + 22);

        const curMode = SPATIAL_MODES.find((m) => m.id === AppState.mode) || SPATIAL_MODES[0];
        const curGlaze = getCurrentGlaze();

        ctx.fillStyle = '#141414';
        ctx.font = '700 15px "SF Mono", "JetBrains Mono", Menlo, monospace';
        ctx.fillText(`FORM   : ${curMode.en.toUpperCase()} (${curMode.zh})`, stampX + 16, stampY + 64);
        ctx.fillText(`COUNT  : ${String(AppState.mochiCount).padStart(3, '0')} MOCHI UNITS`, stampX + 16, stampY + 94);
        ctx.fillText(`GLAZE  : ${curGlaze.zh}`, stampX + 16, stampY + 124);

        resolve(poster.toDataURL('image/png'));
      };

      if (!stageDataUrl) {
        renderFrame(null);
        return;
      }

      const img = new Image();
      img.onload = () => renderFrame(img);
      img.onerror = () => renderFrame(null);
      img.src = stageDataUrl;
    });
  }

  /**
   * 在拍立得左下角纪念方框内绘制当前树上主角奶娃立体肖像与冬夜星点
   */
  _drawMochiPosterCrest(ctx, x, y, size) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, size - 4, size - 4);
    ctx.clip();

    const spId = AppState.activeSpeciesFilter !== 'all' ? AppState.activeSpeciesFilter : 'naiwa';
    const thumb3D = Mochi3DThumbnails.get(spId);
    if (thumb3D) {
      const s = size * 0.86;
      ctx.drawImage(thumb3D, x + (size - s) * 0.5, y + (size - s) * 0.52, s, s);
      ctx.restore();
      return;
    }
    drawMochiCharacter(ctx, {
      speciesId: spId,
      x: x + size * 0.5,
      y: y + size * 0.52,
      radius: size * 0.34,
      glazeId: AppState.glaze || 'classic',
      mood: AppState.mood || 'smirk',
      showHook: false,
      showShadow: true,
      brilliance: 0.92
    });
    ctx.restore();
  }

  /**
   * 绑定抽屉与弹窗通用关闭按钮及背景遮罩点击收起
   */
  _bindModalDismiss() {
    document.querySelectorAll('[data-close-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.closeTarget;
        if (targetId === 'atelierDrawer') {
          this.toggleAtelierDrawer(false);
        } else {
          this.closeModal();
        }
      });
    });

    this.els.modalBackdrop?.addEventListener('pointerdown', (e) => {
      if (e.target === this.els.modalBackdrop) {
        this.closeModal();
      }
    });
  }

  /**
   * 打开指定的原浆暖米纸弹窗
   */
  openModal(modalId) {
    if (!this.els.modalBackdrop) return;
    const modals = [
      this.els.familyCodexModal,
      this.els.noteStudioModal,
      this.els.noteViewerModal,
      this.els.captureModal
    ];

    modals.forEach((m) => {
      if (m) m.hidden = m.id !== modalId;
    });

    this._activeModalId = modalId;
    this.els.modalBackdrop.hidden = false;
    document.body.classList.remove('zen-idle');
  }

  /**
   * 关闭当前打开的弹窗
   */
  closeModal() {
    if (!this.els.modalBackdrop) return;
    this.els.modalBackdrop.hidden = true;
    [
      this.els.familyCodexModal,
      this.els.noteStudioModal,
      this.els.noteViewerModal,
      this.els.captureModal
    ].forEach((m) => {
      if (m) m.hidden = true;
    });
    this._activeModalId = null;
  }

  /**
   * 绑定全局事件总线监听（双向响应式同步）
   */
  _bindBusEvents() {
    Bus.on('toast:show', ({ zh, en, accent = false, duration = 2900 }) => {
      this.showToast({ zh, en, accent, duration });
    });

    Bus.on('capture:request', () => {
      this.openCaptureModal();
    });

    Bus.on('notes:updated', () => {
      this._syncNotesBadge();
    });

    Bus.on('state:change', ({ key }) => {
      this._syncStateKey(key);
    });
  }

  /**
   * 顶部硬边双语状态铭牌显示
   */
  showToast({ zh = '', en = '', accent = false, duration = 2900 } = {}) {
    const el = this.els.toast;
    if (!el) return;

    if (this.els.toastZh) this.els.toastZh.textContent = zh;
    if (this.els.toastEn) {
      this.els.toastEn.textContent = en;
      this.els.toastEn.hidden = !en;
    }

    el.classList.toggle('is-accent', Boolean(accent));
    el.classList.add('is-visible');
    el.setAttribute('aria-hidden', 'false');

    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      el.setAttribute('aria-hidden', 'true');
    }, duration);
  }

  /**
   * 初次挂载时将 AppState 所有字段一次性同步至界面
   */
  _syncAllStateToDOM() {
    [
      'mochiCount',
      'mode',
      'arrangement',
      'mood',
      'glaze',
      'framing',
      'paletteIndex',
      'autoSymphony',
      'elasticity',
      'tempo',
      'brilliance',
      'weather',
      'crystalDome',
      'breeze',
      'musicBox',
      'audioMuted',
      'hearthActive',
      'firstPerson',
      'collapsed',
      'cascadeActive',
      'dispenseSpecies',
      'activeSpeciesFilter',
      'handTracking',
      'handEngineMode',
      'handPrivacyMask',
      'currentGesture',
      'micBreezeActive',
      'notes'
    ].forEach((k) => this._syncStateKey(k));
  }

  /**
   * 按状态字段增量更新对应 DOM 高亮与数值读数
   */
  _syncStateKey(key) {
    switch (key) {
      case 'mochiCount': {
        if (this.els.mochiCountBadge) {
          this.els.mochiCountBadge.textContent = String(AppState.mochiCount);
          this.els.mochiCountBadge.classList.add('is-pulsing');
          clearTimeout(this._countPulseTimer);
          this._countPulseTimer = setTimeout(() => {
            this.els.mochiCountBadge?.classList.remove('is-pulsing');
          }, 220);
        }
        if (this.els.hearthSeatsCount) {
          const seated = Math.min(12, AppState.mochiCount);
          this.els.hearthSeatsCount.textContent = `${seated}/12`;
        }
        break;
      }

      case 'arrangement': {
        document.querySelectorAll('[data-arrangement]').forEach((btn) => {
          const match = btn.dataset.arrangement === AppState.arrangement;
          btn.classList.toggle('is-active', match);
          btn.classList.toggle('is-selected', match);
        });
        break;
      }

      case 'mode': {
        document.querySelectorAll('[data-mode]').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.mode === AppState.mode);
        });
        break;
      }

      case 'mood': {
        document.querySelectorAll('[data-mood]').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.mood === AppState.mood);
        });
        if (this.els.cycleMoodLabel) {
          const m = MOODS.find((x) => x.id === AppState.mood);
          this.els.cycleMoodLabel.textContent = m ? m.zh.slice(-2) : '浅笑';
        }
        break;
      }

      case 'glaze': {
        document.querySelectorAll('[data-glaze]').forEach((btn) => {
          const match = btn.dataset.glaze === AppState.glaze;
          btn.classList.toggle('is-active', match);
          btn.classList.toggle('is-selected', match);
        });
        break;
      }

      case 'framing': {
        document.querySelectorAll('[data-framing]').forEach((btn) => {
          btn.classList.toggle('is-active', Number(btn.dataset.framing) === AppState.framing);
        });
        if (this.els.cycleLensLabel) {
          const f = FRAMINGS.find((x) => x.id === Number(AppState.framing));
          this.els.cycleLensLabel.textContent = f ? f.zh.slice(-2) : '全景';
        }
        break;
      }

      case 'paletteIndex': {
        document.querySelectorAll('.palette-orb-btn').forEach((btn) => {
          btn.classList.toggle('is-active', Number(btn.dataset.paletteIdx) === AppState.paletteIndex);
        });
        document.querySelectorAll('.drawer-pal-btn').forEach((btn) => {
          btn.classList.toggle('is-selected', Number(btn.dataset.paletteIdx) === AppState.paletteIndex);
        });
        break;
      }

      case 'autoSymphony': {
        this.els.btnAutoSymphony?.classList.toggle('is-active', AppState.autoSymphony);
        break;
      }

      case 'elasticity':
      case 'tempo':
      case 'brilliance': {
        if (this.els.sliderElasticity) this.els.sliderElasticity.value = String(AppState.elasticity);
        if (this.els.valElasticity) this.els.valElasticity.textContent = String(AppState.elasticity);
        if (this.els.sliderTempo) this.els.sliderTempo.value = String(AppState.tempo);
        if (this.els.valTempo) this.els.valTempo.textContent = String(AppState.tempo);
        if (this.els.sliderBrilliance) this.els.sliderBrilliance.value = String(AppState.brilliance);
        if (this.els.valBrilliance) this.els.valBrilliance.textContent = String(AppState.brilliance);
        if (this.els.oscTelemetry) {
          this.els.oscTelemetry.textContent = `E:${AppState.elasticity} · T:${AppState.tempo} · B:${AppState.brilliance}`;
        }
        break;
      }

      case 'weather': {
        this.els.atelierDrawer?.querySelectorAll('[data-weather]').forEach((btn) => {
          btn.classList.toggle('is-selected', Number(btn.dataset.weather) === AppState.weather);
        });
        break;
      }

      case 'crystalDome': {
        this.els.btnToggleDome?.classList.toggle('is-selected', AppState.crystalDome);
        if (this.els.domeStateTag) {
          this.els.domeStateTag.textContent = AppState.crystalDome ? 'ON' : 'OFF';
          this.els.domeStateTag.className = AppState.crystalDome ? 'mf-tag mf-tag-navy' : 'mf-tag';
        }
        break;
      }

      case 'musicBox': {
        this.els.btnToggleMusicBox?.classList.toggle('is-selected', AppState.musicBox);
        if (this.els.musicBoxStateTag) {
          this.els.musicBoxStateTag.textContent = AppState.musicBox ? 'ON' : 'OFF';
          this.els.musicBoxStateTag.className = AppState.musicBox ? 'mf-tag mf-tag-navy' : 'mf-tag';
        }
        break;
      }

      case 'breeze': {
        this.els.btnToggleBreeze?.classList.toggle('is-active', AppState.breeze);
        break;
      }

      case 'audioMuted': {
        this.els.btnToggleAudio?.classList.toggle('is-active', !AppState.audioMuted);
        if (this.els.audioIconOn) this.els.audioIconOn.hidden = AppState.audioMuted;
        if (this.els.audioIconOff) this.els.audioIconOff.hidden = !AppState.audioMuted;
        break;
      }

      case 'hearthActive': {
        this.els.btnIslandGather?.classList.toggle('is-active', AppState.hearthActive);
        this.els.btnQuickHearth?.classList.toggle('is-active', AppState.hearthActive);
        if (this.els.hearthPartyHud) this.els.hearthPartyHud.hidden = !AppState.hearthActive;
        if (this.els.hearthSlideTrack) this.els.hearthSlideTrack.hidden = true;
        if (this.els.hearthActiveBar) this.els.hearthActiveBar.hidden = !AppState.hearthActive;
        break;
      }

      case 'firstPerson': {
        this.els.btnFirstPerson?.classList.toggle('is-active', AppState.firstPerson);
        break;
      }

      case 'collapsed': {
        this.els.btnStageCollapse?.classList.toggle('is-active', AppState.collapsed);
        break;
      }

      case 'cascadeActive': {
        this.els.btnDispenseCascade?.classList.toggle('is-active', AppState.cascadeActive);
        break;
      }

      case 'dispenseSpecies': {
        const spId = AppState.dispenseSpecies;
        if (this.els.dispenserSpeciesLabel) {
          this.els.dispenserSpeciesLabel.textContent =
            spId === 'random' ? '全族随机' : (SPECIES_MAP[spId]?.name || '奶娃');
        }
        this.els.dispenserSpeciesMenu?.querySelectorAll('[data-dispense-species]').forEach((opt) => {
          opt.classList.toggle('is-active', opt.dataset.dispenseSpecies === spId);
        });
        break;
      }

      case 'activeSpeciesFilter': {
        const fId = AppState.activeSpeciesFilter;
        const spName = fId === 'all' ? '全族大混排' : `${SPECIES_MAP[fId]?.name || '奶娃'}专场`;
        if (this.els.codexLineupText) {
          this.els.codexLineupText.textContent =
            fId === 'all' ? '17 全员大团圆混排' : `专场纯享：${SPECIES_MAP[fId]?.name || fId}`;
        }
        if (this.els.islandActiveRoleName) {
          this.els.islandActiveRoleName.textContent = spName;
        }
        if (this.els.roleSelectLabel) {
          this.els.roleSelectLabel.textContent =
            fId === 'all'
              ? '全族 17 款混排'
              : fId === 'naiwa'
                ? '奶娃（默认）'
                : (SPECIES_MAP[fId]?.name || '奶娃');
        }
        this.els.roleSelectMenu?.querySelectorAll('[data-role-option]').forEach((opt) => {
          opt.classList.toggle('is-selected', opt.dataset.roleOption === fId);
        });
        this.els.btnCodexOnlyNaiwa?.classList.toggle('mf-btn-primary', fId === 'naiwa');
        this.els.btnCodexRestoreAll?.classList.toggle('mf-btn-primary', fId === 'all');
        this.els.codexGrid?.querySelectorAll('[data-species-card]').forEach((card) => {
          card.classList.toggle('is-filtered-target', card.dataset.speciesCard === fId);
        });
        break;
      }

      case 'handTracking':
      case 'handEngineMode': {
        const live = AppState.handTracking;
        this.els.btnHandTracking?.classList.toggle('is-active', live);
        this.els.btnHandCamSwitch?.classList.toggle('is-active', live);
        this.els.handLiveDot?.classList.toggle('is-live', live);
        this.els.quickGestureDot?.classList.toggle('is-live', live);
        if (this.els.handCamBtnLabel) {
          this.els.handCamBtnLabel.textContent = live ? '停摄像头' : '启摄像头';
        }

        const mode = AppState.handEngineMode;
        if (this.els.handEngineBadge) {
          this.els.handEngineBadge.classList.remove('mode-mediapipe', 'mode-optical');
          if (mode === 'mediapipe') {
            this.els.handEngineBadge.textContent = 'AI 21-PT SKELETON';
            this.els.handEngineBadge.classList.add('mode-mediapipe');
          } else if (mode === 'optical-flow') {
            this.els.handEngineBadge.textContent = 'OPTICAL FLOW';
            this.els.handEngineBadge.classList.add('mode-optical');
          } else if (mode === 'loading') {
            this.els.handEngineBadge.textContent = 'INIT VISION...';
          } else {
            this.els.handEngineBadge.textContent = 'HOLOGRAM SIM';
          }
        }
        if (this.els.quickGestureTag) {
          this.els.quickGestureTag.textContent =
            mode === 'mediapipe' ? '21-PT' : mode === 'optical-flow' ? 'FLOW' : 'SIM/AI';
        }
        break;
      }

      case 'handPrivacyMask': {
        this.els.btnHandPrivacy?.classList.toggle('is-active', AppState.handPrivacyMask);
        break;
      }

      case 'currentGesture': {
        const gKey = AppState.currentGesture || 'NONE';
        const info = GESTURE_LABELS[gKey] || {
          code: gKey.slice(0, 7),
          text: `手势指令：${gKey}`
        };
        if (this.els.handGestureCode) this.els.handGestureCode.textContent = info.code;
        if (this.els.handGestureText) this.els.handGestureText.textContent = info.text;
        break;
      }

      case 'micBreezeActive': {
        this.els.btnMicBreeze?.classList.toggle('is-active', AppState.micBreezeActive);
        if (!AppState.micBreezeActive && this.els.micMeterFill) {
          this.els.micMeterFill.style.width = '0%';
        }
        break;
      }

      case 'notes': {
        this._syncNotesBadge();
        break;
      }

      default:
        break;
    }
  }

  /**
   * 同步右上角朱砂红实时信笺计数角标
   */
  _syncNotesBadge() {
    if (this.els.noteCountBadge) {
      this.els.noteCountBadge.textContent = String(AppState.notes.length);
    }
  }

  /**
   * 轻量级 60fps UI 动画帧循环：
   * 1) 驱动物理拉杆深拉变速连发与松手胡克弹簧回顶
   * 2) 驱动围炉滑轨未到底时的弹簧复位
   * 3) 更新左上控制岛与右侧挤出机的动态呼吸肖像微画布
   * 4) 按需驱动打开状态下的流变示波器正弦波与 16 全员族谱呼吸眨眼肖像
   * 5) 实时同步麦克风吹气风力微型电平条
   */
  _rafLoop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastRafTime) / 1000));
    this._lastRafTime = now;
    const tSec = now * 0.001;

    // 1. 挤出机物理拉杆：深拉保持连续变速喷射 vs 松手胡克弹簧干脆回顶
    if (this._leverDragging && this._leverMaxTravel > 0) {
      const ratio = this._leverOffset / this._leverMaxTravel;
      if (ratio > 0.36) {
        // 拉得越深挤出间隔越短（380ms -> 115ms）
        const intervalSec = 0.38 - ratio * 0.265;
        this._leverHoldAccum += dt;
        if (this._leverHoldAccum >= intervalSec) {
          this._leverHoldAccum = 0;
          this._triggerSingleDispense(1);
        }
      }
    } else if (!this._leverDragging && (this._leverOffset > 0.2 || Math.abs(this._leverVelocity) > 0.5)) {
      const stiffness = 280;
      const damping = 24;
      const accel = -stiffness * this._leverOffset - damping * this._leverVelocity;
      this._leverVelocity += accel * dt;
      this._leverOffset += this._leverVelocity * dt;
      if (this._leverOffset <= 0.2 && Math.abs(this._leverVelocity) < 8) {
        this._leverOffset = 0;
        this._leverVelocity = 0;
      } else if (this._leverOffset < 0) {
        this._leverOffset = 0;
        this._leverVelocity = -this._leverVelocity * 0.18;
      }
      this._applyLeverVisuals();
    }

    // 2. 围炉右滑滑块未达阈值松手后的回弹复位
    if (!this._hearthDragging && !AppState.hearthActive && this._hearthOffset > 0.4) {
      this._hearthOffset = Math.max(0, this._hearthOffset - this._hearthOffset * 14 * dt - 40 * dt);
      this._applyHearthSliderVisuals();
    }

    // 3. 麦克风吹气实时微型风力电平条
    if (AppState.micBreezeActive && this.els.micMeterFill) {
      const pct = Math.max(4, Math.min(100, Math.round((AppState.micWindLevel || 0) * 100)));
      this.els.micMeterFill.style.width = `${pct}%`;
    }

    // 4. 左上控制岛 28x28 代表肖像 & 右侧挤出机 26x26 品种肖像实时呼吸眨眼
    if (this.els.islandPortraitCanvas) {
      const islandSp =
        AppState.activeSpeciesFilter !== 'all'
          ? AppState.activeSpeciesFilter
          : AppState.dispenseSpecies !== 'random'
            ? AppState.dispenseSpecies
            : 'sigma';
      renderPortraitCanvas(
        this.els.islandPortraitCanvas,
        islandSp,
        AppState.glaze,
        AppState.mood,
        tSec
      );
    }

    if (this.els.dispenserSpeciesCanvas) {
      const dispSp =
        AppState.dispenseSpecies === 'random'
          ? MOCHI_SPECIES[Math.floor(tSec * 0.55) % MOCHI_SPECIES.length].id
          : AppState.dispenseSpecies;
      renderPortraitCanvas(
        this.els.dispenserSpeciesCanvas,
        dispSp,
        AppState.glaze,
        AppState.mood,
        tSec + 0.7
      );
    }

    // 5. 流变学抽屉开启时：实时驱动 SVG 双通道正弦示波器
    if (this.els.atelierDrawer && !this.els.atelierDrawer.hidden) {
      this._updateOscilloscopePaths(tSec);
    }

    // 6. 《奶家族谱》弹窗开启时：驱动全部 16 位成员动态呼吸眨眼肖像
    if (this._activeModalId === 'familyCodexModal') {
      this._codexCanvases.forEach((cvs, spId) => {
        const cardMood = this._hoveredCodexSpecies === spId ? 'happy' : AppState.mood;
        renderPortraitCanvas(cvs, spId, AppState.glaze, cardMood, tSec);
      });
    }

    this._rafId = requestAnimationFrame(this._rafLoop);
  }

  /**
   * 实时计算并更新流变学控制台 SVG 示波器主波与棱镜副谐波路径
   */
  _updateOscilloscopePaths(tSec) {
    const mainPath = this.els.rheologyWavePath;
    const harmPath = this.els.rheologyHarmonicPath;
    if (!mainPath || !harmPath) return;

    const eNorm = (AppState.elasticity - 15) / 85;  // 0 ~ 1 驱动振幅
    const tNorm = (AppState.tempo - 10) / 90;       // 0 ~ 1 驱动频率与相速度
    const bNorm = (AppState.brilliance - 20) / 80;  // 0 ~ 1 驱动副谐波光泽调制

    const centerY = 42;
    const amp = 6 + eNorm * 27;
    const spatialFreq = 0.024 + tNorm * 0.048;
    const phaseSpeed = 1.6 + tNorm * 4.8;
    const subAmp = bNorm * (amp * 0.46);

    let dMain = '';
    let dHarm = '';

    for (let x = 0; x <= 320; x += 4) {
      // 两端加柔和汉宁窗包络，呈现精密驻波/行波仪器美感
      const u = x / 320;
      const envelope = 0.25 + 0.75 * Math.sin(u * Math.PI);

      const primary = Math.sin(x * spatialFreq - tSec * phaseSpeed) * amp * envelope;
      const overtone =
        Math.sin(x * spatialFreq * 2.35 + tSec * phaseSpeed * 1.45) * subAmp * envelope;

      const yMain = centerY + primary + overtone * 0.28;
      const yHarm = centerY + primary * 0.52 - overtone;

      const cmd = x === 0 ? 'M' : 'L';
      dMain += `${cmd} ${x} ${yMain.toFixed(2)} `;
      dHarm += `${cmd} ${x} ${yHarm.toFixed(2)} `;
    }

    mainPath.setAttribute('d', dMain.trim());
    harmPath.setAttribute('d', dHarm.trim());
  }

  /**
   * 刷新左上角「换角色」下拉选项列表中的 3D 迷你角色缩略图
   */
  _refreshRoleDropdownThumbs() {
    if (!this._roleOptionCanvases) return;
    for (const [spId, cvs] of this._roleOptionCanvases.entries()) {
      renderPortraitCanvas(cvs, spId, AppState.glaze || 'classic', AppState.mood || 'smirk', 0);
    }
  }
}
