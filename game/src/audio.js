// Sky Courier — small synthesized sounds, no audio files. A low engine hum that
// follows the throttle, a two-note chime for a ring, a thud for a crash and a
// short fanfare for a landing. Everything is guarded: with no audio device
// (headless runs, muted tabs) the game must never throw.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, start, duration, type, volume) {
    if (muted || !ensure()) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, ctx.currentTime + start);
      gain.gain.linearRampToValueAtTime(volume || 0.16, ctx.currentTime + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration + 0.05);
    } catch {
      // Sound is garnish; a failure here never stops the game.
    }
  }

  return {
    unlock,
    setMuted(value) {
      muted = value;
      if (engineGain) engineGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    engine(throttle, flying) {
      if (muted || !ctx || !engineOsc) return;
      try {
        const target = flying ? 0.02 + throttle * 0.05 : 0;
        engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
        engineOsc.frequency.setTargetAtTime(48 + throttle * 55, ctx.currentTime, 0.1);
      } catch {
        // Ignore.
      }
    },
    ring() {
      tone(880, 0, 0.18, 'sine', 0.18);
      tone(1318, 0.09, 0.28, 'sine', 0.16);
    },
    missed() {
      tone(220, 0, 0.3, 'triangle', 0.14);
    },
    crash() {
      tone(90, 0, 0.4, 'sawtooth', 0.2);
      tone(55, 0.05, 0.5, 'sine', 0.2);
    },
    land() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, i * 0.12, 0.3, 'triangle', 0.16));
    },
    click() {
      tone(660, 0, 0.07, 'sine', 0.1);
    },
  };
}
