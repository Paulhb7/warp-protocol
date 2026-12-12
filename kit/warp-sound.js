// The Warp · the sound of going through a ring, synthesised (no file, nothing to license).
// Three styles (STYLES), none with glassy notes; the crossing is at `IMPACT` seconds.
//   import { warpSound } from "./warp-sound.js";
//   warpSound.unlock();          // on any first click or key (browsers need a gesture for sound)
//   warpSound.play();            // when the ring opens; leave the page about IMPACT + 0.5 s later
export const IMPACT = 0.95;

function impulse(ctx, seconds = 3.2, decay = 2.6) {
  const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
  }
  return buf;
}
function noise(ctx, seconds) {
  const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; return src;
}

/** The ring's sound, in one of a few styles (no glassy notes in any of them). */
export const STYLES = ["convergence", "breath", "deep", "drop"];
export let STYLE = "convergence";
export function setStyle(style) { if (STYLES.includes(style)) STYLE = style; }

function bus(ctx, volume) {
  const out = ctx.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 3;
  const master = ctx.createGain(); master.gain.value = volume; out.connect(master).connect(ctx.destination);
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 2.6, 3); const wet = ctx.createGain(); wet.gain.value = 0.35; verb.connect(wet).connect(out);
  return { out, verb };
}

/** Builds the sound on any audio context (live or offline), starting at `at`; returns the crossing time. */
export function renderWarp(ctx, at = ctx.currentTime, volume = 0.9, style = STYLE) {
  const T = at, hit = T + IMPACT, { out, verb } = bus(ctx, volume);
  const send = (node, dry = 1, rev = 0.3) => { const g = ctx.createGain(); g.gain.value = dry; node.connect(g).connect(out); const r = ctx.createGain(); r.gain.value = rev; node.connect(r).connect(verb); };
  if (style === "convergence") {
    // The breath, with an echo of the Warp's track: the dark A minor ninth of its pad blooms as you
    // cross, and its tribal skins answer, three against four, into the reverb.
    renderWarp(ctx, T, volume * 0.85, "breath");
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2;
    lp.frequency.setValueAtTime(380, hit - 0.1); lp.frequency.exponentialRampToValueAtTime(1500, hit + 0.5); lp.frequency.exponentialRampToValueAtTime(420, hit + 2.4);
    const pad = ctx.createGain(); pad.gain.setValueAtTime(0.0001, hit - 0.15); pad.gain.exponentialRampToValueAtTime(0.16, hit + 0.35); pad.gain.exponentialRampToValueAtTime(0.0001, hit + 2.6);
    lp.connect(pad); send(pad, 0.8, 0.7);
    for (const [midi, det] of [[45, -7], [52, 5], [55, -4], [59, 8], [60, -9], [64, 6]]) {
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12); o.detune.value = det;
      o.connect(lp); o.start(hit - 0.15); o.stop(hit + 2.7);
    }
    const S = 60 / 122 / 4;   // a sixteenth of Convergence
    [[196, -0.55], [147, 0.35], [110, -0.1], [165, 0.6]].forEach(([f0, panv], i) => {
      const at = hit + 0.05 + i * 3 * S, o = ctx.createOscillator(), g = ctx.createGain(), pn = ctx.createStereoPanner();
      o.frequency.setValueAtTime(f0 * 1.6, at); o.frequency.exponentialRampToValueAtTime(f0, at + 0.04);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.32 * (1 - i * 0.18), at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      pn.pan.value = panv; o.connect(g).connect(pn); send(pn, 0.8, 0.5); o.start(at); o.stop(at + 0.32);
    });
    return hit;
  }
  if (style === "breath") {
    // A long breath of air that rises and turns across you, then a soft low push as you go through.
    const air = noise(ctx, IMPACT + 1.4), lp = ctx.createBiquadFilter(), g = ctx.createGain(), pan = ctx.createStereoPanner();
    lp.type = "lowpass"; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(220, T); lp.frequency.exponentialRampToValueAtTime(2600, hit); lp.frequency.exponentialRampToValueAtTime(260, hit + 1.2);
    g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.5, hit); g.gain.exponentialRampToValueAtTime(0.0001, hit + 1.25);
    pan.pan.setValueAtTime(-0.7, T); pan.pan.linearRampToValueAtTime(0.7, hit + 0.6);
    air.connect(lp).connect(g).connect(pan); send(pan, 1, 0.4); air.start(T); air.stop(hit + 1.4);
    const sub = ctx.createOscillator(), sg = ctx.createGain(); sub.frequency.setValueAtTime(70, hit); sub.frequency.exponentialRampToValueAtTime(38, hit + 0.8);
    sg.gain.setValueAtTime(0.0001, hit - 0.05); sg.gain.exponentialRampToValueAtTime(0.55, hit + 0.06); sg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.9);
    sub.connect(sg); send(sg, 1, 0.1); sub.start(hit - 0.05); sub.stop(hit + 1);
  } else if (style === "deep") {
    // A low chord swelling like something vast approaching, cut at the crossing by a deep boom.
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(300, T); lp.frequency.exponentialRampToValueAtTime(1400, hit); lp.frequency.exponentialRampToValueAtTime(200, hit + 1.6);
    const sw = ctx.createGain(); sw.gain.setValueAtTime(0.0001, T); sw.gain.exponentialRampToValueAtTime(0.32, hit - 0.02); sw.gain.exponentialRampToValueAtTime(0.0001, hit + 1.6);
    lp.connect(sw); send(sw, 1, 0.5);
    for (const [f, d] of [[55, 0], [82.4, 6], [110, -5], [164.8, 4]]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(T); o.stop(hit + 1.7); }
    const boom = ctx.createOscillator(), bg = ctx.createGain(); boom.frequency.setValueAtTime(95, hit); boom.frequency.exponentialRampToValueAtTime(28, hit + 1.2);
    bg.gain.setValueAtTime(0.0001, hit); bg.gain.exponentialRampToValueAtTime(0.9, hit + 0.015); bg.gain.exponentialRampToValueAtTime(0.0001, hit + 1.4);
    boom.connect(bg); send(bg, 1, 0.25); boom.start(hit); boom.stop(hit + 1.5);
  } else {
    // A tape stop: everything falls in pitch into the ring and lands in a dull thud.
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(3000, T); lp.frequency.exponentialRampToValueAtTime(240, hit);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.3, T + 0.15); g.gain.setValueAtTime(0.3, hit - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, hit + 0.05);
    lp.connect(g); send(g, 1, 0.3);
    for (const [f, type] of [[440, "sawtooth"], [330, "square"], [220, "sawtooth"]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T); o.frequency.exponentialRampToValueAtTime(f / 9, hit);
      const og = ctx.createGain(); og.gain.value = type === "square" ? 0.25 : 0.4; o.connect(og).connect(lp); o.start(T); o.stop(hit + 0.1);
    }
    const thud = noise(ctx, 0.3), tl = ctx.createBiquadFilter(), tg = ctx.createGain(); tl.type = "lowpass"; tl.frequency.value = 180;
    tg.gain.setValueAtTime(0.9, hit); tg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.28); thud.connect(tl).connect(tg); send(tg, 1, 0.3); thud.start(hit); thud.stop(hit + 0.3);
    const sub = ctx.createOscillator(), sg = ctx.createGain(); sub.frequency.setValueAtTime(60, hit); sub.frequency.exponentialRampToValueAtTime(30, hit + 0.7);
    sg.gain.setValueAtTime(0.7, hit); sg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.8); sub.connect(sg); send(sg, 1, 0.1); sub.start(hit); sub.stop(hit + 0.85);
  }
  return hit;
}

let ctx = null;
export const warpSound = {
  /** Call on a user gesture; afterwards play() is allowed. Safe to call many times. */
  unlock() {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
    } catch {}
  },
  /** Plays the ring sound now; returns the seconds until the crossing (or 0 if sound is off). */
  play(volume = 0.9) {
    try {
      this.unlock();
      if (!ctx || ctx.state !== "running") return 0;
      renderWarp(ctx, ctx.currentTime + 0.02, volume);
      return IMPACT;
    } catch { return 0; }
  },
};
