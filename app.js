const $=id=>document.getElementById(id);
const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const monthNames=["January","February","March","April","May","June","July","August","September","October","November","December"];
const days=[31,28,31,30,31,30,31,31,30,31,30,31];
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)};
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=(x,n)=>((x%n)+n)%n;
const pulse=(a,b,c,d,x)=>smooth(a,b,x)*(1-smooth(c,d,x));
let canvas=$("landscape");
let state={month:3.30,hour:12,ambient:7,motion:!reduce,year:false,clock:false};
let renderer,meta,ready=false,raf=0,last=0,lastPaint=0,frameCount=0,frameSince=0,needsPaint=true,lastLabels=0;

function seasonal(month){
  const m=wrap(month,12);
  const wet=smooth(4.74,5.54,m)*smooth(6.84,6.09,m);
  const winter=1-smooth(1.15,2.85,m)*smooth(11.92,10.42,m);
  let label,jp,short,detail,icon;
  if(m<1.7||m>=11){label="Winter stillness";jp="冬";short="WINTER";detail="Snow, bare branches & a quiet lake";icon="❄";}
  else if(m<2.75){label="The first thaw";jp="早春";short="THAW";detail="Snow recedes and the first buds appear";icon="❋";}
  else if(m<4.15){label="Cherry blossom";jp="春";short="SAKURA";detail="Spring · blossoming cherry trees";icon="✿";}
  else if(m<5.05){label="Fresh green";jp="新緑";short="FRESH GREEN";detail="Petals give way to new leaves";icon="❧";}
  else if(wet>.30){label="The rainy season";jp="梅雨";short="TSUYU";detail="Clouds veil Fuji; rain ripples on the lake";icon="☂";}
  else if(m<8.5){label="Summer breeze";jp="夏";short="SUMMER";detail="Lush foliage and sunlit water";icon="☀";}
  else {label="Autumn colours";jp="秋";short="MOMIJI";detail="Amber and scarlet foliage";icon="❧";}
  return {m,wet,winter,label,jp,short,detail,icon};
}
function dayNight(hour){
 const h=wrap(hour,24);
 const night=1-smooth(4.5,8.2,h)*(1-smooth(16.6,20.2,h));
 let detail,icon,label;
 if(h<4.5||h>=20.2){detail="A quiet moonlit shore";icon="☾";label="Moonlight";}
 else if(h<8.2){detail="Dawn over Mount Fuji";icon="◒";label="Morning light";}
 else if(h<16.6){detail="Bright midday";icon="☀";label="Daylight";}
 else {detail="Evening settles in";icon="◐";label="Twilight";}
 return {h,night,detail,icon,label};
}
function formatMoment(month){
 const m=wrap(month,12),i=Math.floor(m),d=Math.min(days[i],1+Math.floor((m-i)*days[i]));
 return {full:monthNames[i]+" "+d,compact:monthNames[i].slice(0,3).toUpperCase()+" "+String(d).padStart(2,"0")};
}
function formatTime(hour){const minutes=Math.round(wrap(hour,24)*60)%1440;return String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");}
function interpolation(month){
 const m=wrap(month,12),ar=meta.months;let i=0;
 while(i+1<ar.length&&ar[i+1]<=m)i++;
 const j=(i+1)%ar.length,end=j===0?12:ar[j],f=sat((m-ar[i])/(end-ar[i]));
 return {i,j,f};
}
const vertex="attribute vec2 aPos; void main(){gl_Position=vec4(aPos,0.,1.);}";
function fetchText(p){return fetchTimed(p,"text");}
function fetchTimed(p,type="text",ms=20000){const control=new AbortController(),timeout=setTimeout(()=>control.abort(),ms);return fetch(p,{signal:control.signal}).then(r=>{if(!r.ok)throw Error(p+": "+r.status);return r[type]();}).finally(()=>clearTimeout(timeout));}
function loadImage(p,ms=28000){return new Promise((res,rej)=>{const i=new Image();let done=false;const finish=(e)=>{if(done)return;done=true;clearTimeout(timer);i.onload=i.onerror=null;if(e){i.src="";rej(e);}else res(i);};const timer=setTimeout(()=>finish(Error("Asset timed out: "+p)),ms);i.onload=()=>finish();i.onerror=()=>finish(Error("Asset could not load: "+p));i.src=p;});}
const makeCanvas=(w,h)=>Object.assign(document.createElement("canvas"),{width:w,height:h});

class GLRender {
 constructor(el,assets,frag,dot){
   this.el=el;const gl=el.getContext("webgl",{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true,powerPreference:"low-power"});
   if(!gl)throw new Error("WebGL unavailable");
   this.gl=gl;
   const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);if(assets.some(img=>img.naturalWidth>max||img.naturalHeight>max))throw Error("Atlas exceeds device texture limit");
   const shader=(type,s)=>{const sh=gl.createShader(type);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh;};
   const build=(src)=>{const pg=gl.createProgram();gl.attachShader(pg,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(pg,shader(gl.FRAGMENT_SHADER,src));gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pg));return pg;};
   this.scene=build(frag);this.dots=build(dot);
   this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
   this.images=assets.map(img=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);return t});
   this.color=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.color);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,180,320,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   this.fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.color,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error("Incomplete scene framebuffer");
   this.u=new Map();if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("WebGL resource initialization failed");
 }
 uniform(pg,name){const key=(pg===this.scene?"s":"d")+name;if(!this.u.has(key))this.u.set(key,this.gl.getUniformLocation(pg,name));return this.u.get(key);}
 bind(pg){const g=this.gl;g.useProgram(pg);g.bindBuffer(g.ARRAY_BUFFER,this.buffer);const i=g.getAttribLocation(pg,"aPos");g.enableVertexAttribArray(i);g.vertexAttribPointer(i,2,g.FLOAT,false,0,0);}
 resize(){const r=this.el.getBoundingClientRect();let d=Math.min(2,devicePixelRatio||1);const w=Math.max(180,Math.min(1080,Math.round(r.width*d)));const h=Math.round(w*16/9);if(this.el.width!==w||this.el.height!==h){this.el.width=w;this.el.height=h;}}
 render(season,light,it,t){
   const g=this.gl,u=(p,n)=>this.uniform(p,n),s=this.scene;
   this.resize();g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.viewport(0,0,180,320);this.bind(s);
   ["uDay","uNightAtlas","uDepth"].forEach((name,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,this.images[i]);g.uniform1i(u(s,name),i)});
   g.uniform2f(u(s,"uTiles"),meta.columns,meta.rows);g.uniform2f(u(s,"uIndices"),it.i,it.j);
   const values={uBlend:it.f,uNight:light.night,uWet:season.wet,uWinter:season.winter,uMonth:season.m,uHour:light.h,uTime:t};
   for(const [k,v] of Object.entries(values))g.uniform1f(u(s,k),v);
   g.drawArrays(g.TRIANGLE_STRIP,0,4);
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,this.el.width,this.el.height);this.bind(this.dots);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.color);g.uniform1i(u(this.dots,"uScene"),0);g.uniform2f(u(this.dots,"uResolution"),this.el.width,this.el.height);g.drawArrays(g.TRIANGLE_STRIP,0,4);
 }
}
class CanvasRender {
 constructor(el,images){this.el=el;this.ctx=el.getContext("2d",{alpha:false});if(!this.ctx)throw Error("Canvas unavailable");this.assets=images;this.cell=makeCanvas(180,320);this.c=this.cell.getContext("2d");this.alt=makeCanvas(180,320);this.a=this.alt.getContext("2d");}
 drawCell(ctx,img,i,alpha){ctx.globalAlpha=alpha;const w=img.naturalWidth/meta.columns,h=img.naturalHeight/meta.rows;ctx.imageSmoothingEnabled=false;ctx.drawImage(img,(i%meta.columns)*w,Math.floor(i/meta.columns)*h,w,h,0,0,180,320);}
 render(season,day,ix,t){
   const r=this.el.getBoundingClientRect(),w=Math.max(180,Math.min(1080,Math.round(r.width*Math.min(devicePixelRatio||1,2)))),h=Math.round(w*16/9);
   if(w!==this.el.width||h!==this.el.height){this.el.width=w;this.el.height=h;}
   this.c.clearRect(0,0,180,320);this.a.clearRect(0,0,180,320);
   this.drawCell(this.c,this.assets[0],ix.i,1);this.drawCell(this.c,this.assets[0],ix.j,ix.f);
   this.drawCell(this.a,this.assets[1],ix.i,1);this.drawCell(this.a,this.assets[1],ix.j,ix.f);
   this.c.globalAlpha=day.night;this.c.drawImage(this.alt,0,0);this.c.globalAlpha=1;
   // Low-resource fallback retains genuine seasonal/light interpolation, a
   // moving rainfall/snow layer and water luminance, but no depth wildlife.
   this.c.fillStyle="rgba(220,235,242,.37)";
   for(let j=0;j<32;j++){
     let x=wrap(j*79.19+(season.winter>season.wet?t*.8:-t*1.7),180),y=wrap(j*49.1+t*(season.winter>season.wet?5:64),320);
     this.c.globalAlpha=Math.max(season.wet,season.winter)*.6;this.c.fillRect(x,y,1,season.winter>season.wet?1:3);
   }
   this.c.globalAlpha=1;
   this.ctx.imageSmoothingEnabled=false;this.ctx.drawImage(this.cell,0,0,w,h);
   let pitch=w/180;if(pitch>2.2){this.ctx.fillStyle="#07111a";this.ctx.globalAlpha=.22;for(let i=1;i<180;i++)this.ctx.fillRect(i*pitch-.26,0,.52,h);for(let j=1;j<320;j++)this.ctx.fillRect(0,j*pitch-.26,w,.52);this.ctx.globalAlpha=1;}
 }
}
function showLoading(message,error=false){$("loading").hidden=false;$("loading").replaceChildren();const span=document.createElement("span");span.textContent=message;if(!error){const s=document.createElement("span");s.className="spinner";$("loading").append(s);} $("loading").append(span);if(error){const button=document.createElement("button");button.type="button";button.textContent="Retry";button.addEventListener("click",init,{once:true});$("loading").append(button);}}
let fallbackAssets=null,initializing=false;
function firstFrame(r){r.render(seasonal(state.month),dayNight(state.hour),interpolation(state.month),state.ambient);if(r.gl&&(r.gl.isContextLost()||r.gl.getError()!==r.gl.NO_ERROR))throw Error("WebGL first frame failed");}
function swapRenderer(next,el){const active=canvas;canvas.replaceWith(el);canvas=el;renderer=next;ready=true;$("scenePoster").hidden=true;$("loading").hidden=true;mark();if(active!==el&&active.id==="landscape"&&active.isConnected)active.remove();}
function useCanvas(assets,lightweight=true){const el=canvas.cloneNode();const next=new CanvasRender(el,assets);firstFrame(next);swapRenderer(next,el);$("engineLabel").textContent=lightweight?"CANVAS 2D · LIGHTWEIGHT MODE":"CANVAS 2D · NATIVE CELL ATLAS";$("liveNote").textContent="Seasonal and daylight controls remain available in lightweight mode; wildlife and some glow effects are simplified.";}
function recoverCanvas(){if(!fallbackAssets)return;try{useCanvas(fallbackAssets,true);}catch(e){ready=false;$("scenePoster").hidden=false;showLoading("Live rendering is unavailable. Preview shown.",true);$("engineLabel").textContent="PREVIEW MODE";}}
function useGL(assets,frag,dot){const el=canvas.cloneNode(),next=new GLRender(el,assets,frag,dot);firstFrame(next);el.addEventListener("webglcontextlost",e=>{e.preventDefault();if(canvas===el)recoverCanvas();});swapRenderer(next,el);$("engineLabel").textContent="LIVE WEBGL · NATIVE CELL ATLAS";$("liveNote").textContent="Drag either slider to stay in a moment. Watch the water, foliage, rain and snow continue to move.";}

function syncLabels(){
 const s=seasonal(state.month),d=dayNight(state.hour),m=formatMoment(state.month),hour=formatTime(state.hour);
 $("seasonOutput").textContent=m.full;$("sceneDate").textContent=m.compact;$("seasonName").textContent=s.label;$("seasonDetail").textContent=s.detail;$("weatherIcon").textContent=s.icon;$("sceneJP").textContent=s.jp;$("sceneName").textContent=s.short;
 $("clockOutput").textContent=hour;$("sceneClock").textContent=hour;$("clockDetail").textContent=d.detail;$("lightIndicator").textContent=d.label;$("skyIcon").textContent=d.icon;
 $("season").value=state.month;$("clock").value=state.hour;
 $("playYear").setAttribute("aria-pressed",String(state.year));$("playYear").textContent=state.year?"Ⅱ  Pause year":"▷  Play year";
 $("motionToggle").setAttribute("aria-pressed",String(state.motion));$("motionToggle").textContent=state.motion?"Pause breeze":"Resume breeze";
 for(const b of document.querySelectorAll("[data-month]")){const x=+b.dataset.month;b.classList.toggle("is-selected",Math.abs(x-state.month)<.85);}
 for(const b of document.querySelectorAll("[data-hour]"))b.classList.toggle("is-selected",Math.abs(+b.dataset.hour-state.hour)<1.05);
}
function render(t){
 if(!ready)return;const s=seasonal(state.month),d=dayNight(state.hour),i=interpolation(state.month);
 try{renderer.render(s,d,i,state.ambient);if(renderer.gl&&renderer.gl.isContextLost())recoverCanvas();}catch(e){console.warn("Live frame failed:",e.message);recoverCanvas();}
 frameCount++;if(!frameSince)frameSince=t;
 if(t-frameSince>=1300){const fps=frameCount*1000/(t-frameSince);$("frameLabel").textContent="180×320 CELLS · "+(state.motion||state.year||state.clock?Math.round(fps)+" FPS":"STILL");frameCount=0;frameSince=t;}
}
function loop(t){
 const dt=last?Math.min(.12,(t-last)/1000):0;last=t;
 if(state.motion)state.ambient+=dt;
 if(state.year)state.month=wrap(state.month+dt*12/60,12);
 if(state.clock)state.hour=wrap(state.hour+dt*24/48,24);
 const running=state.year||state.clock||state.motion;
 if(ready&&(needsPaint||(running&&t-lastPaint>32))){render(t);lastPaint=t;needsPaint=false;if(t-lastLabels>100){syncLabels();lastLabels=t;}}
 raf=requestAnimationFrame(loop);
}
function mark(){needsPaint=true;syncLabels();}
function setMonth(value){state.month=Number(value);state.year=false;mark();}
function setHour(value){state.hour=Number(value);state.clock=false;$("cycleClock").checked=false;mark();}
$("season").addEventListener("input",e=>setMonth(e.target.value));$("clock").addEventListener("input",e=>setHour(e.target.value));
for(const b of document.querySelectorAll("[data-month]"))b.addEventListener("click",()=>setMonth(b.dataset.month));for(const b of document.querySelectorAll("[data-hour]"))b.addEventListener("click",()=>setHour(b.dataset.hour));
$("playYear").addEventListener("click",()=>{state.year=!state.year;mark()});
$("motionToggle").addEventListener("click",()=>{state.motion=!state.motion;mark()});
$("cycleClock").addEventListener("change",e=>{state.clock=e.target.checked;mark()});
$("fullscreen").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(canvas.parentElement.requestFullscreen)await canvas.parentElement.requestFullscreen();else window.scrollTo({top:canvas.offsetTop,behavior:"smooth"});}catch(e){$("liveNote").textContent="Fullscreen is unavailable in this browser.";}mark()});
window.addEventListener("resize",mark,{passive:true});document.addEventListener("fullscreenchange",mark);
document.addEventListener("visibilitychange",()=>{last=0;needsPaint=true});
let activeSource="native",sourceCache={};
async function source(type){activeSource=type;const p=type==="native"?"./source/dotscape/scenes/portrait.py":"./shader.glsl";$("sourceFile").textContent=p.split("/").pop();
 for(const b of document.querySelectorAll("[data-source]"))b.classList.toggle("active",b.dataset.source===type);
 $("sourceStatus").textContent="LOADING SOURCE";try{const txt=sourceCache[type]??await fetchText(p);sourceCache[type]=txt;if(activeSource===type){$("sourceText").textContent=txt;$("sourceText").scrollTop=0;$("sourceStatus").textContent=txt.split("\n").length+" LINES · ACTUAL SOURCE";}}
 catch(e){$("sourceText").textContent=String(e);$("sourceStatus").textContent="SOURCE UNAVAILABLE";}
}
$("sourceToggle").addEventListener("click",()=>{const hidden=$("sourcePane").hidden;$("sourcePane").hidden=!hidden;$("sourceToggle").setAttribute("aria-expanded",String(hidden));$("sourceToggle").textContent=hidden?"Hide code ⌘":"View code ⌘";if(hidden){source(activeSource);$("sourcePane").scrollIntoView?.({block:"start",behavior:reduce?"auto":"smooth"});}});
for(const b of document.querySelectorAll("[data-source]"))b.addEventListener("click",()=>source(b.dataset.source));
let songUrl=null,cues=[],lyricOn=false;const music=$("music");
const officialTrackToggle=$("officialTrackToggle"),officialTrackPlayer=$("officialTrackPlayer");
function closeOfficialTrack(){
 officialTrackPlayer.replaceChildren();officialTrackPlayer.hidden=true;
 officialTrackToggle.textContent="▷ Open official player";officialTrackToggle.setAttribute("aria-pressed","false");
}
officialTrackToggle.addEventListener("click",()=>{
 if(!officialTrackPlayer.hidden){closeOfficialTrack();return;}
 music.pause();
 const frame=document.createElement("iframe");
 frame.title="Apocalypse by Cigarettes After Sex — official Bandcamp player";
 frame.src="https://bandcamp.com/EmbeddedPlayer/v=2/track=1177315543/size=small/bgcol=333333/linkcol=9ec5bd/transparent=true/";
 frame.setAttribute("allow","autoplay");
 officialTrackPlayer.replaceChildren(frame);officialTrackPlayer.hidden=false;
 officialTrackToggle.textContent="Close official player";officialTrackToggle.setAttribute("aria-pressed","true");
});
music.addEventListener("play",closeOfficialTrack);

function parseLRC(input){
 const offset=Number((input.match(/\[offset:([+-]?\d+)\]/i)||[])[1]||0)/1000, entries=[];
 for(const line of input.replace(/^\uFEFF/,"").split(/\r?\n/)){
   const stamps=[...line.matchAll(/\[(\d+):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)];if(!stamps.length)continue;
   const text=line.replace(/\[(\d+):(\d{1,2})(?:[.:](\d{1,3}))?\]/g,"").trim();
   for(const s of stamps)entries.push({time:Number(s[1])*60+Number(s[2])+(s[3]?Number("0."+s[3]):0)+offset,text});
 }
 return entries.sort((a,b)=>a.time-b.time);
}
window.addEventListener("pagehide",()=>{if(songUrl)URL.revokeObjectURL(songUrl)});
$("audioFile").addEventListener("change",e=>{const f=e.target.files[0];if(!f)return;music.pause();if(songUrl)URL.revokeObjectURL(songUrl);songUrl=URL.createObjectURL(f);music.src=songUrl;music.hidden=false;$("audioName").textContent=f.name;$("musicToggle").disabled=false;$("audioStatus").textContent="Audio ready. Playback is local only."});
$("lrcFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>2000000)throw Error("Lyrics file is too large.");cues=parseLRC(await f.text());if(!cues.length)throw Error("No timed lyric lines. Choose a valid LRC file.");$("lrcName").textContent=f.name;$("lyricToggle").disabled=false;$("audioStatus").textContent=cues.length+" synced lines loaded locally.";}catch(err){cues=[];$("lyricToggle").disabled=true;$("audioStatus").textContent=err.message;}});
$("musicToggle").addEventListener("click",async()=>{try{if(music.paused)await music.play();else music.pause()}catch(e){$("audioStatus").textContent="Couldn't play this audio file in your browser.";}});
$("lyricToggle").addEventListener("click",()=>{lyricOn=!lyricOn;$("lyricToggle").textContent=lyricOn?"Lyrics on":"Lyrics off";$("lyricToggle").setAttribute("aria-pressed",String(lyricOn));showLyric()});
function showLyric(){let index=-1;for(let i=0;i<cues.length&&cues[i].time<=music.currentTime;i++)index=i;
 $("lyrics").textContent=index<0?"":cues[index].text;$("lyrics").hidden=!lyricOn||index<0||!cues[index].text;
}
["timeupdate","seeked","play","pause","ended"].forEach(name=>music.addEventListener(name,()=>{$("musicToggle").textContent=music.paused?"Play music":"Pause music";$("musicToggle").setAttribute("aria-pressed",String(!music.paused));showLyric()}));
music.addEventListener("error",()=>{$("audioStatus").textContent="This audio format may not be supported by your browser.";});
async function init(){
 if(initializing)return;initializing=true;
 if(!ready)showLoading("Preparing the live landscape…");
 try{
   meta=await fetchTimed("./assets/atlas.json","json",12000);
   // Make the complete lightweight day/night experience available first.
   try{
     const lite=await Promise.all([loadImage("./assets/day-lite.webp",15000),loadImage("./assets/night-lite.webp",15000)]);
     fallbackAssets=lite;useCanvas(lite,true);
   }catch(e){console.warn("Lightweight assets unavailable:",e.message);}
   // Never let slow high-detail assets block a usable landscape.
   const [day,night]=await Promise.all([loadImage("./assets/day.webp"),loadImage("./assets/night.webp")]);
   fallbackAssets=[day,night];
   if(!ready)useCanvas(fallbackAssets,false);
   try{
     const [depth,frag,dot]=await Promise.all([loadImage("./assets/depth.png",20000),fetchText("./shader.glsl"),fetchText("./dot.glsl")]);
     useGL([day,night,depth],frag,dot);
   }catch(e){console.warn("Using Canvas 2D fallback:",e.message);useCanvas(fallbackAssets,false);}
 }catch(e){console.warn("Landscape asset load failed:",e.message);if(!ready){$("scenePoster").hidden=false;showLoading("Live landscape could not load. Preview shown.",true);$("engineLabel").textContent="PREVIEW MODE";}else{$("liveNote").textContent="Lightweight mode is ready. High-detail artwork could not load on this connection.";}}
 finally{initializing=false;}
}
window.fuji={getState:()=>({...state,season:seasonal(state.month),lighting:dayNight(state.hour),renderer:renderer?.constructor.name||"Preview",sourceHash:meta?.nativeSourceSha256}),pauseForTest:()=>{state.motion=false;state.year=false;state.clock=false;state.ambient=7;mark();},parseLRC};
syncLabels();raf=requestAnimationFrame(loop);init();
