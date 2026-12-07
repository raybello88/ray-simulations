// Responsive frame for a live page whose console is a fixed W x H stage (1600 x 900).
//
// Desktop (768 px wide or more with a mouse, or a touch screen 1400 px wide or more): unchanged. The whole stage scales to fit and is centred.
// Mobile and tablet (under 768 px wide, or a touch screen under 1400 px wide): the stage fits the width at the top (portrait) or
// the left (landscape) and a touch dock fills the rest of the screen: every console button again at 44 px or more,
// every slider as a full-width track, readable type, no horizontal scroll. The dock only mirrors: a tap clicks the
// console's own button, so the page's logic, the tour and the keyboard stay exactly as they are.
//
//   const rs = createResponsive({app, W, H, ui, top});
//   const fit = () => { scale = rs.fit(); st.resize(W, H, ...); };
//   rs.slider({name, set: (u) => ..., get: () => u, text: () => '12.0 N·m'});   // u in 0..1
//   rs.tour(tourChip);
export const MOBILE_MAX = 768;
export const TABLET_MAX = 1400;

const CSS = `
html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden}
#app{position:fixed!important}
.tdhead,.tdock{display:none}
html.tdm .turn{display:none!important}
html.tdm .tdhead{display:flex;position:fixed;left:0;right:0;top:0;height:40px;align-items:center;gap:10px;padding:0 12px;padding-top:env(safe-area-inset-top);box-sizing:content-box;background:var(--td-bg);border-bottom:1px solid var(--td-line);z-index:20;font:700 13px/1.2 'JetBrains Mono',monospace;color:var(--td-ink);letter-spacing:.3px}
.tdhead span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html.tdm .tdock{display:block;position:fixed;z-index:20;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;background:var(--td-bg);border-top:1px solid var(--td-line);padding:12px 12px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box;font:500 12px/1.3 'JetBrains Mono',monospace;color:var(--td-ink)}
.tdock .tdgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
.tdb{min-height:44px;min-width:44px;padding:6px 8px;border:1px solid var(--td-line);border-radius:8px;background:var(--td-btn);color:var(--td-ink);font:700 12px/1.2 'JetBrains Mono',monospace;letter-spacing:.4px;text-align:center;white-space:normal;overflow-wrap:anywhere;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.tdb:active{filter:brightness(.92)}
.tdb.on{border-color:var(--td-acc);color:var(--td-acc);background:var(--td-on)}
.tdb.go{background:var(--td-acc);border-color:var(--td-acc);color:#fff}
.tdhead .tdb{min-height:32px;padding:4px 10px;font-size:11px}
.tdsl{margin-top:14px}
.tdsl .tdl{display:flex;justify-content:space-between;gap:8px;font-size:12px;letter-spacing:.4px;margin-bottom:4px}
.tdsl .tdl b{color:var(--td-acc);white-space:nowrap}
.tdtrack{position:relative;height:44px;touch-action:none;cursor:pointer}
.tdtrack::before{content:'';position:absolute;left:0;right:0;top:20px;height:4px;border-radius:2px;background:var(--td-line)}
.tdtrack i{position:absolute;left:0;top:20px;height:4px;border-radius:2px;background:var(--td-acc)}
.tdtrack u{position:absolute;top:10px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:var(--td-btn);border:2px solid var(--td-acc);box-sizing:border-box}
.tdhint{margin-top:14px;font-size:11px;color:var(--td-dim);text-align:center}
`;

export function createResponsive({app, W = 1600, H = 900, ui, top = 0, title, accent = '#e3562a'}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const meta = document.querySelector('meta[name=viewport]') || document.head.appendChild(document.createElement('meta'));
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=1.0, viewport-fit=cover';

  // colours from the page itself, so the dock matches every machine's studio
  const bg = getComputedStyle(document.body).backgroundColor || '#f2e9dc';
  const [r, g, b] = (bg.match(/\d+/g) || [242, 233, 220]).map(Number);
  const dark = 0.299 * r + 0.587 * g + 0.114 * b < 128;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--td-bg', `rgba(${r},${g},${b},.97)`);
  rootStyle.setProperty('--td-ink', dark ? '#f2ede4' : '#2a2521');
  rootStyle.setProperty('--td-dim', dark ? 'rgba(242,237,228,.6)' : 'rgba(42,37,33,.6)');
  rootStyle.setProperty('--td-line', dark ? 'rgba(242,237,228,.22)' : 'rgba(42,37,33,.18)');
  rootStyle.setProperty('--td-btn', dark ? '#1d1c1b' : '#fffdf9');
  rootStyle.setProperty('--td-on', dark ? '#2c1d17' : '#fff3ec');
  rootStyle.setProperty('--td-acc', accent);

  const head = document.createElement('div');
  head.className = 'tdhead';
  const ttl = document.createElement('span');
  head.appendChild(ttl);
  const dock = document.createElement('div');
  dock.className = 'tdock';
  const grid = document.createElement('div');
  grid.className = 'tdgrid';
  dock.appendChild(grid);
  const sliders = document.createElement('div');
  dock.appendChild(sliders);
  const hint = document.createElement('div');
  hint.className = 'tdhint';
  hint.textContent = 'Arrastra la máquina para girarla';
  dock.appendChild(hint);
  document.body.append(head, dock);

  // every console button, mirrored: a tap clicks the original
  const mirrors = [];
  for (const [k, el] of Object.entries(ui?.btn || {})) {
    if (!el) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tdb';
    b.dataset.k = k;
    b.addEventListener('click', () => el.click());
    grid.appendChild(b);
    mirrors.push([b, el]);
  }
  const sl = [];

  let mobile = false;
  const coarse = matchMedia('(pointer: coarse)');
  const sync = () => {
    if (!mobile) return;
    ttl.textContent = title || document.title.replace(/-(live|film)$/, '').toUpperCase();
    for (const [b, el] of mirrors) {
      const t = (el.textContent || b.dataset.k).replace(/\s+/g, ' ').trim() || b.dataset.k;
      if (b.textContent !== t) b.textContent = t;
      b.classList.toggle('on', el.classList.contains('on'));
      b.classList.toggle('go', el.classList.contains('go'));
      b.hidden = el.style.display === 'none';
    }
    for (const s of sl) {
      const u = Math.min(1, Math.max(0, s.get ? s.get() : s.u));
      s.fill.style.width = `${u * 100}%`;
      s.knob.style.left = `${u * 100}%`;
      if (s.text) s.val.textContent = s.text();
    }
  };
  setInterval(sync, 150);

  const fit = () => {
    mobile = innerWidth < MOBILE_MAX || (coarse.matches && innerWidth < TABLET_MAX);
    document.documentElement.classList.toggle('tdm', mobile);
    let scale;
    if (!mobile) {
      const h = innerHeight - top;
      scale = Math.min(innerWidth / W, h / H);
      app.style.transform = `translate(${(innerWidth - W * scale) / 2}px, ${top + (h - H * scale) / 2}px) scale(${scale})`;
      return scale;
    }
    const hh = head.getBoundingClientRect().height || 40;
    const land = innerWidth > innerHeight;
    if (!land) {
      scale = innerWidth / W;
      app.style.transform = `translate(0px, ${hh}px) scale(${scale})`;
      Object.assign(dock.style, {left: '0', right: '0', top: `${hh + H * scale}px`, bottom: '0', width: 'auto', borderLeft: 'none'});
    } else {
      const dw = Math.round(Math.min(340, Math.max(210, innerWidth * 0.36)));
      const aw = innerWidth - dw;
      const ah = innerHeight - hh;
      scale = Math.min(aw / W, ah / H);
      app.style.transform = `translate(${(aw - W * scale) / 2}px, ${hh + (ah - H * scale) / 2}px) scale(${scale})`;
      Object.assign(dock.style, {left: 'auto', right: '0', top: `${hh}px`, bottom: '0', width: `${dw}px`, borderLeft: '1px solid var(--td-line)'});
    }
    sync();
    return scale;
  };

  // a slider in the dock: u in 0..1; get() keeps the knob on the value the tour or the console set
  const slider = ({name, set, get, text}) => {
    const w = document.createElement('div');
    w.className = 'tdsl';
    w.innerHTML = '<div class="tdl"><span></span><b></b></div><div class="tdtrack"><i></i><u></u></div>';
    w.querySelector('span').textContent = name;
    const track = w.querySelector('.tdtrack');
    const s = {get, text, u: 0, fill: w.querySelector('i'), knob: w.querySelector('u'), val: w.querySelector('b')};
    const move = (e) => {
      const rc = track.getBoundingClientRect();
      s.u = Math.min(1, Math.max(0, (e.clientX - rc.left) / rc.width));
      set(s.u);
      sync();
    };
    track.addEventListener('pointerdown', (e) => {
      track.setPointerCapture(e.pointerId);
      move(e);
    });
    track.addEventListener('pointermove', (e) => {
      if (track.hasPointerCapture(e.pointerId)) move(e);
    });
    sliders.appendChild(w);
    sl.push(s);
  };

  // the tour chip lives inside the scaled stage: the header gets a button that presses it
  const tour = (chip) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tdb';
    b.textContent = '▶ TOUR';
    b.addEventListener('click', () => chip.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})));
    head.appendChild(b);
  };

  return {fit, slider, tour, get mobile() {
    return mobile;
  }};
}
