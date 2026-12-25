// Xbox (and other standard) controllers. Buttons act as the matching keys, sticks and triggers stay smooth.
//   Driving: RT go, LT brake and reverse, left stick steer, right stick look, A slide, B horn, X get out, Y view, RB shoot, left stick click boost, hold LB to flip upright
//   On foot: left stick walk, right stick look, A jump, X use, Y build, B gun, RT shoot, LT aim, LB RB change gun, left stick click run, D-pad left scan (or the naming scanner beside somebody you can name), right throw a pet treat, down eat, up home, right stick click cools the gun or holds out food, View torch, Menu pause
//   Building: RT or A put it down, LB RB or D-pad choose, X turn, Y remove, click left stick jump, B done
//   Benches and menus: left stick or D-pad move, A press, LB RB tabs, right stick scroll, B close
const DRIVE = { 12: 'KeyT', 0: 'Space', 1: 'KeyF', 2: 'KeyE', 3: 'KeyQ', 4: 'KeyR', 8: 'KeyL', 10: 'ShiftLeft', 9: 'Tab' }, WALK = { 12: 'KeyT', 0: 'Space', 1: 'KeyH', 2: 'KeyE', 3: 'KeyB', 14: 'KeyV', 15: 'KeyY', 8: 'KeyL', 13: 'KeyC', 9: 'Tab' }, BUILD = { 1: 'KeyB', 2: 'KeyR', 3: 'KeyX', 10: 'Space', 9: 'Tab' };
const dead = (v, d = .14) => Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d);
// A worn stick rests a little off centre. When one sits perfectly still near the middle, that spot becomes its new centre, so nothing creeps.
function stick() { let cx = 0, cy = 0, ax = 0, ay = 0, t = 0; const D = .2; return (x, y, dt) => { if (Math.hypot(x - ax, y - ay) > .012) { ax = x; ay = y; t = 0; } else if ((t += dt) > .8 && Math.hypot(ax, ay) < .34) { cx = ax; cy = ay; } const u = x - cx, v = y - cy, l = Math.hypot(u, v); if (l < D) return [0, 0]; const k = Math.min(1, (l - D) / (.97 - D)) / l; return [u * k, v * k]; }; }
export function makePad(G, { press, turn }) {
  const P = G.pad = { x: 0, y: 0, gas: 0, brake: 0, used: false }, held = {}, $ = G.$; let live = null, barred = false, L = stick(), R = stick();
  const use = on => { if (P.used === on) return; P.used = on; G.emit('pad', on); };
  addEventListener('keydown', () => use(false)); addEventListener('mousedown', () => use(false));
  const find = () => { if (barred) return null; try { const all = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected); return all.find(p => p.mapping === 'standard') || all[0] || null; } catch { barred = true; return null; } };   // some embedded pages do not allow controllers
  G.rumble = (strong, ms = 160) => { if (P.used) try { live?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, strong * .6) })?.catch?.(() => { }); } catch { } };
  const let_go = () => { for (const b in held) { G.keys[held[b]] = 0; delete held[b]; } P.x = P.y = P.gas = P.brake = 0; if (P.pull) G.input.fire = false; if (P.sight) G.input.aim = false; P.pull = P.sight = false; };
  addEventListener('blur', let_go);

  /* ---- moving round benches and menus ---- */
  const css = document.createElement('style'); css.textContent = '.padsel{outline:4px solid var(--cyan)!important;outline-offset:2px}#padhint{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:9;padding:5px 16px;background:var(--ink);font-size:18px;white-space:nowrap}#padhint b{color:var(--cyan)}'; document.head.append(css);
  const hint = document.createElement('div'); hint.id = 'padhint'; hint.hidden = true; document.body.append(hint);
  let sel = null, name = '', slot = 0, was = null, rep = 0, dir = '';
  const page = () => !$('title').hidden ? $('title') : !$('over').hidden ? $('over') : G.mode === 'menu' ? $('menu') : G.mode === 'bench' ? $('bench') : null;
  const sign = b => b.id || (Object.keys(b.dataset).length ? JSON.stringify(b.dataset) : b.textContent), all = root => [...root.querySelectorAll('button'), ...(root.id === 'menu' ? [$('mute')] : [])].filter(b => b.offsetParent !== null || b.getClientRects().length);
  const mark = (b, show = true) => { if (sel !== b) { sel?.classList.remove('padsel'); sel = b; } if (!b) return; b.classList.add('padsel'); name = sign(b); if (show) (b.closest('li') || b).scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const tabs = root => [...root.querySelectorAll('[data-tab],#mtabs button:not(#resume)')];
  function menus(root, g, dt, down, lx, ly, ry) {
    const B = all(root); if (!B.length) return;
    if (root !== was) { was = root; dir = '?'; const T = tabs(root); mark(B.find(b => !T.includes(b) && !b.disabled && !('close' in b.dataset) && b.id !== 'resume' && b.id !== 'mute') || T.find(b => b.getAttribute('aria-pressed') === 'true') || B[0]); hint.innerHTML = '<b>A</b> choose' + (root.id === 'bench' || root.id === 'menu' ? ' &nbsp; <b>B</b> close' : '') + (T.length ? ' &nbsp; <b>LB RB</b> tabs' : ''); }
    else if (!sel?.isConnected || !B.includes(sel)) mark(B.find(b => sign(b) === name) || B[Math.min(slot, B.length - 1)]); else if (!sel.classList.contains('padsel')) mark(sel, false);
    slot = B.indexOf(sel); hint.hidden = !P.used; const c = root.querySelector('[data-close]'); if (c) { const t = P.used ? 'Close (B)' : 'Close (E)'; if (c.textContent !== t) c.textContent = t; } if (!P.used) sel?.classList.remove('padsel');
    const dx = down(14) ? -1 : down(15) ? 1 : Math.abs(lx) > .45 && Math.abs(lx) > Math.abs(ly) ? Math.sign(lx) : 0, dy = dx ? 0 : down(12) ? -1 : down(13) ? 1 : Math.abs(ly) > .45 ? Math.sign(ly) : 0, d = dx || dy ? dx + ',' + dy : '';
    if (dir === '?') { if (!d) dir = ''; } else if (d !== dir || (d && (rep -= dt) < 0)) {
      rep = d === dir ? .13 : .4; dir = d; if (d) { const a = sel.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2; let best = null, bs = 1e9; for (const b of B) { if (b === sel) continue; const r = b.getBoundingClientRect(), u = r.left + r.width / 2 - x, v = r.top + r.height / 2 - y, on = u * dx + v * dy, off = Math.abs(u * dy) + Math.abs(v * dx); if (on < 6) continue; if (dx && off > Math.max(a.height, r.height) * 1.5) continue; const s = on + off * (dy ? .6 : 2); if (s < bs) { bs = s; best = b; } } if (best) { mark(best); G.snd.tone(300, .03, .03, 'triangle'); } }
    }
    if (ry) for (const e of [root, ...root.querySelectorAll('#mbody,.wide')]) if (e.scrollHeight > e.clientHeight + 2) e.scrollTop += ry * 900 * dt;
  }
  function pressed(root, i) { if (i === 0) { if (!sel) return; if (sel.disabled) { G.snd.tone(150, .12, .07, 'square', 110); return; } sel.click(); } else if (root.id === 'menu' && (i === 1 || i === 9)) press('Tab'); else if (root.id === 'bench' && (i === 1 || i === 9)) G.emit('leave'); else if (i === 4 || i === 5) { const T = tabs(root); if (T.length) { const n = T.findIndex(b => b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on')), t = T[(Math.max(0, n) + (i === 5 ? 1 : T.length - 1)) % T.length], k = sign(t); t.click(); const b = all(root).find(b => sign(b) === k); if (b) mark(b); } } }

  let step = 0, stepDir = 0;
  return function poll(dt) {
    const g = find(); if (!g) { if (live) { live = null; let_go(); use(false); hint.hidden = true; mark(null); G.toast('Controller disconnected'); } return; }
    if (!live) { G.toast('Controller connected'); L = stick(); R = stick(); } live = g; dt = Math.min(dt, .1);
    const val = i => g.buttons[i]?.value || 0, down = i => !!g.buttons[i]?.pressed, ax = i => g.axes[i] || 0, [lx, ly] = L(ax(0), ax(1), dt), [rx, ry] = R(ax(2), ax(3), dt), gas = dead(val(7), .08), brake = dead(val(6), .08), root = page(), build = G.mode === 'build', map = root ? {} : build ? BUILD : G.mount ? DRIVE : WALK;
    P.x = root ? 0 : lx; P.y = root ? 0 : ly; P.gas = root ? 0 : gas; P.brake = root ? 0 : brake;
    if (lx || ly || gas || brake || rx || ry || g.buttons.some(b => b.pressed)) use(true);
    if ((rx || ry) && !root) turn(rx * Math.abs(rx) * 2.9 * dt, ry * Math.abs(ry) * 1.9 * dt, 1);
    if (root) menus(root, g, dt, down, lx, ly, ry); else if (was) { was = null; mark(null); hint.hidden = true; }
    // shooting: RB from the buggy, RT on foot, with LT to aim. RT also puts a piece down when building
    const pull = G.mount ? down(5) : val(7) > .35, sight = !G.mount && val(6) > .35; if (G.mode === 'play') { if (pull !== P.pull) { G.input.fire = pull; if (pull) G.emit('click'); } if (sight !== P.sight) G.input.aim = sight; } else { if (P.pull) G.input.fire = false; if (P.sight) G.input.aim = false; if (build && pull && !P.pull) G.emit('click'); } P.pull = pull; P.sight = sight;
    // LB and RB: the next gun on foot, the next piece when building. D-pad left and right choose pieces too
    const w = root || G.mount ? 0 : (down(5) || build && down(15) ? 1 : 0) - (down(4) || build && down(14) ? 1 : 0); if (w && (w !== stepDir || (build && (step -= dt) < 0))) { step = w === stepDir ? .16 : .4; if (!build && G.mode === 'play' && !G.gunOut) press('KeyH'); else G.emit('wheel', w); }
    // click the left stick once to run, until you let the stick go
    const jog = !root && !build && !G.mount && G.mode === 'play'; if (jog && down(10)) P.run = true; if (P.run && (!jog || Math.hypot(lx, ly) < .3 && !down(10))) { P.run = false; G.keys.ShiftLeft = 0; } if (P.run) G.keys.ShiftLeft = 1; stepDir = w;
    for (let i = 0; i < 16; i++) {
      if (down(i) && !(i in held)) {
        if (root) { held[i] = ''; pressed(root, i); break; }          // one at a time: a press can close the page
        if (build && i === 0) { held[i] = ''; G.emit('click'); continue; }
        const k = i === 14 && !G.mount && !build && (G.scanner?.out || G.scanner?.near()) ? 'KeyN' : i === 11 && !G.mount && !build ? G.gunOut ? 'KeyR' : 'KeyG' : map[i] || ''; held[i] = k; if (k) { G.keys[k] = 1; press(k); }
      } else if (!down(i) && i in held) { if (held[i]) G.keys[held[i]] = 0; delete held[i]; }      // let go of the key it pressed, even if you got in or out meanwhile
    }
  };
}
