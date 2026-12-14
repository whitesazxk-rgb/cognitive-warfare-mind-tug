(function (root) {
  'use strict';

  const MUTE_STORAGE_KEY = 'mindtug_sfx_muted_v1';

  class SfxManager {
    constructor() {
      this.ctx = null;
      this.muted = this._loadMuted();
    }

    _loadMuted() {
      try {
        return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      } catch (_) {
        return false;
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
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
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

    unlock() {
      this._ensureCtx();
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

    hover() {
      this._tone(540, 'triangle', 0.045, 0.025, 0, 720);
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
      this._tone(392, 'triangle', 0.18, 0.08, 0);
      this._tone(493.88, 'triangle', 0.18, 0.08, 0.08);
      this._tone(587.33, 'triangle', 0.24, 0.09, 0.16);
      this._tone(783.99, 'sine', 0.36, 0.1, 0.24);
    }

    polarization() {
      this._tone(135, 'sawtooth', 0.28, 0.085, 0, 82);
      this._tone(215, 'square', 0.16, 0.045, 0.06, 145);
    }

    explosion() {
      this._tone(120, 'sawtooth', 0.35, 0.11, 0, 42);
      this._tone(90, 'square', 0.28, 0.075, 0.03, 36);
    }

    newsBanner() {
      this._tone(587.33, 'triangle', 0.14, 0.075, 0);
      this._tone(880, 'sine', 0.28, 0.085, 0.1);
    }

    victory(won) {
      if (won) {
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
