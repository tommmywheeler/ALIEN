// The opening scene: you wake in the wreck, then haul the door open by hand. Also makes all sound effects.
import { rig } from './cabin.js';

export const S = { opening: null };
export function makeOpening({ $, craft, me, keys, hint, held }) {
  const clamp = x => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
  const READY = 3.7, HAUL = 5.4, STEP = 2.5, SILL = 1.17;       // seconds awake before you can act, holding, walking out; metres to the sill
  const still = matchMedia('(prefers-reduced-motion: reduce)'), view = $('view');
  const glare = document.createElement('div'); glare.style.cssText = 'position:fixed;inset:0;pointer-events:none;mix-blend-mode:screen;display:none'; view.after(glare);

  /* ---- what the player sees over the picture: eyelids, blur, glare ---- */
  const lids = v => { $('eye').hidden = v >= .999; $('eye').style.height = v * 172 + '%'; };
  const blur = b => { const f = b > .15 ? `blur(${b.toFixed(1)}px)` : ''; if (view.style.filter !== f) view.style.filter = f; };
  const shine = (a, x) => { glare.style.display = a > .01 ? '' : 'none'; if (a > .01) glare.style.background = `radial-gradient(ellipse ${50 + a * 60}% ${70 + a * 60}% at ${x}% 45%, rgba(255,246,226,${Math.min(1, a * 1.15)}) 0%, rgba(255,205,170,${a * .8}) 45%, rgba(255,150,150,${a * .35}) 100%)`; };

  function startOpening() {
    S.opening = { t: 0, p: 0, out: 0, sx: 0, sz: 0, drop: 0, px: 0, py: 0, roll: 0, jolt: 0, beep: 1, calm: still.matches, strain: 0, on: 0 };
    me.p.set(craft.eye[0], craft.floor, craft.eye[1]); me.v.set(0, 0, 0); me.yaw = me.pit = 0; craft.uAlarm.value = 1; craft.set(0, 0); rig.calm(still.matches); rig.pose({}); rig.bolts(0); lids(0); shine(0, 50);
    document.body.classList.add('opening'); $('open').hidden = false; $('open').classList.remove('on'); $('bar').style.width = 0; quiet(); wake();
  }
  function endOpening() {
    S.opening = null; craft.uAlarm.value = 0; craft.set(1, 0); rig.pose({}); rig.bolts(1); lids(1); blur(0); shine(0, 50); document.body.classList.remove('opening'); $('open').hidden = true; me.p.y = craft.floor; me.g = true;
    quiet(); if (ac) { to(ears.frequency, 20000, .3); to(gust.gain, .30, .8); to(hum.gain, .0001, .8); }
  }

  /* ---- sound, all made here, no files. Everything runs through `ears`, which is muffled until you come round ---- */
  let ac = null, master, muted = true, bus, ears, gust, hum, loops = [], breathT = 0;
  const to = (param, v, s) => { const t = ac.currentTime; param.cancelScheduledValues(t); param.setTargetAtTime(v, t, s / 3); };
  const env = (vol, len, rise = .02) => { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + len); return g; };
  let white = null; const hiss = () => { if (!white) { const n = ac.sampleRate * 3; white = ac.createBuffer(1, n, ac.sampleRate); const d = white.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = white; s.loop = true; return s; };
  function noise(len, f0, f1, vol, type = 'lowpass', q = 1, rise = .02) { if (!ac) return; const s = hiss(), f = ac.createBiquadFilter(), t = ac.currentTime; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); s.connect(f).connect(env(vol, len, rise)).connect(bus); s.start(t, Math.random() * 2); s.stop(t + len); }
  function tone(f, len, vol, type = 'square', f1 = f, rise = .004) { if (!ac) return; const o = ac.createOscillator(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); o.connect(env(vol, len, rise)).connect(bus); o.start(); o.stop(t + len); }
  // heavy metal hitting metal: a thud, a crack, and ringing partials that don't agree with each other
  const clunk = (v = 1, f = 1) => { noise(.35, 1400 * f, 90, .55 * v); tone(95 * f, .4, .42 * v, 'sine', 34); for (const [p, l] of [[187, .9], [311, .7], [523, .5], [877, .32], [1410, .2]]) tone(p * f, l, .035 * v, 'sine', p * f * .985); };
  // metal under load: a wavering saw pushed through two resonances
  function groan(len, f0, f1, vol) { if (!ac) return; const t = ac.currentTime, g = env(vol, len, len * .3); for (const [m, fr, q] of [[1, 420, 7], [1.507, 980, 9]]) { const o = ac.createOscillator(), l = ac.createOscillator(), d = ac.createGain(), b = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * m, t); o.frequency.linearRampToValueAtTime(f1 * m, t + len); l.frequency.value = 6.3 * m; d.gain.value = f0 * .16; l.connect(d).connect(o.frequency); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(fr, t); b.frequency.linearRampToValueAtTime(fr * f1 / f0 * 1.2, t + len); o.connect(b).connect(g); for (const n of [o, l]) { n.start(); n.stop(t + len); } } g.connect(bus); }
  const breath = (v, inn) => noise(inn ? .75 : 1.05, inn ? 700 : 900, inn ? 1500 : 380, v, 'bandpass', 1.1, .3);
  function wake() { // ringing in the ears, hearing coming back
    if (!ac) return; const t = ac.currentTime, left = Math.max(.5, 4.2 - (S.opening?.t ?? 9)); if (left < .6) { to(ears.frequency, 20000, .4); return; }
    ears.frequency.cancelScheduledValues(t); ears.frequency.setValueAtTime(260, t); ears.frequency.exponentialRampToValueAtTime(700, t + left * .55); ears.frequency.exponentialRampToValueAtTime(16000, t + left); to(hum.gain, .045, 1); to(gust.gain, .035, .5);
    for (const [f, v] of [[3150, .030], [3172, .022], [6240, .008]]) { const o = ac.createOscillator(), g = env(v, left + 1.6, .25); o.frequency.value = f; o.connect(g).connect(master); o.start(); o.stop(t + left + 1.6); loops.push([o, g]); }
  }
  function quiet() { if (!ac) return; for (const [, g] of loops) to(g.gain, .0001, .25); loops = []; }
  function sound() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ac.destination); const out = ac.createDynamicsCompressor(); ears = ac.createBiquadFilter(); ears.type = 'lowpass'; ears.frequency.value = 20000; bus = ac.createGain(); bus.gain.value = .9; bus.connect(ears).connect(out).connect(master);
      // wind: brown noise swept slowly by two gust cycles
      const n = ac.sampleRate * 6, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * .985 + (Math.random() * 2 - 1) * .05; d[i] = v * Math.min(1, i / 9000, (n - i) / 9000); }
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), swell = ac.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 1.2; gust = ac.createGain(); gust.gain.value = S.opening ? .035 : .30; for (const [hz, amt, p] of [[.13, 520, f.frequency], [.21, .35, swell.gain]]) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = hz; a.gain.value = amt; l.connect(a).connect(p); l.start(); } s.connect(f).connect(swell).connect(gust).connect(bus); s.start(); craft.wind = gust;
      hum = ac.createGain(); hum.gain.value = .0001; for (const [hz, a] of [[46, 1], [69.4, .4], [92.5, .25]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz; g.gain.value = a; o.connect(g).connect(hum); o.start(); } hum.connect(bus);
      if (S.opening) wake();
    } catch { ac = null; }
  }
  rig.onSpark = v => { if (S.opening && ac) { noise(.09, 7000, 2500, .10 * v, 'highpass', 1, .003); tone(118, .07, .03 * v, 'sawtooth'); } };

  /* ---- the haul, as cues along the progress bar p ---- */
  const bump = (o, a) => { if (!o.calm) o.jolt = Math.max(o.jolt, a); };
  const CUES = [
    [.03, () => noise(.35, 900, 1900, .07, 'bandpass', 1, .15)],                                                                                  // sleeve
    [.15, () => { noise(.12, 2200, 400, .28); tone(240, .12, .08, 'triangle', 130); }],                                                             // grip
    [.18, () => { groan(1.0, 62, 88, .30); tone(310, .8, .018, 'triangle', 460, .3); }],
    [.24, o => { clunk(.55, 1.25); bump(o, .35); }], [.275, o => { clunk(.8, .9); bump(o, .55); rig.jolt(.10); rig.dust(26, .5, 1.15); }],          // bolts draw back
    [.31, () => { noise(1.6, 6500, 1500, .22, 'highpass', .7, .03); noise(1.2, 900, 300, .14, 'bandpass', .8); tone(520, .45, .035, 'sine', 180); if (ac) { to(hum.gain, .018, 1); to(gust.gain, .10, .8); } }],   // seal lets go, alarm dies
    [.345, o => { clunk(1, .72); bump(o, 1); rig.jolt(.26); rig.dust(70); }],                                                                       // jams
    [.39, () => { groan(1.15, 54, 104, .42); breath(.10, 1); tone(300, .9, .02, 'triangle', 520, .4); }],
    [.525, o => { clunk(.7, 1.4); bump(o, .8); rig.jolt(.18); rig.dust(50, -.6, 1.1); breath(.13, 0); noise(1.9, 130, 420, .60, 'bandpass', 1.4, .35); groan(1.6, 90, 70, .16); if (ac) to(gust.gain, .40, 1.8); }],   // second heave, it slides
    [.70, () => rig.dust(26, -.9, .9)],
    [.90, o => { clunk(1.15, .62); bump(o, 1.1); rig.jolt(.22); rig.dust(60, -1.1, 1.1); if (ac) to(gust.gain, .30, 2.5); }]];                       // home

  function openingStep(dt) {
    const o = S.opening; o.t += dt; const t = o.t, was = o.p, hold = (keys.KeyE || held()) && t > READY, live = o.calm ? 0 : 1;
    // lids: a slit, dark again, then open, with one slow blink as you turn to the door
    const blink = (at, w) => 1 - Math.max(0, 1 - Math.abs(t - at) / w); lids(t < .6 ? 0 : t < 1.55 ? ease(.6, 1.0, t) * .26 * (1 - ease(1.2, 1.55, t)) : (.40 * ease(1.75, 2.1, t) + .60 * ease(2.3, 2.9, t)) * (.12 + .88 * blink(3.15, .16)));
    blur(7 * (1 - ease(1.2, 3.3, t)) + 2.5 * (1 - ease(.0, .16, Math.abs(t - 3.15))) * (t > 2.8 ? 1 : 0));
    me.yaw = Math.max(-1.3, Math.min(1.1, me.yaw)); me.pit = Math.max(-.7, Math.min(.6, me.pit));

    if (o.p < 1) o.p = hold ? Math.min(1, o.p + dt / HAUL) : o.p < .22 ? Math.max(0, o.p - dt * .35) : o.p; else o.out += dt;
    const p = o.p, out = o.out; for (const [at, f] of CUES) if (was < at && p >= at) f(o); if (hold || p > .1) me.yaw *= Math.exp(-dt * 2.2), me.pit *= Math.exp(-dt * 2.2);
    if ((o.beep -= dt) < 0 && p < .30) { o.beep = 1.25; tone(720, .20, .045); tone(540, .42, .035, 'square', 520, .22); }
    if ((breathT -= dt) < 0 && (p < .2 || out > .2)) { o.inn = !o.inn; breathT = o.inn ? 1.25 : 1.55; breath(t < 4 ? .085 : .05, o.inn); }

    // door travel: a crack, jammed, a slip, then away, and a small bounce at the stop
    const tremble = hold && p > .36 && p < .52 ? .004 * Math.sin(t * 38) * live : 0, op = p >= .97 ? 1 : .055 * ease(.31, .345, p) + tremble + .075 * ease(.515, .55, p) + .87 * Math.pow(ease(.55, 1.10, p) / ease(.55, 1.10, .90), 1.15) * (p < .90 ? 1 : 0) + (p >= .90 ? .87 - .016 * Math.sin((p - .90) / .07 * 3.14) : 0);
    const want = hold && ((p > .18 && p < .31) || (p > .36 && p < .54)) ? 1 : hold && p >= .54 && p < .88 ? .45 : 0; o.strain += (want - o.strain) * (1 - Math.exp(-dt * 9)); const st = o.strain;
    craft.uAlarm.value = p < .31 ? 1 : p < .345 && live && Math.sin(t * 70) > 0 ? 1 : 0; rig.bolts(.45 * ease(.225, .245, p) + .55 * ease(.262, .28, p));
    const reach = ease(0, .125, p) * (1 - ease(.40, 1.05, out)), close = ease(.105, .155, p) * (1 - ease(.05, .38, out)), shake = live * st * (Math.sin(t * 61) + .6 * Math.sin(t * 43)); craft.set(op, reach, 0);
    rig.pose({ reach, close, strain: st, swing: op, shake: shake + live * o.jolt * Math.sin(t * 52) * 2, let: ease(.05, .5, out) });

    // camera: slumped and turned to the cockpit, rolls upright, finds the door, leans into each heave, then walks out
    o.jolt *= Math.exp(-dt * 6.5); const j = o.jolt * live, w = 1 - ease(1.7, 3.9, t), turn = 1 - ease(2.35, 3.75, t), fwd = ease(.55, STEP, out), b = Math.sin(t * 1.9) * (o.calm ? .3 : 1), sway = (o.calm ? .25 : 1) * (1 - ease(3, 7, t) * .7), foot = Math.sin(fwd * 9.42) * (1 - fwd) * (o.calm ? 0 : 1);
    const asp = innerWidth / innerHeight, thin = clamp((1.35 - asp) / .7), back = ease(.56, .92, p) * (1 - fwd), away = ease(.60, .95, p);
    o.sx = Math.sin(t * .8) * .012 * sway - .10 * ease(.1, .3, p) * st - .16 * away * (1 - fwd) + j * .012 * Math.sin(t * 57); o.sz = .10 * w + .07 * st + .36 * back * (1 - thin * .5) - SILL * fwd; o.drop = .50 * w + .10 - .20 * fwd + .010 * b - .025 * Math.abs(foot) - j * .012 * Math.sin(t * 49);
    const hx = .80 - 2.12 * op - o.sx, aim = -Math.atan2(hx, .88 + o.sz) * mix(mix(.20, .82, thin), mix(.30, .68, thin), away) * ease(3.4, 4.4, t) * (1 - ease(.25, 1.6, out));
    o.py = -1.30 * turn + .10 * Math.sin(clamp((t - 3.3) / 1.3) * 3.14) * ease(3.3, 3.6, t) + aim + Math.sin(t * .63) * .012 * sway - .05 * st;
    o.px = mix(-.10 - .10 * ease(3.6, 4.6, t) * (1 - ease(.1, 1.3, out)) - .04 * thin, .10, fwd) - .26 * w + .05 * turn + b * .007 - .03 * st + j * .022 * Math.sin(t * 63); o.roll = .40 * w - .10 * Math.sin(clamp((t - 2.6) / 1.6) * 3.14) + .025 * st + j * .014 * Math.sin(t * 41) + .008 * foot;
    if (live && st > .6) { o.px += Math.sin(t * 47) * .0018; o.roll += Math.sin(t * 39) * .0018; }

    // glare: a blade of light at the crack, a wash as the gap opens, then your eyes settle
    const flare = .20 * ease(.31, .345, p) * (1 - ease(.36, .50, p) * .6) + .80 * ease(.54, .74, p) * (1 - ease(.74, 1, p) * .72) * (1 - ease(0, .9, out)); shine(flare * (o.calm ? .35 : 1), 50 + 38 * (1 - ease(.5, .95, p)) + aim * 30);

    $('open').classList.toggle('on', t > READY && p < .97); $('bar').style.width = p * 100 + '%';
    for (const s of [.95, 1.65]) if (out - dt < s && out >= s) { noise(.22, 700, 160, .22); noise(.3, 3200, 1400, .06, 'bandpass', .8, .05); }           // boots
    if (out > STEP) { endOpening(); me.p.z -= SILL; me.pit = .10; $('hint').textContent = 'Step outside. ' + hint(); }
  }
  // everything you hear passes through one master volume
  function mute(m) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, .03); }
  return { mute, bus: () => bus, startOpening, endOpening, openingStep, noise, tone, sound, S };
}
