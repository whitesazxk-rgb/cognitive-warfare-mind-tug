(function (root) {
  'use strict';

  const MUTE_STORAGE_KEY = 'mindtug_sfx_muted_v1';
  const BGM_STORAGE_KEY = 'mindtug_bgm_enabled_v1';

  // 三首原創無版權台灣選舉造勢風格戰歌（純 Web Audio 合成循環）
  const BGM_TRACKS = [
    {
      name: '🇹🇼 熱血造勢進行曲',
      bpm: 128,
      // 台灣五聲音階 C-D-E-G-A 高昂進軍旋律
      melody: [523.25, 523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 0],
      bass: [130.81, 130.81, 164.81, 196.0, 220.0, 196.0, 164.81, 146.83]
    },
    {
      name: '🎸 選前之夜搖滾戰歌',
      bpm: 136,
      melody: [440, 0, 523.25, 587.33, 659.25, 659.25, 783.99, 659.25, 587.33, 523.25, 440, 523.25, 587.33, 440, 392, 440],
      bass: [110, 110, 130.81, 146.83, 164.81, 164.81, 146.83, 130.81]
    },
    {
      name: '🏮 鄉親搏感情進行曲',
      bpm: 118,
      melody: [587.33, 659.25, 783.99, 783.99, 880, 783.99, 659.25, 587.33, 440, 587.33, 659.25, 587.33, 523.25, 440, 392, 0],
      bass: [146.83, 196.0, 146.83, 196.0, 220.0, 196.0, 146.83, 130.81]
    }
  ];

  class SfxManager {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.muted = this._loadFlag(MUTE_STORAGE_KEY, false);
      this.bgmEnabled = this._loadFlag(BGM_STORAGE_KEY, true);
      this.bgmIdx = 0;
      this.bgmTimer = null;
      this.bgmStep = 0;
    }

    _loadFlag(key, defaultVal) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return defaultVal;
        return raw === '1';
      } catch (_) {
        return defaultVal;
      }
    }

    isMuted() {
      return this.muted;
    }

    setMuted(val) {
      this.muted = !!val;
      try {
        localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
      } catch (_) {}
      if (this.muted) this.stopBgm();
      else if (this.bgmEnabled) this.startBgm();
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    isBgmEnabled() {
      return this.bgmEnabled;
    }

    getBgmName() {
      return BGM_TRACKS[this.bgmIdx].name;
    }

    toggleBgm() {
      this.bgmEnabled = !this.bgmEnabled;
      try {
        localStorage.setItem(BGM_STORAGE_KEY, this.bgmEnabled ? '1' : '0');
      } catch (_) {}
      if (this.bgmEnabled && !this.muted) {
        this.unlock();
        this.startBgm();
      } else {
        this.stopBgm();
      }
      return this.bgmEnabled;
    }

    nextBgm() {
      this.bgmIdx = (this.bgmIdx + 1) % BGM_TRACKS.length;
      this.bgmStep = 0;
      if (!this.bgmEnabled) {
        this.bgmEnabled = true;
        try { localStorage.setItem(BGM_STORAGE_KEY, '1'); } catch (_) {}
      }
      if (!this.muted) {
        this.unlock();
        this.startBgm();
      }
      return this.getBgmName();
    }

    _ensureCtx() {
      if (this.muted || typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        try {
          this.ctx = new AudioCtx();
        } catch (_) {
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _ensureNoiseBuffer(ctx) {
      if (this.noiseBuf) return this.noiseBuf;
      const sampleRate = ctx.sampleRate || 44100;
      const buf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
      return buf;
    }

    unlock() {
      const ctx = this._ensureCtx();
      if (ctx && this.bgmEnabled && !this.bgmTimer) {
        this.startBgm();
      }
    }

    startBgm() {
      if (this.muted || !this.bgmEnabled) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      if (this.bgmTimer) return;

      const tick = () => {
        if (this.muted || !this.bgmEnabled || !this.ctx) {
          this.stopBgm();
          return;
        }
        const track = BGM_TRACKS[this.bgmIdx];
        const note = track.melody[this.bgmStep % track.melody.length];
        const bassNote = track.bass[Math.floor(this.bgmStep / 2) % track.bass.length];

        if (note > 0) {
          this._tone(note, 'triangle', 0.2, 0.028, 0);
        }
        if (this.bgmStep % 2 === 0 && bassNote > 0) {
          this._tone(bassNote, 'sine', 0.28, 0.036, 0);
        }
        // 熱血造勢大鼓節拍
        if (this.bgmStep % 4 === 0) {
          this._tone(110, 'sine', 0.14, 0.045, 0, 48);
        } else if (this.bgmStep % 4 === 2) {
          this._noiseBurst(800, 'bandpass', 0.07, 0.018, 0);
        }
        this.bgmStep++;
      };

      const stepMs = Math.round((60 / BGM_TRACKS[this.bgmIdx].bpm / 2) * 1000);
      tick();
      this.bgmTimer = setInterval(tick, stepMs);
    }

    stopBgm() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    _tone(freq, type, duration, gainVal, delaySec, slideFreq) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + (delaySec || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal || 0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noiseBurst(centerFreq, filterType, duration, gainVal, delaySec) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const buf = this._ensureNoiseBuffer(ctx);
      const now = ctx.currentTime + (delaySec || 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType || 'bandpass';
      filter.frequency.setValueAtTime(centerFreq || 900, now);
      filter.Q.setValueAtTime(1.4, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal || 0.06, now + Math.min(0.08, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.05);
    }

    hover() {
      this._tone(540, 'triangle', 0.045, 0.025, 0, 720);
    }

    drawCard() {
      this._noiseBurst(1600, 'highpass', 0.07, 0.025, 0);
      this._tone(640, 'sine', 0.08, 0.03, 0, 920);
    }

    cardPlay(side) {
      if (side === 'manipulator') {
        this._tone(240, 'sawtooth', 0.14, 0.065, 0, 150);
        this._tone(360, 'triangle', 0.16, 0.055, 0.04, 520);
      } else {
        this._tone(440, 'triangle', 0.12, 0.07, 0, 660);
        this._tone(660, 'sine', 0.18, 0.06, 0.05, 880);
      }
    }

    opponentCardPlay(side) {
      // 對手出牌時額外提示音，確保雙方出牌都有清楚音效感知
      if (side === 'manipulator') {
        this._tone(195, 'sawtooth', 0.18, 0.075, 0, 115);
        this._tone(310, 'square', 0.12, 0.035, 0.05, 220);
      } else {
        this._tone(523.25, 'triangle', 0.15, 0.07, 0, 698);
        this._tone(783.99, 'sine', 0.18, 0.055, 0.06);
      }
    }

    combo(level) {
      const lv = Math.max(1, Math.min(6, level || 2));
      const base = 440 * Math.pow(1.08, lv - 1);
      this._tone(base, 'triangle', 0.16, 0.085, 0);
      this._tone(base * 1.25, 'triangle', 0.18, 0.085, 0.07);
      this._tone(base * 1.5, 'sine', 0.28, 0.1, 0.14);
    }

    hypnosis() {
      this._tone(310, 'sine', 0.42, 0.07, 0, 185);
      this._tone(317, 'sine', 0.42, 0.065, 0.03, 192);
      this._tone(480, 'triangle', 0.22, 0.04, 0.14, 240);
    }

    shieldCounter() {
      this._tone(784, 'sine', 0.26, 0.085, 0, 1046);
      this._tone(1174, 'triangle', 0.32, 0.075, 0.06);
    }

    rally() {
      this.rallyCrowd();
    }

    rallyCrowd() {
      // 台灣選舉造勢音場：群眾歡呼浪聲 ＋ 造勢汽笛喇叭「叭～叭叭！」 ＋ 戰鼓
      this._noiseBurst(750, 'bandpass', 1.25, 0.07, 0);
      this._noiseBurst(1450, 'bandpass', 1.1, 0.045, 0.08);
      // 造勢汽笛雙音銅管
      this._tone(466.16, 'sawtooth', 0.16, 0.055, 0.02);
      this._tone(587.33, 'sawtooth', 0.16, 0.055, 0.02);
      this._tone(466.16, 'sawtooth', 0.14, 0.055, 0.24);
      this._tone(587.33, 'sawtooth', 0.14, 0.055, 0.24);
      this._tone(698.46, 'sawtooth', 0.42, 0.065, 0.44);
      this._tone(932.33, 'triangle', 0.42, 0.065, 0.44);
      // 大鼓連擊
      this._tone(125, 'sine', 0.22, 0.11, 0, 52);
      this._tone(125, 'sine', 0.22, 0.11, 0.44, 52);
    }

    crowdArgue() {
      this._noiseBurst(950, 'bandpass', 0.55, 0.05, 0);
      this._noiseBurst(1700, 'bandpass', 0.45, 0.04, 0.18);
    }

    bribeCoins() {
      // 賄選撒金幣清脆音效
      [1850, 2350, 2800, 3520].forEach((f, idx) => {
        this._tone(f, 'sine', 0.16, 0.065, idx * 0.065, f * 1.12);
      });
    }

    mudSlap() {
      // 人身攻擊潑泥打臉音效
      this._noiseBurst(600, 'lowpass', 0.18, 0.1, 0);
      this._tone(185, 'sawtooth', 0.22, 0.09, 0.01, 58);
    }

    gavelStrike() {
      // 立法院議事槌重擊「砰！砰！」
      this._tone(290, 'triangle', 0.13, 0.12, 0, 95);
      this._noiseBurst(450, 'lowpass', 0.09, 0.07, 0);
      this._tone(290, 'triangle', 0.15, 0.12, 0.22, 95);
      this._noiseBurst(450, 'lowpass', 0.1, 0.07, 0.22);
    }

    policeSiren() {
      // 行政院檢調逮捕警笛聲
      this._tone(680, 'triangle', 0.22, 0.065, 0, 960);
      this._tone(960, 'triangle', 0.22, 0.065, 0.22, 680);
      this._tone(680, 'triangle', 0.22, 0.06, 0.44, 960);
    }

    polarization() {
      this.crowdArgue();
      this._tone(135, 'sawtooth', 0.28, 0.085, 0, 82);
      this._tone(215, 'square', 0.16, 0.045, 0.06, 145);
    }

    explosion() {
      this._noiseBurst(380, 'lowpass', 0.35, 0.1, 0);
      this._tone(120, 'sawtooth', 0.35, 0.11, 0, 42);
      this._tone(90, 'square', 0.28, 0.075, 0.03, 36);
    }

    newsBanner() {
      this._tone(587.33, 'triangle', 0.14, 0.075, 0);
      this._tone(880, 'sine', 0.28, 0.085, 0.1);
    }

    victory(won) {
      this.stopBgm();
      if (won) {
        this._noiseBurst(900, 'bandpass', 0.9, 0.05, 0.1);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this._tone(f, 'triangle', 0.28, 0.09, idx * 0.11);
        });
      } else {
        [392, 349.23, 311.13, 261.63].forEach((f, idx) => {
          this._tone(f, 'sawtooth', 0.32, 0.065, idx * 0.13);
        });
      }
    }
  }

  root.MindTug = root.MindTug || {};
  root.MindTug.Sfx = new SfxManager();
})(typeof window !== 'undefined' ? window : globalThis);
