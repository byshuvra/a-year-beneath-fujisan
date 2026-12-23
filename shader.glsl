precision highp float;
uniform sampler2D uDay,uNightAtlas,uDepth;
uniform vec2 uTiles;
uniform vec2 uIndices;
uniform float uBlend,uNight,uWet,uWinter,uMonth,uHour,uTime;
const vec2 grid=vec2(180.,320.);
const float PI=3.141592653589793;
float sat(float x){return clamp(x,0.,1.);}
float pulse(float a,float b,float c,float d,float x){return smoothstep(a,b,x)*(1.-smoothstep(c,d,x));}
float rand(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec2 atlasUV(float i,vec2 q){vec2 tile=vec2(mod(i,uTiles.x),floor(i/uTiles.x));return (tile+clamp(q,vec2(.5)/grid,1.-vec2(.5)/grid))/uTiles;}
vec3 seasonal(sampler2D tex,vec2 q){return mix(texture2D(tex,atlasUV(uIndices.x,q)).rgb,texture2D(tex,atlasUV(uIndices.y,q)).rgb,uBlend);}
vec3 lighted(vec2 q){return mix(seasonal(uDay,q),seasonal(uNightAtlas,q),uNight);}
float ellipse(vec2 p,vec2 r){return 1.-smoothstep(.7,1.24,dot(p/r,p/r));}
float petalFall(vec2 p,float year,float tm,bool leaf){
  float amount=0.;
  for(int j=0;j<22;j++){
    float k=float(j),seed=rand(vec2(k+3.,17.));
    float cycle=fract(tm*(.017+.009*seed)+rand(vec2(k,9.)));
    float x=18.+rand(vec2(k+25.,5.))*144.+sin(cycle*11.+k)*6.+cycle*(leaf?11.:-9.);
    float y=49.+rand(vec2(k,7.))*68.+cycle*195.;
    vec2 v=p-vec2(x,y);
    float sway=.3+.7*abs(sin(tm*2.+k));
    float leafShape=ellipse(v,vec2((leaf?1.18:.73)*sway,leaf?.75:.62));
    amount=max(amount,leafShape*pulse(0.,.12,.84,1.,cycle)*(0.32+.48*seed)*year);
  }
  return amount;
}
void main(){
  vec2 q=vec2(gl_FragCoord.x/grid.x,1.-gl_FragCoord.y/grid.y), p=q*grid;
  vec3 d=seasonal(uDepth,q);
  float lake=d.r*pulse(173.8,176.,221.,225.,p.y);
  float flight=d.g;
  float foliage=d.b;
  vec3 base=lighted(q);
  // Native reflected colors remain the basis. Small displacement only inside
  // the actual open-water depth mask, so benches and trees never ripple.
  float wave=sin(p.y*1.23+p.x*.067-uTime*.91)+.38*sin(p.x*.21+p.y*.42+uTime*.66);
  vec2 offset=vec2(wave*1.25+sin(uTime*.54+p.y*.23),sin(p.x*.05-uTime*.38+p.y*.44)*.43)/grid;
  float safeLake=seasonal(uDepth,q+offset).r;
  base=mix(base,lighted(q+offset),lake*safeLake*(.40+.18*uWet-.15*uWinter));
  float sunX=mix(73.,98.,uNight);
  float glint=pow(sat(.5+.5*sin(p.y*1.64+p.x*.13-uTime*1.4+sin(p.x*.22)*1.7)),8.);
  glint*=.30+.70*rand(floor(p));
  glint*=exp(-pow(abs(p.x-sunX)/max(1.,9.+(p.y-174.)*.27),1.4));
  base+=lake*glint*(1.-uWet)*(.085-.055*uWinter)*mix(vec3(1.,.88,.58),vec3(.48,.69,1.),uNight);
  // Low-frequency foliage shimmer lives inside native canopy geometry.
  float shimmer=sin(p.x*.19+p.y*.27-uTime*.62)*.007+sin(p.x*.69-uTime*.37)*.006;
  vec2 wind=vec2(sin(p.x*.23+p.y*.16+uTime*1.1)*.85,sin(p.x*.19-uTime*.77)*.33)/grid;
  float edgeSafe=seasonal(uDepth,q+wind).b;
  base=mix(base,lighted(q+wind),foliage*edgeSafe*(1.-uWinter)*.42);
  base+=foliage*shimmer*(1.-uWet)*(1.-uWinter*.7)*(1.-uNight*.75)*vec3(.93,1.,.75);

  // Lake life, drawn in the same logical 180x320 geometry with V23 dynamic branch depth
  // masks; foreground cabin/bench/standing vegetation correctly occlude it.
  float warm=(1.-smoothstep(.20,.68,uWet))*(1.-smoothstep(.20,.67,uWinter))*(1.-uNight*.76);
  for(int j=0;j<3;j++){
    float k=float(j), angle=uTime*(.072+.022*k)+k*2.63;
    vec2 center=vec2(72.+(39.-4.*k)*sin(angle),203.+5.4*cos(angle)+k*3.);
    vec2 v=p-center;
    float direction=sign(cos(angle)+.0001);
    v.x*=direction;
    v.y+=sin(uTime*3.0+k)*sat(-v.x/4.)*.42;
    float body=ellipse(v-vec2(.3,0.),vec2(2.9,.95));
    float tail=ellipse(v+vec2(3.0,0.),vec2(1.,.50));
    vec3 clr=mix(vec3(.75,.37,.15),vec3(.91,.76,.46),sat(sin(v.x*1.6+k)*.7+.5));
    base=mix(base,clr,sat(body+.6*tail)*lake*warm*.43);
  }
  // White adult and ducklings use the exact seasonal occlusion mask.
  float cycle=fract(uTime/45.);
  for(int j=0;j<4;j++){
    float k=float(j),size=j==0?1.:.61;
    vec2 center=vec2(-8.+170.*cycle-7.*k,194.+sin(uTime*.40+k*.7)*.75+k*.40);
    vec2 dp=(p-center)/size;
    float duckVis=pulse(0.,.10,.92,1.,cycle)*warm*lake;
    float body=ellipse(dp-vec2(0.,.1),vec2(2.8,1.28));
    float head=ellipse(dp-vec2(1.96,-1.42),vec2(.9,.9));
    float bill=ellipse(dp-vec2(2.95,-1.27),vec2(.64,.28));
    float wake=(1.-smoothstep(.18,.58,abs(abs(dp.y)-.21*abs(dp.x))))*pulse(-10.,-7.,-3.,-1.,dp.x);
    base=mix(base,vec3(.70,.81,.78),wake*duckVis*.23);
    base=mix(base,vec3(.99,.98,.94),sat(body+head)*duckVis);
    base=mix(base,vec3(.93,.57,.21),bill*duckVis);
    base=mix(base,vec3(.12,.12,.12),ellipse(dp-vec2(2.24,-1.61),vec2(.23))*duckVis);
  }
  // High parabolic lake fish arcs and separate landing rings.
  for(int j=0;j<2;j++){
    float k=float(j),event=mod(uTime+4.+k*7.3,16.+k*2.);
    float f=clamp(event/2.10,0.,1.); float x0=46.+k*38.,y0=203.+k*6.;
    vec2 arc=vec2(x0+35.*f,y0-91.*f*(1.-f));
    vec2 fv=p-arc;float tangent=atan(-91.*(1.-2.*f),35.);
    vec2 rr=vec2(dot(fv,vec2(cos(tangent),sin(tangent))),dot(fv,vec2(-sin(tangent),cos(tangent))));
    float jump=sat(ellipse(rr,vec2(2.8,.85))+ellipse(rr+vec2(3.,0.),vec2(.65,1.1))*.70)*pulse(0.,.08,.92,1.,f)*flight*warm;
    base=mix(base,vec3(.73,.83,.90),jump);
    float splash0=(1.-smoothstep(.27,.8,abs(length((p-vec2(x0,y0))*vec2(1.,2.2))-event*4.8)))*pulse(0.,.1,1.2,1.8,event);
    float splash1=(1.-smoothstep(.27,.8,abs(length((p-vec2(x0+35.,y0))*vec2(1.,2.2))-(event-2.1)*4.8)))*pulse(2.1,2.2,3.3,3.9,event);
    base+=lake*(splash0+splash1)*warm*vec3(.10,.16,.22);
  }
  float flySeason=pulse(2.3,3.,8.,9.,uMonth)*warm;
  for(int j=0;j<3;j++){
    float k=float(j);vec2 bp=p-vec2(38.+38.*k+7.*sin(uTime*.34+k),223.+k*7.+3.*cos(uTime*.51+k));
    float span=.3+.8*abs(sin(uTime*8.+k*2.));
    float wings=ellipse(vec2(abs(bp.x)-span,bp.y),vec2(.65,.85));
    base=mix(base,mix(vec3(.98,.66,.23),vec3(.51,.76,.89),step(1.5,k)),wings*flight*flySeason*.85);
  }
  // Soft independent precipitation; previous film uses the same seasons,
  // and these actual browser cells continue to fall even with month held.
  vec2 column=vec2(floor(p.x/2.),0.);
  float r=rand(column+vec2(7.,13.));
  float ry=mod(p.y+p.x*.8-uTime*(53.+22.*r)+r*870.,55.+49.*r);
  float rain=(1.-smoothstep(.4,1.8,abs(p.x-(floor(p.x/2.)*2.+1.))))*(1.-smoothstep(1.6,3.8,ry))*step(.32,r);
  base=mix(base,vec3(.78,.88,.95),rain*uWet*.30*(1.-uNight*.5));
  // Open-water raindrop ring, a seeded moving lattice of real expanding
  // ellipses with individually decaying amplitude.
  for(int j=0;j<12;j++){
    float k=float(j),seed=rand(vec2(k+3.,37.));
    vec2 center=vec2(23.+103.*rand(vec2(k,28.)),177.+41.*rand(vec2(k,9.)));
    float progress=fract(uTime*(.53+.22*seed)+seed);
    float rr=length((p-center)*vec2(1.,2.75));
    float ring=(1.-smoothstep(.16,.65,abs(rr-(.6+progress*(3.+2.*seed)))))*pulse(0.,.12,.58,1.,progress);
    base=mix(base,vec3(.78,.88,.93),ring*lake*uWet*.34*(1.-uNight*.5));
  }
  float snow=0.;
  for(int j=0;j<20;j++){
    float k=float(j),r=rand(vec2(k,55.));
    float yy=mod(rand(vec2(k,18.))*348.+uTime*(4.+5.*r),348.)-14.;
    float xx=mod(rand(vec2(k+33.,55.))*180.+5.*sin(uTime*.4+k)+uTime*.7,180.);
    snow=max(snow,ellipse(p-vec2(xx,yy),vec2(.44+.26*r))*r*.75);
  }
  base=mix(base,mix(vec3(.92,.96,1.),vec3(.66,.77,.92),uNight),snow*uWinter);
  float blossom=pulse(2.70,3.12,3.80,4.33,uMonth);
  float autumn=pulse(8.25,9.55,10.4,11.2,uMonth);
  float petals=petalFall(p,blossom,uTime,false)*(1.-uWet)*(1.-uNight*.66);
  float leaves=petalFall(p,autumn,uTime,true)*(1.-uWet)*(1.-uNight*.75);
  base=mix(base,vec3(.99,.75,.79),petals);
  base=mix(base,vec3(.90,.50,.22),leaves);
  // A little star twinkle never changes where the mountains or windows are.
  float fire=0.;
  for(int j=0;j<7;j++){
    float k=float(j);vec2 c=vec2(27.+15.*k+3.*sin(uTime*.20+k*1.9),231.+5.*mod(k,4.)+3.*cos(uTime*.30+k*2.1));
    fire=max(fire,ellipse(p-c,vec2(.65))*.32*sat(sin(uTime*.8+k*2.3)));
  }
  base+=fire*flight*uNight*(1.-uWet)*(1.-uWinter)*vec3(.85,.70,.22);
  gl_FragColor=vec4(clamp(base,0.,1.),1.);
}
