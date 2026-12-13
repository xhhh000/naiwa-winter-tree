/**
 * 奶家空间软体装置（MochiFamily Tree — Spatial Soft-Body Installation）
 * 主程序启动与多模块协同入口
 */
import { AppState, Bus, setState, PALETTES } from './state.js';
import { AudioSynth } from './audio-synth.js';
import { SpatialEngine } from './spatial-engine.js';
import { GestureEngine } from './gesture-engine.js';
import { UIController } from './ui-controller.js';

function bootstrap() {
  // 1. 初始化空间合成音效与八音盒引擎
  const audio = new AudioSynth();

  // 2. 初始化双层高分屏 3D 软体渲染舞台
  const stageCanvas = document.getElementById('stageCanvas');
  const fxCanvas = document.getElementById('fxCanvas');
  const engine = new SpatialEngine({ stageCanvas, fxCanvas, audio });

  // 3. 初始化双引擎摄像头隔空手势 & 麦克风吹气体感系统
  const gesture = new GestureEngine({ audio });

  // 4. 初始化 MochiFamily Winter Stage 空间界面控制器
  const ui = new UIController({ engine, gesture, audio });

  // 挂载全局调试与截图快照句柄，方便实机检验与交互联动
  window.mochiApp = {
    state: AppState,
    bus: Bus,
    setState,
    engine,
    gesture,
    audio,
    ui
  };

  // 自动流光交响轮换定时器
  setInterval(() => {
    if (AppState.autoSymphony) {
      const nextIdx = (AppState.paletteIndex + 1) % PALETTES.length;
      setState('paletteIndex', nextIdx);
    }
  }, 5500);

  // 连续喷涌挤出机定时器
  setInterval(() => {
    if (AppState.cascadeActive && AppState.mochiCount < 180) {
      Bus.emit('mochi:dispense', {
        count: 1,
        speciesId: AppState.dispenseSpecies === 'random' ? null : AppState.dispenseSpecies
      });
    } else if (AppState.cascadeActive && AppState.mochiCount >= 180) {
      setState('cascadeActive', false);
      Bus.emit('toast:show', {
        zh: '空间软体容量已达满载 180 只',
        en: 'MAX CAPACITY 180 REACHED',
        accent: true
      });
    }
  }, 380);

  console.info('[MochiFamily Tree] 空间软体装置已就绪 · MochiFamily Winter 3D Tree');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
