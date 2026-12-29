'use strict';

// These are reprojected, previously published human strokes. No new interpretations.
const traces = (() => {
  const button = document.getElementById('traces');
  const pages = [];
  let visible = false, enabled = false;

  function set(on) {
    enabled = on;
    button.setAttribute('aria-pressed',String(enabled));
    requestDraw();
  }
  async function load() {
    try {
      const response=await fetch('traces.json?v=ceeb3281');
      if(!response.ok) throw Error('Missing layer');
      const data=await response.json();
      if(data.width!==info.width || data.height!==info.height) throw Error('Trace frame mismatch');
      for(const row of data.pages) {
        const path=new Path2D();
        const bounds=[];
        for(const points of row.paths) {
          const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
          bounds.push([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]);
          path.moveTo(...points[0]);
          for(const pt of points.slice(1)) path.lineTo(...pt);
        }
        pages.push({path,bounds});
      }
      button.disabled=false;
      button.onclick=()=>{
        set(!enabled);
        if(enabled && !visible) notify('Traces are on Page 1 and Page 2');
      };
      requestDraw();
    } catch {
      button.disabled=true;
      button.title='Traces could not be loaded';
      if(enabled) notify('Traces unavailable · reload to retry');
    }
  }
  function draw(ctx,view,s) {
    const w=ctx.canvas.width,h=ctx.canvas.height;
    const l=view.x-w/(2*s),t=view.y-h/(2*s),r=l+w/s,b=t+h/s;
    visible=false;
    for(const page of pages) {
      if(!page.bounds.some(([x,y,u,v])=>x<r && y<b && u>l && v>t)) continue;
      visible=true;
      if(!enabled) continue;
      ctx.save();
      ctx.translate(w/2-view.x*s,h/2-view.y*s);
      ctx.scale(s,s);
      ctx.lineCap=ctx.lineJoin='round';
      ctx.lineWidth=Math.max(.95,3.8/view.z);
      ctx.strokeStyle='#321803ce';
      ctx.stroke(page.path);
      ctx.lineWidth=Math.max(.6,2.2/view.z);
      ctx.strokeStyle='#ffac32';
      ctx.stroke(page.path);
      ctx.restore();
    }
  }
  return {draw,load,set,get enabled(){return enabled;}};
})();
