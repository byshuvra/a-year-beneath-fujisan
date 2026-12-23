precision highp float;
uniform sampler2D uScene;
uniform vec2 uResolution;
const vec2 grid=vec2(180.,320.);
vec3 cell(vec2 p){return texture2D(uScene,(clamp(p,vec2(0.),grid-1.)+.5)/grid).rgb;}
void main(){
  vec2 position=gl_FragCoord.xy/uResolution*grid;
  vec2 i=floor(position),offset=fract(position)-.5;
  vec3 rgb=cell(i);
  float k=1.-smoothstep(.326,.51,length(offset));
  float mask=.055+.945*k;
  vec3 near=(cell(i+vec2(-1.,0.))+cell(i+vec2(1.,0.))+cell(i+vec2(0.,1.))+cell(i+vec2(0.,-1.)))*.25;
  vec3 far=(cell(i+vec2(2.,2.))+cell(i+vec2(-2.,2.))+cell(i+vec2(2.,-2.))+cell(i+vec2(-2.,-2.)))*.25;
  vec3 bloom=max((rgb+near+far)/3.-.62,vec3(0.))*1.18;
  // Match the native six-pixel, luminous dot geometry at any viewport
  // without scaling a tiny video. At very small widths, soften aliasing.
  float tiny=smoothstep(1.5,3.8,uResolution.x/grid.x);
  mask=mix(.71,mask,tiny);
  gl_FragColor=vec4(min(rgb*mask+(rgb*.50+near*.50)*.23+bloom,1.),1.);
}
