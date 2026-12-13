/**
 * 空间治愈合成音效与水晶八音盒引擎（Pure Web Audio API Spatial Synthesizer）
 * 零外部音频文件依赖，实时程序化合成软体流变挤压、挤出机气压、五维形态竖琴琶音、
 * 围炉水晶碰杯、拍立得双帘快门及 16 拍冬夜原创水晶八音盒循环旋律。
 */
import { AppState, Bus } from './state.js';

// 正版奶娃本尊原声 9 段高响应语音精灵表（来自 assets/audio/naiwa-voices.mp3）
export const NAIWA_VOICE_SPRITES = {
  charge_call: { start: 0.05,  duration: 1.62, text: '放马过来吧！' },
  shout_kachi: { start: 1.79,  duration: 1.04, text: '气势登场！' },
  boing_pop:   { start: 2.95,  duration: 0.27, text: '啵～！' },
  ganbatte:    { start: 3.34,  duration: 1.18, text: '干巴得！' },
  hora:        { start: 4.64,  duration: 0.76, text: '欧啦！' },
  tremble:     { start: 5.52,  duration: 1.34, text: '咕噜噜发抖～' },
  andy:        { start: 6.98,  duration: 1.18, text: '安迪？！' },
  laugh_solo:  { start: 8.28,  duration: 1.94, text: '哈哈哈哈哈！' },
  laugh_crowd: { start: 10.34, duration: 2.32, text: '哈哈哈全场狂笑！' }
};

const TAP_VOICE_ROTATION = ['ganbatte', 'hora', 'andy', 'shout_kachi', 'charge_call'];

// 16 拍冬夜原创治愈八音盒双声部乐谱（主旋律 melody + 柔和分解和声 bass）
const WINTER_MUSIC_BOX_SCORE = [
  // 第 1 乐句（1~4 拍）：Cmaj7 星光初亮
  { melody: 659.25, bass: 261.63, accent: 1.00 }, // Beat 01: E5 + C4
  { melody: 783.99, bass: null,   accent: 0.82 }, // Beat 02: G5
  { melody: 987.77, bass: 392.00, accent: 0.92 }, // Beat 03: B5 + G4
  { melody: 1046.50, bass: null,  accent: 0.96 }, // Beat 04: C6
  // 第 2 乐句（5~8 拍）：Fmaj7 初雪飘落
  { melody: 880.00, bass: 349.23, accent: 0.95 }, // Beat 05: A5 + F4
  { melody: 783.99, bass: null,   accent: 0.80 }, // Beat 06: G5
  { melody: 659.25, bass: 523.25, accent: 0.88 }, // Beat 07: E5 + C5
  { melody: 587.33, bass: null,   accent: 0.84 }, // Beat 08: D5
  // 第 3 乐句（9~12 拍）：Am7 -> Em7 炉火微漾
  { melody: 523.25, bass: 220.00, accent: 0.94 }, // Beat 09: C5 + A3
  { melody: 659.25, bass: null,   accent: 0.82 }, // Beat 10: E5
  { melody: 783.99, bass: 329.63, accent: 0.90 }, // Beat 11: G5 + E4
  { melody: 880.00, bass: null,   accent: 0.88 }, // Beat 12: A5
  // 第 4 乐句（13~16 拍）：Dm9 -> G13 温暖归航闭环
  { melody: 698.46, bass: 293.66, accent: 0.94 }, // Beat 13: F5 + D4
  { melody: 659.25, bass: null,   accent: 0.82 }, // Beat 14: E5
  { melody: 587.33, bass: 196.00, accent: 0.88 }, // Beat 15: D5 + G3
  { melody: 493.88, bass: 392.00, accent: 0.78 }  // Beat 16: B4 + G4
];

// 五维空间形态专属调式琶音频率表
const MODE_ARPEGGIOS = {
  tree:    [261.63, 329.63, 392.00, 493.88, 587.33], // Cmaj9 螺旋圣树温暖上行
  heart:   [349.23, 440.00, 523.25, 659.25, 783.99], // Fmaj9 立体心阵浪漫绽放
  scatter: [659.25, 587.33, 493.88, 392.00, 329.63], // 星夜镜湖澄澈水滴涟漪下行
  nebula:  [293.66, 392.00, 523.25, 659.25, 880.00], // 深空星图四度空灵叠置
  vortex:  [329.63, 392.00, 493.88, 587.33, 783.99]  // 双环星轨灵动公转琶音
};

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.reverbSend = null;
    this.noiseBuffer = null;

    // 水晶八音盒专属滤波混响通道与高精度节拍调度状态
    this.musicBoxBus = null;
    this.musicBoxEnabled = Boolean(AppState.musicBox);
    this.musicBoxTimer = null;
    this.musicBoxStep = 0;
    this.nextNoteTime = 0;

    // 高频并发音效防叠爆时间戳
    this.lastSquishAt = 0;
    this.lastDispenseAt = 0;

    // 奶娃本尊原声采样缓冲与单声道防叠音控制器
    this.voiceGainBus = null;
    this.voiceRawBytes = null;
    this.voiceBuffer = null;
    this.voiceLoadingPromise = null;
    this._activeVoice = null;
    this._tapVoiceCursor = 0;
    this._voiceCooldowns = {};
    this._lastWindTrembleAt = 0;
    this._lastWindLaughAt = 0;

    this._bindStateEvents();
    this._bindFirstGestureUnlock();
    // 延后 1.4 秒再静默预拉取语音包，让首屏 100% 带宽优先秒出 3D 奶娃圣诞树
    if (typeof window !== 'undefined') {
      setTimeout(() => this._prefetchVoiceAsset(), 1400);
    }
  }

  /**
   * 监听全局状态总线：自动响应 `musicBox` 与 `audioMuted` 变更
   */
  _bindStateEvents() {
    Bus.on('state:change', ({ key, value }) => {
      if (key === 'musicBox') {
        this.setMusicBox(Boolean(value));
      } else if (key === 'audioMuted') {
        this._syncMuteGain(Boolean(value));
        if (!value && this.musicBoxEnabled) {
          this.setMusicBox(true);
        }
      }
    });
  }

  /**
   * 绑定浏览器首次指针/键盘手势，自动预热解锁 AudioContext
   */
  _bindFirstGestureUnlock() {
    if (typeof window === 'undefined') return;
    const handler = () => {
      if (!AppState.audioMuted) {
        this.unlock();
      }
    };
    window.addEventListener('pointerdown', handler, { once: true, passive: true });
    window.addEventListener('keydown', handler, { once: true, passive: true });
  }

  /**
   * 初始化并构建 Web Audio 空间母线、防削波压缩器、空间延迟混响与八音盒专用滤波混响链
   */
  _ensureContext() {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // 1. 柔和主母线限幅压缩器（防止多音效并发削波失真）
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(22, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.22, ctx.currentTime);
    compressor.connect(ctx.destination);
    this.compressor = compressor;

    // 2. 全局静音与主增益控制节点
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(AppState.audioMuted ? 0 : 0.82, ctx.currentTime);
    masterGain.connect(compressor);
    this.masterGain = masterGain;

    // 2b. 奶娃本尊原声专属贴耳清晰增益通道（直连 masterGain，不进延迟混响以保持干音饱满清脆）
    const voiceGainBus = ctx.createGain();
    voiceGainBus.gain.setValueAtTime(1.05, ctx.currentTime);
    voiceGainBus.connect(masterGain);
    this.voiceGainBus = voiceGainBus;

    // 3. 全局柔和空间混响发送总线（低通滤波 + 双延迟反馈环路）
    const reverbInput = ctx.createBiquadFilter();
    reverbInput.type = 'lowpass';
    reverbInput.frequency.setValueAtTime(2600, ctx.currentTime);
    reverbInput.Q.setValueAtTime(0.65, ctx.currentTime);

    const delayA = ctx.createDelay(1.0);
    delayA.delayTime.setValueAtTime(0.23, ctx.currentTime);
    const fbFilterA = ctx.createBiquadFilter();
    fbFilterA.type = 'lowpass';
    fbFilterA.frequency.setValueAtTime(1850, ctx.currentTime);
    const fbGainA = ctx.createGain();
    fbGainA.gain.setValueAtTime(0.34, ctx.currentTime);
    const wetGainA = ctx.createGain();
    wetGainA.gain.setValueAtTime(0.28, ctx.currentTime);

    reverbInput.connect(delayA);
    delayA.connect(fbFilterA);
    fbFilterA.connect(fbGainA);
    fbGainA.connect(delayA);
    delayA.connect(wetGainA);
    wetGainA.connect(masterGain);

    // 辅助早期空间反射短延迟
    const delayB = ctx.createDelay(1.0);
    delayB.delayTime.setValueAtTime(0.14, ctx.currentTime);
    const wetGainB = ctx.createGain();
    wetGainB.gain.setValueAtTime(0.16, ctx.currentTime);
    reverbInput.connect(delayB);
    delayB.connect(wetGainB);
    wetGainB.connect(masterGain);

    this.reverbSend = reverbInput;

    // 4. 水晶八音盒专属柔和低通滤波 + 独立反馈延迟混响网络
    const mbInput = ctx.createGain();
    mbInput.gain.setValueAtTime(0.85, ctx.currentTime);

    const mbLowpass = ctx.createBiquadFilter();
    mbLowpass.type = 'lowpass';
    mbLowpass.frequency.setValueAtTime(2450, ctx.currentTime);
    mbLowpass.Q.setValueAtTime(0.7, ctx.currentTime);

    const mbDry = ctx.createGain();
    mbDry.gain.setValueAtTime(0.76, ctx.currentTime);

    const mbDelay = ctx.createDelay(1.2);
    mbDelay.delayTime.setValueAtTime(0.31, ctx.currentTime);

    const mbDamp = ctx.createBiquadFilter();
    mbDamp.type = 'lowpass';
    mbDamp.frequency.setValueAtTime(1750, ctx.currentTime);

    const mbFeedback = ctx.createGain();
    mbFeedback.gain.setValueAtTime(0.38, ctx.currentTime);

    const mbWet = ctx.createGain();
    mbWet.gain.setValueAtTime(0.36, ctx.currentTime);

    mbInput.connect(mbLowpass);
    mbLowpass.connect(mbDry);
    mbDry.connect(masterGain);

    // 八音盒 DelayNode + GainNode 温暖反馈混响环路
    mbLowpass.connect(mbDelay);
    mbDelay.connect(mbDamp);
    mbDamp.connect(mbFeedback);
    mbFeedback.connect(mbDelay);
    mbDelay.connect(mbWet);
    mbWet.connect(masterGain);

    this.musicBoxBus = mbInput;

    // 5. 预生成 0.35 秒柔和粉红化白噪声缓存（用于快门幕帘与挤出机微气压声）
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.296516;
      b2 = 0.57000 * b2 + white * 1.052691;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    }
    this.noiseBuffer = buffer;

    return ctx;
  }

  /**
   * 平滑同步全局静音状态，消除开关瞬间的咔哒爆音
   * @param {boolean} muted 是否静音
   */
  _syncMuteGain(muted) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.82, now, 0.025);
  }

  /**
   * 检查当前是否可发声，并在需要时自动唤醒挂起的上下文
   */
  _preparePlayback() {
    if (AppState.audioMuted) return null;
    const ctx = this._ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  /**
   * 解锁浏览器 Web Audio 音频上下文（供首次用户点击交互调用）
   */
  unlock() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this._syncMuteGain(Boolean(AppState.audioMuted));
    this._decodeVoiceBufferIfNeeded();
    if (this.musicBoxEnabled && !AppState.audioMuted && !this.musicBoxTimer) {
      this._startMusicBoxScheduler();
    }
  }

  /**
   * 页面空闲时静默预拉取 150KB 奶娃原声 MP3 字节流，确保首次点击零网络等待
   */
  _prefetchVoiceAsset() {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    if (this.voiceLoadingPromise) return this.voiceLoadingPromise;

    this.voiceLoadingPromise = fetch('./assets/audio/naiwa-voices.mp3?v=20261209a', { cache: 'force-cache' })
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (buf) {
          this.voiceRawBytes = buf;
          if (this.ctx) {
            return this._decodeVoiceBufferIfNeeded();
          }
        }
        return null;
      })
      .catch(() => null);

    return this.voiceLoadingPromise;
  }

  /**
   * 将预拉取的 MP3 字节流解码为 Web Audio 高精度内存 AudioBuffer
   */
  async _decodeVoiceBufferIfNeeded() {
    if (this.voiceBuffer) return this.voiceBuffer;
    const ctx = this._ensureContext();
    if (!ctx) return null;

    if (!this.voiceRawBytes && this.voiceLoadingPromise) {
      await this.voiceLoadingPromise;
    }
    if (!this.voiceRawBytes || this.voiceBuffer) return this.voiceBuffer;

    try {
      // 复制一份 ArrayBuffer 防止 decodeAudioData detach 原始字节缓冲
      const cloned = this.voiceRawBytes.slice(0);
      this.voiceBuffer = await ctx.decodeAudioData(cloned);
      return this.voiceBuffer;
    } catch (_) {
      return null;
    }
  }

  /**
   * 根据物种标识与基准音高计算保留奶娃本尊声线质感的微速率系数（奶娃本尊严格锁定 1.00 原声）
   */
  _resolveVoiceRate(speciesId = 'naiwa', speciesPitch = 1.0) {
    if (!speciesId || speciesId === 'naiwa' || speciesId === 'all') {
      return 1.0;
    }
    const p = Number(speciesPitch) || 1.0;
    return Math.max(0.88, Math.min(1.14, 1.0 + (p - 1.0) * 0.22));
  }

  /**
   * 播放指定 ID 的奶娃本尊原声切片（带单声道平滑过渡防叠音与优先级抢占）
   * @param {keyof typeof NAIWA_VOICE_SPRITES} clipId 语音切片 ID
   * @param {Object} [opts]
   * @param {number} [opts.rate=1.0] 播放速率/音调（默认 1.0 原声）
   * @param {number} [opts.volume=0.92] 峰值音量
   * @param {number} [opts.priority=2] 优先级（1: 轻触微音, 2: 点按常规台词, 3: 手势与大招高光台词）
   * @param {number} [opts.cooldownMs=320] 同切片最小冷却间隔
   * @returns {string|null} 成功触发时返回对应的台词文本供气泡展示
   */
  playNaiwaClip(clipId, { rate = 1.0, volume = 0.92, priority = 2, cooldownMs = 320 } = {}) {
    if (AppState.audioMuted) return null;
    const sprite = NAIWA_VOICE_SPRITES[clipId];
    if (!sprite) return null;

    const ctx = this._preparePlayback();
    if (!ctx) return null;

    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (perfNow < (this._voiceCooldowns[clipId] || 0)) {
      return null;
    }

    // 若当前已有更高优先级台词正在播放且尚未播过 65%，则不打断大招语音
    if (this._activeVoice && perfNow < this._activeVoice.endPerfAt) {
      const remainMs = this._activeVoice.endPerfAt - perfNow;
      const totalMs = this._activeVoice.totalMs || 800;
      if (priority < this._activeVoice.priority) {
        return null;
      }
      if (priority === this._activeVoice.priority && priority === 1 && remainMs > 60) {
        return null;
      }
      if (priority === 2 && this._activeVoice.priority === 2 && totalMs - remainMs < 280) {
        return null;
      }
    }

    this._voiceCooldowns[clipId] = perfNow + cooldownMs;

    const fireBuffer = (buffer) => {
      if (!buffer || AppState.audioMuted || !this.voiceGainBus) return;
      const now = ctx.currentTime;

      // 35ms 柔和淡出上一条未播完的语音，杜绝多条人声乱叠炸麦
      if (this._activeVoice && this._activeVoice.gain && this._activeVoice.source) {
        try {
          const prevGain = this._activeVoice.gain;
          const prevSrc = this._activeVoice.source;
          prevGain.gain.cancelScheduledValues(now);
          prevGain.gain.setValueAtTime(Math.max(0.0001, prevGain.gain.value || 0.5), now);
          prevGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
          prevSrc.stop(now + 0.042);
        } catch (_) {
          // 忽略已自然结束的节点
        }
      }

      const safeRate = Math.max(0.82, Math.min(1.22, Number(rate) || 1.0));
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(safeRate, now);

      const gain = ctx.createGain();
      const peak = Math.max(0.15, Math.min(1.15, Number(volume) || 0.92));
      const playDur = sprite.duration / safeRate;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      if (playDur > 0.12) {
        gain.gain.setValueAtTime(peak, now + playDur - 0.045);
      }
      gain.gain.exponentialRampToValueAtTime(0.0001, now + playDur);

      src.connect(gain);
      gain.connect(this.voiceGainBus);

      src.start(now, sprite.start, sprite.duration);

      const voiceToken = {
        source: src,
        gain,
        priority,
        totalMs: playDur * 1000,
        endPerfAt: (typeof performance !== 'undefined' ? performance.now() : Date.now()) + playDur * 1000
      };
      this._activeVoice = voiceToken;

      src.onended = () => {
        try {
          gain.disconnect();
        } catch (_) {
          // 忽略断开异常
        }
        if (this._activeVoice === voiceToken) {
          this._activeVoice = null;
        }
      };
    };

    if (this.voiceBuffer) {
      fireBuffer(this.voiceBuffer);
    } else {
      // 首次加载若仍在解码途中，280ms 内解码完成即刻补播，确保首击必响
      const reqTs = perfNow;
      this._decodeVoiceBufferIfNeeded().then((buf) => {
        const curTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (buf && curTs - reqTs <= 380) {
          fireBuffer(buf);
        }
      });
    }

    return sprite.text;
  }

  /**
   * 点击/戳捏树上奶娃时轮换播放经典本尊台词（干巴得 / 欧啦 / 安迪 / 放马过来）并返回同步气泡文案
   */
  playTapVoice(speciesId = 'naiwa', speciesPitch = 1.0) {
    const clipId = TAP_VOICE_ROTATION[this._tapVoiceCursor % TAP_VOICE_ROTATION.length];
    this._tapVoiceCursor = (this._tapVoiceCursor + 1) % TAP_VOICE_ROTATION.length;
    const rate = this._resolveVoiceRate(speciesId, speciesPitch);
    return this.playNaiwaClip(clipId, {
      rate,
      volume: 0.94,
      priority: 2,
      cooldownMs: 360
    });
  }

  /**
   * 切换底部神态表情时的专属奶娃原声反馈
   */
  playMoodVoice(moodId) {
    if (moodId === 'happy') {
      const pick = Math.random() < 0.5 ? 'laugh_solo' : 'laugh_crowd';
      this.playNaiwaClip(pick, { priority: 3, volume: 0.92, cooldownMs: 400 });
    } else if (moodId === 'smirk') {
      this.playNaiwaClip('hora', { priority: 2, volume: 0.88, cooldownMs: 350 });
    } else if (moodId === 'zen') {
      this.playNaiwaClip('boing_pop', { priority: 2, volume: 0.82, cooldownMs: 300 });
    }
  }

  /**
   * 麦克风吹气 / 按住吹风键时的风力阶梯奶娃原声反馈：微风瑟瑟发抖，强风吹飞全场狂笑！
   */
  playWindVoice(windTarget = 0) {
    if (AppState.audioMuted) return;
    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (windTarget >= 1.15 && perfNow - this._lastWindLaughAt > 3400) {
      this._lastWindLaughAt = perfNow;
      this._lastWindTrembleAt = perfNow;
      this.playNaiwaClip('laugh_crowd', { priority: 3, volume: 0.92, cooldownMs: 2600 });
    } else if (windTarget >= 0.36 && windTarget < 1.05 && perfNow - this._lastWindTrembleAt > 2800) {
      this._lastWindTrembleAt = perfNow;
      this.playNaiwaClip('tremble', { priority: 2, volume: 0.85, cooldownMs: 2200 });
    }
  }

  /**
   * 播放软体团子受击/揉捏的 Q 弹流变音效
   * @param {number} pitch 物种音高系数（默认 1.0，如西格玛 0.76、奶豆 1.52）
   * @param {number} intensity 力度（0 ~ 1.2，默认 0.8）
   */
  playSquish(pitch = 1.0, intensity = 0.8) {
    if (AppState.audioMuted) return;
    const ctx = this._preparePlayback();
    if (!ctx) return;

    // 极短时间内高频连续划过团子群时进行温润微节流，避免声音混浊
    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (perfNow - this.lastSquishAt < 38) return;
    this.lastSquishAt = perfNow;

    const now = ctx.currentTime;
    const p = Math.max(0.55, Math.min(1.85, Number(pitch) || 1.0));
    const vol = Math.max(0.12, Math.min(1.0, Number(intensity) || 0.8)) * 0.24;

    // 1. 糯米软胶基频弹性滑音（下压微沉 -> 弹起上滑 -> 柔和归位）
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 * p, now);
    osc.frequency.exponentialRampToValueAtTime(470 * p, now + 0.065);
    osc.frequency.exponentialRampToValueAtTime(325 * p, now + 0.17);

    // 2. 轻柔三角波果冻表皮二次泛音
    const subOsc = ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(330 * p, now);
    subOsc.frequency.exponentialRampToValueAtTime(710 * p, now + 0.055);
    subOsc.frequency.exponentialRampToValueAtTime(480 * p, now + 0.14);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.01, now + 0.13);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450 * p, now);
    filter.Q.setValueAtTime(1.4, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);

    osc.connect(filter);
    subOsc.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbSend);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + 0.21);
    subOsc.stop(now + 0.16);

    osc.onended = () => {
      gain.disconnect();
      filter.disconnect();
    };
  }

  /**
   * 播放物理软体挤出机喷射新成员的清脆噗啵与星芒泛音
   * @param {number} pitch 音高倍率
   */
  playDispense(pitch = 1.0) {
    if (AppState.audioMuted) return;
    const ctx = this._preparePlayback();
    if (!ctx) return;

    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rapidScale = perfNow - this.lastDispenseAt < 85 ? 0.68 : 1.0;
    this.lastDispenseAt = perfNow;

    const now = ctx.currentTime;
    const p = Math.max(0.65, Math.min(1.7, Number(pitch) || 1.0)) * (0.96 + Math.random() * 0.08);

    // 1. 软木塞气压弹出啵声（正弦快速上挑）
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(175 * p, now);
    popOsc.frequency.exponentialRampToValueAtTime(560 * p, now + 0.075);

    popGain.gain.setValueAtTime(0.0001, now);
    popGain.gain.linearRampToValueAtTime(0.24 * rapidScale, now + 0.009);
    popGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);

    popOsc.connect(popGain);
    popGain.connect(this.masterGain);
    popOsc.start(now);
    popOsc.stop(now + 0.13);
    popOsc.onended = () => popGain.disconnect();

    // 2. 微弱柔和喷嘴气流呼吸感
    if (this.noiseBuffer) {
      const puff = ctx.createBufferSource();
      puff.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100 * p, now);
      bp.Q.setValueAtTime(1.8, now);
      const puffGain = ctx.createGain();
      puffGain.gain.setValueAtTime(0.08 * rapidScale, now);
      puffGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      puff.connect(bp);
      bp.connect(puffGain);
      puffGain.connect(this.masterGain);
      puff.start(now);
      puff.stop(now + 0.06);
      puff.onended = () => puffGain.disconnect();
    }

    // 3. 弹出后尾随一颗晶莹的星光泛音小铃声
    this._triggerBellTone(ctx, 880 * p, now + 0.042, 0.34, 0.11 * rapidScale, true);
  }

  /**
   * 播放五维空间形态切换的梦幻竖琴泛音流光琶音
   * @param {string} modeId 空间形态 ID ('tree' | 'heart' | 'scatter' | 'nebula' | 'vortex')
   */
  playModeMorph(modeId) {
    if (AppState.audioMuted) return;
    const ctx = this._preparePlayback();
    if (!ctx) return;

    const notes = MODE_ARPEGGIOS[modeId] || MODE_ARPEGGIOS.tree;
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.058;
      this._triggerBellTone(ctx, freq, start, 0.85, 0.13, true);
    });
  }

  /**
   * 播放围炉聚会 12 席位齐齐举杯干杯的水晶碰杯与鎏金风铃欢庆音效
   */
  playToastChime() {
    if (AppState.audioMuted) return;
    const ctx = this._preparePlayback();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. 双杯轻碰的非整数泛音水晶玻璃清鸣（模拟精致小瓷杯/玻璃杯清脆碰击）
    const clinkBases = [1318.51, 1567.98]; // E6 & G6
    clinkBases.forEach((base, idx) => {
      const t0 = now + idx * 0.032;
      [1, 2.31, 3.84].forEach((ratio, partialIdx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * ratio, t0);

        const amp = (0.14 / (partialIdx + 1)) * (idx === 1 ? 1.1 : 0.9);
        const dur = 0.55 / (partialIdx * 0.7 + 1);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(amp, t0 + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);

        osc.connect(gain);
        gain.connect(this.masterGain);
        gain.connect(this.reverbSend);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
        osc.onended = () => gain.disconnect();
      });
    });

    // 2. 紧随其后的温暖鎏金欢庆风铃上行微琶音
    const sparkleChord = [523.25, 659.25, 783.99, 987.77, 1046.50];
    sparkleChord.forEach((freq, i) => {
      this._triggerBellTone(ctx, freq, now + 0.08 + i * 0.048, 0.78, 0.105, true);
    });
  }

  /**
   * 播放谐波律动 / 星爆释放的宽广温暖空间大九和弦涟漪
   */
  playWaveChord() {
    if (AppState.audioMuted) return;
    const ctx = this._preparePlayback();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Cmaj9 剧场立体声织体：温暖低音垫底 + 中高频晶莹钟琴泛音依次绽放
    const chord = [130.81, 196.00, 293.66, 329.63, 392.00, 493.88, 587.33];

    chord.forEach((freq, idx) => {
      const t0 = now + idx * 0.032;
      const isBass = idx < 2;
      const dur = isBass ? 1.45 : 1.25;
      const peak = isBass ? 0.14 : 0.105;

      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = isBass ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq * (isBass ? 1.003 : 2.0), t0);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(isBass ? 0.45 : 0.18, t0);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isBass ? 900 : 2400, t0);
      filter.frequency.exponentialRampToValueAtTime(isBass ? 420 : 1200, t0 + dur);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + (isBass ? 0.06 : 0.025));
      gain.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);

      osc.connect(filter);
      sub.connect(subGain);
      subGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbSend);

      osc.start(t0);
      sub.start(t0);
      osc.stop(t0 + dur + 0.03);
      sub.stop(t0 + dur + 0.03);
      osc.onended = () => {
        gain.disconnect();
        filter.disconnect();
      };
    });
  }

  /**
   * 播放隔空魔法手势识别成功确认音
   * @param {string} gestureType 手势类型标识
   */
  playGestureConfirm(gestureType = 'DEFAULT') {
    if (AppState.audioMuted) return;
    const ctx = this._preparePlayback();
    if (!ctx) return;

    const now = ctx.currentTime;
    let notes = [659.25, 987.77]; // 默认清脆五度双音 E5 -> B5

    if (gestureType === 'THUMB_SPAWN') {
      notes = [587.33, 783.99, 1174.66]; // 欢快三连召唤音 D5 -> G5 -> D6
      this.playNaiwaClip('charge_call', { priority: 3, volume: 0.96, cooldownMs: 450 });
    } else if (gestureType === 'OK_SNAPSHOT') {
      notes = [523.25, 659.25, 1046.50]; // 浪漫心阵确认音 C5 -> E5 -> C6
      this.playNaiwaClip('andy', { priority: 3, volume: 0.90, cooldownMs: 600 });
    } else if (gestureType === 'VICTORY_MORPH') {
      notes = [587.33, 880.00];          // D5 -> A5
      this.playNaiwaClip('shout_kachi', { priority: 3, volume: 0.90, cooldownMs: 550 });
    } else if (gestureType === 'FIST_BURST') {
      notes = [392.00, 587.33, 783.99];  // G4 -> D5 -> G5
      this.playNaiwaClip('charge_call', { priority: 3, volume: 0.96, cooldownMs: 500 });
    } else if (gestureType === 'ROCK_DISCO') {
      this.playNaiwaClip('laugh_crowd', { priority: 3, volume: 0.94, cooldownMs: 700 });
    } else if (gestureType === 'SHAKA_GATHER') {
      this.playNaiwaClip('laugh_solo', { priority: 3, volume: 0.92, cooldownMs: 700 });
    } else if (gestureType === 'POINT_FUSE') {
      this.playNaiwaClip('ganbatte', { priority: 3, volume: 0.92, cooldownMs: 600 });
    } else if (gestureType === 'PINCH_DRAG') {
      this.playNaiwaClip('hora', { priority: 2, volume: 0.88, cooldownMs: 650 });
    }

    notes.forEach((freq, idx) => {
      this._triggerBellTone(ctx, freq, now + idx * 0.052, 0.48, 0.13, true);
    });
  }

  /**
   * 播放复古精密拍立得双幕帘机械快门与显影微光音效
   */
  playShutter() {
    if (AppState.audioMuted) return;
    const ctx = this._preparePlayback();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. 双幕帘清脆机械咔嚓（前帘 t=0，后帘 t=0.046s）
    [0, 0.046].forEach((offset, idx) => {
      const t0 = now + offset;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(idx === 0 ? 1850 : 2550, t0);
        filter.Q.setValueAtTime(2.2, t0);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.34 : 0.28, t0 + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.028);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start(t0);
        src.stop(t0 + 0.032);
        src.onended = () => gain.disconnect();
      }

      // 机械反光板低频微顿体感
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(idx === 0 ? 165 : 210, t0);
      thud.frequency.exponentialRampToValueAtTime(58, t0 + 0.028);

      thudGain.gain.setValueAtTime(0.18, t0);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.03);

      thud.connect(thudGain);
      thudGain.connect(this.masterGain);
      thud.start(t0);
      thud.stop(t0 + 0.034);
      thud.onended = () => thudGain.disconnect();
    });

    // 2. 拍立得相纸显影柔光双音微鸣
    this._triggerBellTone(ctx, 783.99, now + 0.09, 0.42, 0.085, true);
    this._triggerBellTone(ctx, 1174.66, now + 0.14, 0.55, 0.095, true);
  }

  /**
   * 开启或关闭水晶八音盒 16 拍冬夜治愈循环旋律
   * @param {boolean} enabled 是否启用八音盒
   */
  setMusicBox(enabled) {
    this.musicBoxEnabled = Boolean(enabled);

    if (!this.musicBoxEnabled || AppState.audioMuted) {
      this._stopMusicBoxScheduler();
      return;
    }

    const ctx = this._preparePlayback();
    if (!ctx) return;

    if (this.musicBoxBus) {
      const now = ctx.currentTime;
      this.musicBoxBus.gain.cancelScheduledValues(now);
      this.musicBoxBus.gain.setTargetAtTime(0.85, now, 0.06);
    }

    if (!this.musicBoxTimer) {
      this._startMusicBoxScheduler();
    }
  }

  /**
   * 启动高精度前瞻八音盒旋律循环调度器
   */
  _startMusicBoxScheduler() {
    if (this.musicBoxTimer) {
      clearInterval(this.musicBoxTimer);
      this.musicBoxTimer = null;
    }
    const ctx = this._ensureContext();
    if (!ctx) return;

    this.nextNoteTime = ctx.currentTime + 0.06;

    const tick = () => {
      if (!this.musicBoxEnabled || AppState.audioMuted || !this.ctx) {
        this._stopMusicBoxScheduler();
        return;
      }
      if (this.ctx.state === 'suspended') {
        return;
      }

      const now = this.ctx.currentTime;
      // 后台标签页恢复时的防连发时间校准
      if (this.nextNoteTime < now - 0.25) {
        this.nextNoteTime = now + 0.04;
      }

      // 随流变学 Tempo 滑块（10~100）温和调节八音盒呼吸步速（约 0.34s ~ 0.52s / 拍）
      const tempoNorm = Math.max(0.1, Math.min(1.0, (Number(AppState.tempo) || 72) / 100));
      const beatDuration = 0.52 - tempoNorm * 0.17;

      // 提前 160ms 将落入时间窗的八音盒音符精确排入 Web Audio 硬件时钟
      while (this.nextNoteTime < now + 0.16) {
        const beat = WINTER_MUSIC_BOX_SCORE[this.musicBoxStep % WINTER_MUSIC_BOX_SCORE.length];
        this._scheduleMusicBoxBeat(this.ctx, beat, this.nextNoteTime);
        this.nextNoteTime += beatDuration;
        this.musicBoxStep = (this.musicBoxStep + 1) % WINTER_MUSIC_BOX_SCORE.length;
      }
    };

    tick();
    this.musicBoxTimer = setInterval(tick, 75);
  }

  /**
   * 停止八音盒循环调度并柔和淡出残响
   */
  _stopMusicBoxScheduler() {
    if (this.musicBoxTimer) {
      clearInterval(this.musicBoxTimer);
      this.musicBoxTimer = null;
    }
    if (this.ctx && this.musicBoxBus) {
      const now = this.ctx.currentTime;
      this.musicBoxBus.gain.cancelScheduledValues(now);
      this.musicBoxBus.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  /**
   * 合成单拍水晶八音盒双声部音色（正弦木箱共鸣基音 + 三角波八度泛音 + 银梳齿拨弦瞬态泛音）
   * @param {AudioContext} ctx 音频上下文
   * @param {{ melody: number, bass: number|null, accent: number }} beat 乐谱单拍数据
   * @param {number} time 精确硬件触发时刻
   */
  _scheduleMusicBoxBeat(ctx, beat, time) {
    if (!this.musicBoxBus) return;

    // 主旋律高音银齿发声
    if (beat.melody) {
      this._triggerMusicBoxTine(ctx, beat.melody, time, 1.45, 0.135 * (beat.accent || 0.9), true);
    }

    // 温暖分解和弦低音伴奏（错开 14ms 微琶音感，宛如手工八音盒双齿轻拨）
    if (beat.bass) {
      this._triggerMusicBoxTine(ctx, beat.bass, time + 0.014, 1.85, 0.095, false);
    }
  }

  /**
   * 触发单根水晶八音盒音梳齿泛音包络，送入专属低通滤波与延迟混响总线
   */
  _triggerMusicBoxTine(ctx, freq, startTime, duration, peakGain, withSparkle = true) {
    if (!this.musicBoxBus) return;

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, startTime);
    voiceGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.007);
    voiceGain.gain.exponentialRampToValueAtTime(peakGain * 0.26, startTime + 0.24);
    voiceGain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    // 1. 正弦波温润基音
    const sineOsc = ctx.createOscillator();
    sineOsc.type = 'sine';
    sineOsc.frequency.setValueAtTime(freq, startTime);
    sineOsc.connect(voiceGain);

    // 2. 三角波柔和二次八度泛音（赋予水晶清透感）
    const triOsc = ctx.createOscillator();
    const triGain = ctx.createGain();
    triOsc.type = 'triangle';
    triOsc.frequency.setValueAtTime(freq * 2.0, startTime);
    triGain.gain.setValueAtTime(0.20, startTime);
    triGain.gain.exponentialRampToValueAtTime(0.01, startTime + duration * 0.45);
    triOsc.connect(triGain);
    triGain.connect(voiceGain);

    // 3. 极短促高次非整数泛音（还原八音盒金属银齿拨动瞬间的晶莹颗粒感）
    let tineOsc = null;
    if (withSparkle && freq < 1600) {
      tineOsc = ctx.createOscillator();
      const tineGain = ctx.createGain();
      tineOsc.type = 'sine';
      tineOsc.frequency.setValueAtTime(freq * 4.03, startTime);
      tineGain.gain.setValueAtTime(0.11, startTime);
      tineGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.065);
      tineOsc.connect(tineGain);
      tineGain.connect(voiceGain);
    }

    voiceGain.connect(this.musicBoxBus);

    sineOsc.start(startTime);
    triOsc.start(startTime);
    if (tineOsc) {
      tineOsc.start(startTime);
      tineOsc.stop(startTime + 0.075);
    }
    sineOsc.stop(startTime + duration + 0.02);
    triOsc.stop(startTime + duration * 0.5 + 0.02);

    sineOsc.onended = () => {
      voiceGain.disconnect();
    };
  }

  /**
   * 通用清透水晶钟琴单音合成器（供形态切换、干杯风铃、手势确认复用）
   */
  _triggerBellTone(ctx, freq, startTime, duration, peakGain, sendReverb = true) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4800, freq * 3.6), startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0006, startTime + duration);

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, startTime);

    const oscHarm = ctx.createOscillator();
    const harmGain = ctx.createGain();
    oscHarm.type = 'triangle';
    oscHarm.frequency.setValueAtTime(freq * 2.0, startTime);
    harmGain.gain.setValueAtTime(0.22, startTime);
    harmGain.gain.exponentialRampToValueAtTime(0.008, startTime + duration * 0.5);

    oscMain.connect(filter);
    oscHarm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    if (sendReverb && this.reverbSend) {
      gain.connect(this.reverbSend);
    }

    oscMain.start(startTime);
    oscHarm.start(startTime);
    oscMain.stop(startTime + duration + 0.02);
    oscHarm.stop(startTime + duration * 0.55 + 0.02);

    oscMain.onended = () => {
      gain.disconnect();
      filter.disconnect();
    };
  }
}
