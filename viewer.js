'use strict';

const $ = id => document.getElementById(id);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sign = n => n > 0 ? '+' + n : String(n);
const surface = $('surface');
const ctx = surface.getContext('2d', {alpha:false});
const back = '#0e100f';
const opacity = $('inkStrength').querySelector('input');
const cache = new Map(), pending = new Map(), failed = new Map();
const points = new Map();
let info, masks, view, map, desired = new Map(), jobs = [], version = 0;
let width, height, dpr, frame, noticeTimer, mode = 'mix', active = null;
const KEY = (level, x, y) => level * 10000 + x * 10 + y;
const panelAt = x => info.panels.find(p => x < p.x + p.w) || info.panels.at(-1);
const pixel = (v, s, n) => v * s + n / 2;
const panelByK = k => info.panels[k - info.panels[0].k];
const byMode = [...document.querySelectorAll('[data-mode]')];

function notify(text) {
  $('notice').textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $('notice').textContent = ''; }, 2600);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

// Stacked grayscale planes keep the two measurements independent of display color.
async function decode(t, signal) {
  const path = info.root + '/' + t.l + '/' + t.x + '_' + t.y + '.webp';
  const response = await fetch(path, {signal});
  if (!response.ok) throw Error('Could not load ' + path);
  const bitmap = await createImageBitmap(await response.blob(), {colorSpaceConversion:'none'});
  const w = bitmap.width, h = bitmap.height / (t.l ? 3 : 2);
  if (!Number.isInteger(h) || h > info.tile || w > info.tile) throw Error('Invalid band size');
  const c = canvas(w, bitmap.height);
  const g = c.getContext('2d', {willReadFrequently:true});
  g.drawImage(bitmap, 0, 0);
  bitmap.close();
  const data = g.getImageData(0, 0, w, c.height).data;
  const n = w * h, buf = new Uint8Array(3 * n);
  for (let i=0; i<n; i++) {
    buf[i] = data[4*i];
    buf[n+i] = data[4*(i+n)];
    buf[2*n+i] = t.l ? data[4*(i+2*n)] : (buf[i] ? 255 : 0);
  }
  c.height = h;
  return {...t, c, buf, w, h, version:-1};
}

function paint(tile, context=false) {
  if (!context && tile.version === version) return tile.c;
  const {w,h,buf} = tile;
  const c = context ? canvas(w,h) : tile.c;
  const g = c.getContext('2d');
  const im = g.createImageData(w,h), out = im.data;
  const n = w*h, alpha = Number(opacity.value)/100;
  for (let i=0; i<n; i++) {
    const ct = buf[i], p = buf[i+n], a = buf[i+2*n];
    if (!a) continue;
    const j = 4*i;
    if (!context && mode === 'ink') {
      out[j] = out[j+1] = out[j+2] = p;
    } else {
      const t = clamp(148 + (ct-128)*1.48, 30, 238);
      const ink = context || mode === 'ct' ? 0 : alpha * clamp((p-74)/83,0,1);
      const paper = t * (1-ink);
      const neutral = !context && mode === 'ct';
      out[j] = neutral ? paper : paper * 1.09;
      out[j+1] = neutral ? paper : paper * .97;
      out[j+2] = neutral ? paper : paper * .79;
    }
    out[j+3] = a;
  }
  g.putImageData(im,0,0);
  if (!context) tile.version = version;
  return c;
}

function pump() {
  while (pending.size < 8 && jobs.length) {
    const t = jobs.shift(), id = KEY(t.l,t.x,t.y);
    if (pending.has(id) || cache.has(id) || !desired.has(id)) continue;
    if ((failed.get(id)?.time || 0) > Date.now()) continue;
    const ctl = new AbortController();
    pending.set(id,ctl);
    decode(t,ctl.signal).then(tile => {
      cache.set(id,tile);
      failed.delete(id);
    }).catch(error => {
      if (error.name === 'AbortError') return;
      const count = (failed.get(id)?.count || 0)+1;
      const retry = Math.min(30000, 800 * Math.pow(2,count));
      failed.set(id,{time:Date.now()+retry,count});
      if (count === 2) notify('Some tiles are unavailable. Retrying…');
      setTimeout(requestDraw,retry+20);
    }).finally(() => {
      pending.delete(id);
      requestDraw();
      pump();
    });
  }
}

function clampView() {
  view.z = clamp(view.z,Math.min(width/info.width,height/info.height),8);
  const px = width / view.z >= info.width ? info.width/2 : 0.001;
  const py = Math.min(info.height/2,height/view.z*.25);
  view.x = clamp(view.x,px,info.width-px);
  view.y = clamp(view.y,py,info.height-py);
}

// Use one source per destination rectangle so a coarse fallback never shows through a gap.
function draw() {
  frame = 0;
  if (!view) return;
  clampView();
  const {x,y,z} = view, s = z*dpr, n = info.tile, max = info.levels.length-1;
  let l = clamp(Math.round(Math.log2(1/s)),0,max);
  while (l < max && surface.width*surface.height / (n * n * (s * 2**l)**2) > 48) l++;
  const span = n * 2**l, left = width/(2*z), top = height/(2*z);
  const a = Math.max(0,Math.floor((x-left)/span)), b = Math.ceil(Math.min(x+left,info.width)/span);
  const c = Math.max(0,Math.floor((y-top)/span)), d = Math.ceil(Math.min(y+top,info.height)/span);
  const dx = value => Math.round(pixel(value-x,s,surface.width));
  const dy = value => Math.round(pixel(value-y,s,surface.height));
  ctx.fillStyle = back;
  ctx.fillRect(0,0,surface.width,surface.height);
  ctx.imageSmoothingEnabled = s <= 2;
  const wants = new Map();
  let visible=0, shown=0, complete=0;
  for (let i=a;i<b;i++) for (let j=c;j<d;j++) {
    if (!masks[l].has(i*10+j)) continue;
    visible++;
    const u=i*span,v=j*span;
    const r=Math.min(info.width,u+span),bt=Math.min(info.height,v+span);
    const dist = Math.abs(u+span/2-x)+Math.abs(v+span/2-y);
    for (let m=l;m<=max;m++) {
      const step=2**m, tx=Math.floor(u/(step*n)),ty=Math.floor(v/(step*n));
      const key=KEY(m,tx,ty), tile=cache.get(key);
      if (tile || m===l || m===Math.min(max,l+2)) {
        wants.set(key,{l:m,x:tx,y:ty,dist:dist-(m-l)*span*5});
      }
      if (!tile) continue;
      shown++;
      if (l===m) complete++;
      cache.delete(key);
      cache.set(key,tile);
      ctx.drawImage(paint(tile),u/step-tx*n,v/step-ty*n,(r-u)/step,(bt-v)/step,
        dx(u),dy(v),dx(r)-dx(u),dy(bt)-dy(v));
      break;
    }
  }
  // A cut is a map boundary. It does not imply a continuous physical join.
  if (z>.025) {
    ctx.save();
    ctx.strokeStyle='rgba(236,215,178,.65)';
    ctx.setLineDash([4*dpr,5*dpr]);
    ctx.lineWidth=dpr;
    for (const p of info.panels.slice(1)) {
      if (p.x<=x-left || p.x>=x+left) continue;
      ctx.beginPath();
      ctx.moveTo(dx(p.x),Math.max(0,dy(0)));
      ctx.lineTo(dx(p.x),Math.min(surface.height,dy(info.height)));
      ctx.stroke();
    }
    ctx.restore();
  }
  desired = wants;
  jobs = [...wants.values()].sort((a,b)=>a.dist-b.dist);
  for (const [k,v] of pending) if (!desired.has(k)) v.abort();
  for (const k of cache.keys()) {
    if (cache.size<=97) break;
    if (!desired.has(k)) cache.delete(k);
  }
  pump();
  const p = panelAt(x);
  $('current').textContent = 'Winding ' + sign(p.k);
  $('winding').value = p.k;
  $('prev').disabled = p===info.panels[0];
  $('next').disabled = p===info.panels.at(-1);
  $('ratio').textContent = (z<.01 ? (z*100).toFixed(1) : Math.round(z*100))+'%';
  $('loading').hidden = shown>0 || !visible;
  if (!$('loading').hidden) $('loading').textContent = 'Loading scan…';
  if (!visible && z>.05) {
    $('loading').hidden=false;
    $('loading').textContent = p.n ? 'No surface in this area · F to fit' : 'No supported surface on this winding';
  }
  surface.setAttribute('aria-busy',String(complete<visible));
  const x0=Math.max(0,x-left),y0=Math.max(0,y-top);
  Object.assign($('lens').style,{
    left:100*x0/info.width+'%',top:100*y0/info.height+'%',
    width:100*(Math.min(x+left,info.width)-x0)/info.width+'%',
    height:100*(Math.min(y+top,info.height)-y0)/info.height+'%'
  });
  const val=active || [width/2,height/2];
  const px=x+(val[0]-width/2)/z,py=y+(val[1]-height/2)/z;
  const cur=panelAt(px);
  const tile=cache.get(KEY(0,Math.floor(px/n),Math.floor(py/n)));
  let label = px>=0 && px<info.width && py>=0 && py<info.height ?
    'k '+sign(cur.k)+'   ·   u '+Math.floor(px-cur.x)+'   ·   z ≈ '+Math.floor((info.height-py)*3) : '';
  if (tile && label) {
    const i=Math.floor(py%n)*tile.w+Math.floor(px%n);
    label += tile.buf[i] ? '   ·   ink '+(tile.buf[i+tile.w*tile.h]/2.55).toFixed(1)+'%' : '   ·   gap';
  }
  $('position').textContent = label;
}

function setMode(m) {
  mode = m;
  for (const btn of byMode) btn.setAttribute('aria-pressed',String(m===btn.dataset.mode));
  $('inkStrength').hidden = m!=='mix';
  $('legend').hidden = m!=='ink';
  $('inkStrength').querySelector('output').textContent = opacity.value+'%';
  version++;
  requestDraw();
}

function go(k,focus=false,fit=false) {
  const p=panelByK(k);
  if (!p) return;
  const target=p.focus || [p.x+p.w/2,info.height/2];
  const old=panelAt(view.x);
  if (fit) {
    view={x:p.x+p.w/2,y:info.height/2,z:Math.min(width*.95/p.w,(height-60)*.94/info.height)};
  } else if (focus) {
    view={x:target[0],y:target[1],z:Math.max(width/2700,height/2000)};
  } else {
    view.x=p.x+p.w*(view.x-old.x)/old.w;
  }
  requestDraw();
}

function page(num) {
  const [k,u,y]=num===1 ? [13,1384,2829] : [6,1256,2872];
  view={x:panelByK(k).x+u,y,z:Math.max(height/1800,width/2400)};
  requestDraw();
}

function zoom(mult,px=width/2,py=height/2) {
  const old=view.z;
  view.z=clamp(view.z*mult,Math.min(width/info.width,height/info.height),8);
  view.x+=(px-width/2)*(1/old-1/view.z);
  view.y+=(py-height/2)*(1/old-1/view.z);
  requestDraw();
}

function controls() {
  for (const btn of byMode) btn.onclick=()=>setMode(btn.dataset.mode);
  opacity.oninput=()=>setMode('mix');
  $('winding').onchange=e=>go(Number(e.target.value),true);
  $('p1').onclick=()=>page(1);
  $('p2').onclick=()=>page(2);
  $('prev').onclick=()=>go(panelAt(view.x).k-1);
  $('next').onclick=()=>go(panelAt(view.x).k+1);
  $('plus').onclick=()=>zoom(1.6);
  $('minus').onclick=()=>zoom(1/1.6);
  $('fit').onclick=()=>go(panelAt(view.x).k,false,true);
  $('ratio').onclick=()=>zoom(1/view.z);
  $('info').onclick=()=>$('about').showModal();
  for (const modal of document.querySelectorAll('dialog')) {
    modal.addEventListener('click', e => {
      const r=modal.getBoundingClientRect();
      if (e.target===modal && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) modal.close();
    });
  }
  $('atlas').onclick=gallery;
  $('share').onclick=async()=>{
    const hash=new URLSearchParams({u:Math.round(view.x),v:Math.round(view.y),s:view.z.toPrecision(5),layer:mode,a:opacity.value});
    const url=new URL(location.href);
    url.hash=hash.toString();
    history.replaceState(null,'',url);
    try { await navigator.clipboard.writeText(url.href); notify('Link to this view copied'); }
    catch { notify('Link saved to the address bar'); }
  };
  window.addEventListener('keydown',e=>{
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || /SELECT|INPUT/.test(e.target.tagName)) return;
    const key=e.key.toLowerCase();
    const button={arrowleft:'prev',arrowright:'next',f:'fit',a:'atlas','+':'plus','=':'plus','-':'minus'}[key];
    if (button) { e.preventDefault(); $(button).click(); }
    else if (['1','2','3'].includes(key)) setMode(byMode[Number(key)-1].dataset.mode);
  });
  function coords(e) {
    const b=surface.getBoundingClientRect();
    return [e.clientX-b.left,e.clientY-b.top];
  }
  function gesture() {
    const [a,b]=[...points.values()];
    return !b ? [...a,0] : [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])];
  }
  surface.onwheel=e=>{
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?.06:e.ctrlKey?.012:.002),-.7,.7)),...coords(e));
  };
  surface.onpointerdown=e=>{
    surface.setPointerCapture(e.pointerId);
    points.set(e.pointerId,coords(e));
  };
  surface.onpointermove=e=>{
    active=coords(e);
    if (points.has(e.pointerId)) {
      const [x,y,d]=gesture();
      points.set(e.pointerId,active);
      const [nx,ny,nd]=gesture();
      view.x-=(nx-x)/view.z;
      view.y-=(ny-y)/view.z;
      if (d>0 && nd>0) zoom(nd/d,nx,ny);
    }
    requestDraw();
  };
  surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>points.delete(e.pointerId);
  surface.onpointerleave=()=>{ active=null; requestDraw(); };
  surface.ondblclick=e=>zoom(2,...coords(e));
  function seek(e) {
    const b=$('strip').getBoundingClientRect();
    view.x=info.width*(e.clientX-b.left)/b.width;
    view.y=info.height*(e.clientY-b.top)/b.height;
    requestDraw();
  }
  $('strip').onpointerdown=e=>{ $('strip').setPointerCapture(e.pointerId); seek(e); };
  $('strip').onpointermove=e=>{ if ($('strip').hasPointerCapture(e.pointerId)) seek(e); };
}

function drawMap() {
  const dst=$('strip');
  dst.width=Math.round(dst.clientWidth*dpr);
  dst.height=Math.round(dst.clientHeight*dpr);
  const g=dst.getContext('2d');
  if (map) {
    g.imageSmoothingQuality='high';
    g.drawImage(map,0,0,dst.width,dst.height);
  }
  g.fillStyle='rgba(9,12,10,.5)';
  for (const p of info.panels) g.fillRect(Math.round(p.x/info.width*dst.width),0,1,dst.height);
  const t=$('ticks');
  t.replaceChildren();
  const labels=width<600 ? [-64,-16,0,16,45] : [-64,-40,-24,-12,0,8,16,24,32,45];
  for (const k of labels) {
    const s=document.createElement('span');
    s.textContent=sign(k);
    s.style.left=(k===45 ? 100 : 100*panelByK(k).x/info.width)+'%';
    t.append(s);
  }
}

async function makeMap() {
  const l=5;
  const temp=canvas(Math.ceil(info.width/2**l), Math.ceil(info.height/2**l));
  const g=temp.getContext('2d');
  const ids=info.levels[l].tiles.slice();
  async function load() {
    while (ids.length) {
      const t=ids.shift(),x=Math.floor(t/10),y=t%10;
      let tile=cache.get(KEY(l,x,y));
      if (!tile) tile=await decode({l,x,y});
      g.drawImage(paint(tile,true),x*info.tile,y*info.tile);
    }
  }
  await Promise.all(Array.from({length:3},load));
  map=temp;
  drawMap();
  if ($('gallery').open) fillGrid();
}

function fillGrid() {
  const grid=$('grid');
  if (!map || grid.childElementCount) return;
  $('extent').textContent='Select a winding to fit it on screen. Blank areas have no accepted surface.';
  for (const p of info.panels) {
    const btn=document.createElement('button');
    const t=canvas(240,190),g=t.getContext('2d');
    const r=Math.min(t.width/p.w,t.height/info.height);
    g.drawImage(map,p.x/32,0,p.w/32,info.height/32,(t.width-p.w*r)/2,
      (t.height-info.height*r)/2,p.w*r,info.height*r);
    const title=document.createElement('span');
    title.textContent='k '+sign(p.k)+(p.n?'':' · empty');
    btn.append(t,title);
    btn.dataset.k=p.k;
    btn.setAttribute('aria-label','View winding '+sign(p.k));
    btn.onclick=()=>{ $('gallery').close(); go(p.k,false,true); };
    grid.append(btn);
  }
  highlight();
}
function highlight() {
  const k=panelAt(view.x).k;
  for (const b of $('grid').children) b.setAttribute('aria-current',String(+b.dataset.k===k));
  $('grid').querySelector('[aria-current=true]')?.scrollIntoView({block:'center'});
}
function gallery() {
  $('gallery').showModal();
  if (!map) $('extent').textContent='Loading CT overview…';
  fillGrid();
  highlight();
}
function resize() {
  width=surface.clientWidth;
  height=surface.clientHeight;
  dpr=Math.min(devicePixelRatio || 1,2);
  surface.width=Math.max(1,Math.round(width*dpr));
  surface.height=Math.max(1,Math.round(height*dpr));
  drawMap();
  requestDraw();
}
function restore() {
  const args=new URLSearchParams(location.hash.slice(1));
  const [x,y,z]=['u','v','s'].map(k=>Number(args.get(k)));
  if (args.has('u') && args.has('v') && [x,y,z].every(Number.isFinite) && z>0) view={x,y,z};
  else if (args.has('k') && panelByK(Number(args.get('k')))) go(Number(args.get('k')),false,true);
  else if (args.has('page')) page(args.get('page')==='2'?2:1);
  // Start on winding +2, selected using the support mask alone.
  else view={x:160677,y:3200,z:Math.max(width/1780,height/1270)};
  if (args.has('a')) opacity.value=args.get('a');
  setMode(byMode.some(b=>b.dataset.mode===args.get('layer'))?args.get('layer'):'mix');
}
async function start() {
  const response=await fetch('sheet.json?v=7402fb85');
  if (!response.ok) throw Error('Missing sheet index');
  info=await response.json();
  masks=info.levels.map(l=>new Set(l.tiles));
  for (const p of info.panels) {
    const item=document.createElement('option');
    item.value=p.k;
    item.textContent='Winding '+sign(p.k)+(p.n?'':' (empty)');
    $('winding').append(item);
  }
  $('summary').textContent=info.panels.length+' labels · '+info.active+' with surface';
  $('extent').textContent='CT overview of '+info.panels.length+' labels, from −64 to +45. Select a winding to fit it on screen.';
  view={x:info.width/2,y:info.height/2,z:1};
  resize();
  restore();
  controls();
  window.addEventListener('resize',resize);
  window.addEventListener('hashchange',restore);
  setTimeout(()=>makeMap().catch(()=>{
    $('hint').textContent='Overview unavailable · retrying';
    setTimeout(()=>makeMap().then(()=>{ $('hint').textContent='Drag to explore'; }).catch(()=>{ $('hint').textContent='Overview unavailable'; }),3000);
  }),350);
}

start().catch(e=>{
  $('loading').textContent='Unable to load the scan. Reload to try again.';
  $('loading').className='error';
  $('loading').hidden=false;
  console.error(e);
});
