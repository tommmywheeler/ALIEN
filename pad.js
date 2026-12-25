// Xbox (and other standard) controllers. Buttons act as the matching keys, sticks and triggers stay smooth.
//   Driving: RT go, LT brake and reverse, left stick steer, right stick look, A slide, B horn, X get out, Y view, RB shoot, left stick click boost, hold LB to flip upright
//   On foot: left stick walk, right stick look, A jump, X use, B gun, RT shoot, LT aim, RB run, LB scan, Menu pause
const DRIVE = { 12: 'KeyT', 0: 'Space', 1: 'KeyF', 2: 'KeyE', 3: 'KeyQ', 4: 'KeyR', 10: 'ShiftLeft', 9: 'Tab' }, WALK = { 12: 'KeyT', 0: 'Space', 1: 'KeyH', 2: 'KeyE', 4: 'KeyV', 5: 'ShiftLeft', 9: 'Tab' };
const dead = (v, d = .14) => Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d);
export function makePad(G, { press, turn }) {
  const P = G.pad = { x: 0, y: 0, gas: 0, brake: 0, used: false }, held = {}, $ = G.$; let live = null, barred = false;
  const use = on => { if (P.used === on) return; P.used = on; G.emit('pad', on); };
  addEventListener('keydown', () => use(false)); addEventListener('mousedown', () => use(false));
  const find = () => { if (barred) return null; try { const all = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected); return all.find(p => p.mapping === 'standard') || all[0] || null; } catch { barred = true; return null; } };   // some embedded pages do not allow controllers
  G.rumble = (strong, ms = 160) => { if (P.used) try { live?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, strong * .6) })?.catch?.(() => { }); } catch { } };
  const let_go = () => { for (const b in held) { G.keys[held[b]] = 0; delete held[b]; } P.x = P.y = P.gas = P.brake = 0; };
  addEventListener('blur', let_go);
  return function poll(dt) {
    const g = find(); if (!g) { if (live) { live = null; let_go(); use(false); G.toast('Controller disconnected'); } return; }
    if (!live) G.toast('Controller connected'); live = g;
    const val = i => g.buttons[i]?.value || 0, down = i => !!g.buttons[i]?.pressed, ax = i => g.axes[i] || 0, map = G.mount ? DRIVE : WALK;
    P.x = dead(ax(0)); P.y = dead(ax(1)); P.gas = dead(val(7), .04); P.brake = dead(val(6), .04); const rx = dead(ax(2)), ry = dead(ax(3));
    if (P.x || P.y || P.gas || P.brake || rx || ry || g.buttons.some(b => b.pressed)) use(true);
    if ((rx || ry) && G.mode !== 'menu') turn(rx * Math.abs(rx) * 2.9 * dt, ry * Math.abs(ry) * 1.9 * dt, 1);
    // shooting: RB from the buggy, RT on foot, with LT to aim
    const pull = G.mount ? down(5) : val(7) > .35, sight = !G.mount && val(6) > .35; if (G.mode === 'play') { if (pull !== P.pull) { G.input.fire = pull; if (pull) G.emit('click'); } if (sight !== P.sight) G.input.aim = sight; } P.pull = pull; P.sight = sight;
    for (let i = 0; i < 13; i++) {
      if (down(i) && !(i in held)) {
        const page = !$('title').hidden ? $('cont') : !$('over').hidden ? $('again') : null; if (page) { held[i] = ''; if (i === 0) page.click(); continue; }        // A answers the full-screen questions
        const k = G.mode === 'menu' && i === 1 ? 'Tab' : map[i] || ''; held[i] = k; if (k) { G.keys[k] = 1; press(k); }
      } else if (!down(i) && i in held) { if (held[i]) G.keys[held[i]] = 0; delete held[i]; }      // let go of the key it pressed, even if you got in or out meanwhile
    }
  };
}
