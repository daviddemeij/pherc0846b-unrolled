'use strict';
const el = id => document.getElementById(id);
const select = el('cases');
const pair = el('pair');
function toggle(id, style) {
  el(id).onclick = () => el(id).setAttribute('aria-pressed', pair.classList.toggle(style));
}
toggle('ct', 'plain');
toggle('points', 'mark');

function start({cases}) {
  const order = [187,29,131,203,233,231,112,143,150,162,278];
  cases.sort((a,b) => order.indexOf(a.id) - order.indexOf(b.id));
  for (const c of cases) select.add(new Option(c.id + ' · ' + c.kind, c.id));
  function display() {
    const c = cases.find(c => c.id === Number(location.hash.slice(1))) || cases[0];
    select.value = c.id;
    const name = String(c.id).padStart(3,'0');
    el('png').href = name + '.png';
    const views = c.pair.map(i => c.windows[i]);
    pair.querySelectorAll('article').forEach((panel, i) => {
      panel.querySelector('strong').textContent = views[i].abs_phase_delta.toFixed(2) + ' turns';
      panel.querySelector('.overlay').src = name + '.png';
      panel.querySelector('.raw').src = name + '-ct.png';
      panel.querySelectorAll('i').forEach((dot,j) => {
        const [,y,x] = c.points_zyx[j];
        dot.style.left = (x-c.crop_yx[1]+0.5)*100/128 + '%';
        dot.style.top = (y-c.crop_yx[0]+0.5)*100/128 + '%';
      });
    });
    const one = c.windows.filter(w => Math.round(w.abs_phase_delta) === 1).length;
    el('votes').textContent = one === c.windows.length ? 'Both windows predict about one turn.' :
      'Across ' + c.windows.length + ' windows, ' + one + ' predict ≈1 turn and ' + (c.windows.length-one) + ' predict ≈2.';
    el('info').replaceChildren();
    for(const text of ['L0 Z, Y, X · 9.362 µm · scan 20250804142305',
        'Points     ' + c.points_zyx.map(p=>p.join(', ')).join('  →  '),
        ...views.map((v,i)=>'Window ' + 'AB'[i] + ' origin    ' + v.origin_zyx.join(', ')
        ), '256³ cube origin    ' + c.origin_zyx.join(', ')]) {
      const row = document.createElement('code');
      row.textContent = text;
      el('info').append(row, document.createElement('br'));
    }
  }
  select.onchange = () => location.hash = select.value;
  function step(n) {
    location.hash = cases[(select.selectedIndex+n+cases.length)%cases.length].id;
  }
  el('prev').onclick = () => step(-1);
  el('next').onclick = () => step(1);
  window.addEventListener('hashchange', display);
  display();
}
fetch('cases.json').then(r=>r.json()).then(start).catch(() => {
  el('votes').textContent = 'Could not load cases.json. Reload the page or open the PNG.';
});
