(() => {
  'use strict';
  const canvas=document.getElementById('developer-avatar'), reset=document.getElementById('avatar-reset'), fallback=document.getElementById('avatar-fallback');
  if(!canvas)return;
  let ctx;try{ctx=canvas.getContext('2d')}catch(_){}
  if(!ctx){canvas.classList.add('hidden');fallback.classList.remove('hidden');reset.disabled=true;return}
  const TAU=2*Math.PI,motion=matchMedia('(prefers-reduced-motion: reduce)');
  const colors=[
    [[85,32,29],[205,128,71],[255,221,155]],
    [[14,59,64],[46,149,122],[186,246,200]],
    [[37,25,83],[127,101,194],[221,210,255]],
    [[19,43,83],[64,143,207],[189,238,255]],
    [[61,28,57],[181,86,132],[255,199,195]]
  ];
  const lightColors=['#edb882','#93e7c4','#bdb0ff','#97d9ff','#ffa8cb'];
  let width=0,height=0,dpr=1,angle=-.13,tilt=.65,time=0,selected=0,projects=[],selectCallback=()=>{},points=[],pointer=null,hover=-1,frame=0,last=0,visible=true;
  const initialAngles=[-2.18,.76,2.18,-.45,3.00,1.45,-1.4,2.75,.25,-2.8,2.4,-.8];
  let randomSeed=20973;
  function rand(){randomSeed=(Math.imul(1664525,randomSeed)+1013904223)>>>0;return randomSeed/4294967296}
  const stars=Array.from({length:240},()=>({x:rand(),y:rand(),r:.25+rand()*1.3,alpha:.15+rand()*.67}));
  const mix=(a,b,t)=>a+(b-a)*t;
  function sprite(palette,tone,star=false){
    const side=192,c=document.createElement('canvas');c.width=c.height=side;
    const g=c.getContext('2d'),img=g.createImageData(side,side),pixels=img.data;
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const nx=(x+.5-side/2)/(side/2-1),ny=(y+.5-side/2)/(side/2-1),r2=nx*nx+ny*ny;
      if(r2>=1)continue;
      const nz=Math.sqrt(1-r2),lat=Math.asin(ny),lon=Math.atan2(nx,nz);
      const w=Math.sin(10*lon+2*Math.sin(lat*9))+Math.sin(lat*18+3*Math.sin(lon*6))+Math.sin(23*lon+11*lat)*.36;
      const noise=Math.sin(61*lon+79*lat)*Math.sin(57*lat-39*lon);
      const band=.5+.35*Math.sin(lat*(tone===2?24:15)+w*1.2)+.09*noise;
      let u=star?.48+.23*w+.08*noise:tone===1?.45+.29*Math.sin(3.5*lon+w+lat*5)+.11*noise:band;
      u=Math.max(0,Math.min(1,u));
      const a=u<.5?palette[0]:palette[1],b=u<.5?palette[1]:palette[2],f=u<.5?u*2:(u-.5)*2;
      const lum=star?.95+.05*nz:Math.max(.085,.10+.9*Math.max(0,-.52*nx-.55*ny+.68*nz));
      const index=(y*side+x)*4;
      for(let k=0;k<3;k++)pixels[index+k]=Math.min(255,mix(a[k],b[k],f)*lum+(star?23:7));
      pixels[index+3]=Math.min(255,(1-Math.sqrt(r2))*255*side/2);
    }
    g.putImageData(img,0,0);return c;
  }
  const sprites=colors.map((c,i)=>sprite(c,i)),sun=sprite([[161,59,15],[255,153,35],[255,242,170]],0,true);
  function project(x,z){
    const px=x*Math.cos(angle)-z*Math.sin(angle),pz=x*Math.sin(angle)+z*Math.cos(angle);
    const scale=Math.min(width*.36,height*.56),persp=4/(4+pz*.5);
    return {x:width*.50+px*scale*persp,y:height*.46+pz*tilt*scale*persp,z:pz,scale:persp,base:scale};
  }
  function glow(x,y,r,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color+'88');g.addColorStop(.34,color+'22');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  }
  function line(a,b,color,w){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
  function ring(radius,active){
    let lastPoint;
    for(let i=0;i<=112;i++){
      const theta=i/112*TAU,p=project(radius*Math.cos(theta),radius*Math.sin(theta));
      if(lastPoint)line(lastPoint,p,active?'#a9bfffa0':p.z>0?'#7b90ba44':'#7b90ba28',active?1.3:.75);
      lastPoint=p;
    }
  }
  function renderPlanet(p){
    const active=p.i===selected,over=p.i===hover,color=lightColors[p.tone],r=p.r;
    if(active||over){glow(p.x,p.y,r*2.9,color);ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(p.x,p.y,r+6,0,TAU);ctx.stroke();}
    if(p.tone===2){
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-.33);ctx.strokeStyle='#c6bbff80';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,r*1.76,r*.44,0,0,TAU);ctx.stroke();ctx.restore();
    }
    ctx.drawImage(sprites[p.tone],p.x-r,p.y-r,r*2,r*2);
    if(active||over){
      ctx.font='600 '+(width<460?13:16)+'px system-ui,sans-serif';
      const name=projects[p.i].name,max=width*.55;
      const tw=Math.min(max,ctx.measureText(name).width+20),x=Math.max(7,Math.min(width-tw-7,p.x-tw/2)),y=Math.max(4,p.y-r-35);
      ctx.fillStyle='#0b1328ec';ctx.strokeStyle=color+'88';ctx.lineWidth=1;
      if(ctx.roundRect){ctx.beginPath();ctx.roundRect(x,y,tw,27,8);ctx.fill();ctx.stroke()}else ctx.fillRect(x,y,tw,27);
      ctx.fillStyle='#f3f6ff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,x+tw/2,y+13.5,tw-14);
    }
  }
  function draw(){
    if(!width||!height)return;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    for(const s of stars){ctx.fillStyle='rgba(198,219,255,'+s.alpha+')';ctx.beginPath();ctx.arc(s.x*width,s.y*height,s.r,0,TAU);ctx.fill()}
    const center=project(0,0);
    const ids=projects.slice(0,11).map((_,i)=>i);
    if(selected>=11&&projects[selected])ids.push(selected);
    const radiusAt=j=>.40+(ids.length===1?.34:j/Math.max(1,ids.length-1)*.88);
    ids.forEach((id,j)=>ring(radiusAt(j),id===selected));
    points=ids.map((i,j)=>{
      const orbit=radiusAt(j),theta=(initialAngles[j%initialAngles.length]+time*(.00010/(.5+orbit)))%TAU;
      const p=project(orbit*Math.cos(theta),orbit*Math.sin(theta));
      const r=Math.min(38,Math.max(13,center.base*(ids.length>7?.105:.14)))*p.scale*(i===selected?1.13:1);
      return {...p,r,i,tone:projects[i].tone};
    });
    const sorted=points.slice().sort((a,b)=>b.z-a.z);
    sorted.filter(p=>p.z>0).forEach(renderPlanet);
    const sr=Math.max(29,Math.min(65,center.base*.24));
    glow(center.x,center.y,sr*3,'#ffaf45');ctx.drawImage(sun,center.x-sr,center.y-sr,sr*2,sr*2);
    sorted.filter(p=>p.z<=0).forEach(renderPlanet);
    // A selected label remains visible even if the planet is behind the star.
    const active=points.find(p=>p.i===selected);
    if(active&&active.z>0&&Math.hypot(active.x-center.x,active.y-center.y)<sr+active.r)renderPlanet(active);
  }
  function resize(){const r=canvas.getBoundingClientRect();width=r.width;height=r.height;dpr=Math.min(window.devicePixelRatio||1,2);
    if(width&&height){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);draw()}}
  function hit(x,y){const r=canvas.getBoundingClientRect(),px=x-r.left,py=y-r.top;return points.slice().sort((a,b)=>a.z-b.z).find(p=>Math.hypot(px-p.x,py-p.y)<p.r+9)}
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0}
  function tick(t){frame=0;if(!visible||document.hidden||motion.matches)return;if(!last||t-last>=33){const dt=last?Math.min(t-last,80):33;last=t;if(!pointer&&hover<0)time+=dt;draw()}frame=requestAnimationFrame(tick)}
  function start(){if(!frame&&visible&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(tick)}
  window.PortfolioUniverse={
    setProjects(list,onSelect){projects=list.map(p=>({name:p.name,tone:Math.max(0,Math.min(4,p.tone|0))}));selectCallback=onSelect;selected=0;draw()},
    select(i){if(projects[i]){selected=i;draw()}}
  };
  canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dist:0};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(pointer&&pointer.id===e.pointerId){const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer.dist+=Math.hypot(dx,dy);angle+=dx*.007;tilt=Math.max(.23,Math.min(.97,tilt+dy*.004));pointer.x=e.clientX;pointer.y=e.clientY;draw()}else{const p=hit(e.clientX,e.clientY);hover=p?p.i:-1;canvas.style.cursor=p?'pointer':'grab';draw()}});
  canvas.addEventListener('pointerup',e=>{if(pointer&&pointer.id===e.pointerId){const click=pointer.dist<7;pointer=null;if(click){const p=hit(e.clientX,e.clientY);if(p)selectCallback(p.i)}}});
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{pointer=null});
  canvas.addEventListener('pointerleave',()=>{hover=-1;draw()});
  canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')angle-=.15;if(e.key==='ArrowRight')angle+=.15;if(e.key==='ArrowUp')tilt=Math.max(.23,tilt-.08);if(e.key==='ArrowDown')tilt=Math.min(.97,tilt+.08);draw()});
  reset.addEventListener('click',()=>{angle=-.13;tilt=.65;time=0;draw()});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(canvas);else window.addEventListener('resize',resize);
  if(typeof IntersectionObserver!=='undefined')new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){draw();start()}else stop()}).observe(canvas);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
  if(motion.addEventListener)motion.addEventListener('change',()=>{if(motion.matches){stop();draw()}else start()});
  resize();start();
})();
