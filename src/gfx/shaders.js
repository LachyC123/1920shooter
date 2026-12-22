// GLSL ES 3.0. All passes run at internal (art) resolution; only `post` touches the real screen.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
`;
const BAYER = `float bayer(vec2 p){ivec2 i=ivec2(mod(p,4.));int k=i.x+i.y*4;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[k])+.5)/16.;}
`;
export const SPRITE_VS = HEAD + `
layout(location=0) in vec2 q; layout(location=1) in vec4 pos; layout(location=2) in vec4 uv; layout(location=3) in vec4 fx; layout(location=4) in vec4 tint; layout(location=5) in float bits;
uniform vec2 view; uniform int mode; uniform vec3 sun; // mode 0 normal, 1 shadow, 2 reflection
out vec2 t; flat out vec4 vuv; flat out vec4 vfx; flat out vec4 vt; flat out int vb; out vec2 sp;
void main(){ // pos: x,y (screen, of the anchor), w,h ; uv: u,v,layer,oy ; fx: ox, sway, phase, clip
  float pad=4.; vec2 sz=pos.zw+vec2(pad*2.,0.); vec2 loc=vec2(fx.x-pad,uv.w)+q*sz; // relative to the anchor
  t=q*sz-vec2(pad,0.); vec2 p=pos.xy+loc;
  if(mode==1){ float h=-loc.y; p=pos.xy+vec2(loc.x+h*sun.x, -h*sun.y); }
  if(mode==2){ p=vec2(pos.x+loc.x, pos.y-loc.y-1.); }
  sp=p; vuv=uv; vfx=vec4(pos.zw,fx.y,fx.z); vt=tint; vb=int(bits+.5);
  gl_Position=vec4(p/view*2.-1.,0.,1.); gl_Position.y*=-1.;
}`;
export const SPRITE_FS = HEAD + BAYER + `
in vec2 t; flat in vec4 vuv; flat in vec4 vfx; flat in vec4 vt; flat in int vb; in vec2 sp; out vec4 o;
uniform sampler2DArray atlas; uniform int mode; uniform float time, night, wind; uniform vec4 player;
void main(){
  vec2 p=floor(t); float h=-(vuv.w+p.y); // px above the anchor
  if(vfx.z>0.){ float a=vfx.z*pow(max(h,0.)/46.,1.25); float g=sin(time*1.1+vfx.w*.7)*.5+.5; p.x+=floor(a*(sin(time*(1.6+vfx.z*.3)+vfx.w+h*.045)*(.5+wind*1.5)+wind*1.6*g)+.5); }
  if(p.x<0.||p.y<0.||p.x>=vfx.x||p.y>=vfx.y) discard;
  if((vb&1)!=0) p.x=vfx.x-1.-p.x;
  vec4 c=texelFetch(atlas,ivec3(vuv.xy+p,vuv.z),0); if(c.a<.01) discard;
  if(mode==1){ o=vec4(1.); return; }
  int a=int(c.a*255.+.5); vec3 k=c.rgb; float em=1.;
  if(mode==0&&(vb&4)!=0){ vec2 d=(sp-player.xy)*vec2(1.,.82); float r=length(d); if(r<player.z&&r/player.z<bayer(sp)*.55+.62) discard; }
  if(a==251&&(vb&2)!=0&&night>.02){ float f=.86+.14*sin(time*2.3+vfx.w*3.); vec3 w=mix(vec3(1.,.62,.24),vec3(1.,.86,.5),clamp(k.b*1.5,0.,1.))*f; k=mix(k,w,min(1.,night*1.6)); em=1.-min(1.,night*1.4); }
  else if(a==252) em=0.;
  k*=vt.rgb; if((vb&8)!=0) k=mix(k,vec3(1.),.72); if((vb&16)!=0) em=0.;
  if((vb&32)!=0&&bayer(sp+vec2(0.,floor(time*6.)))>vt.a) discard;
  if(mode==2){ o=vec4(k,1.); return; }
  o=vec4(k,em);
}`;
export const GROUND_VS = HEAD + `layout(location=0) in vec2 q; uniform vec2 view; uniform vec4 rect; out vec2 t; out vec2 sp;
void main(){ t=q*512.; sp=rect.xy+q*rect.zw; gl_Position=vec4(sp/view*2.-1.,0.,1.); gl_Position.y*=-1.; }`;
export const GROUND_FS = HEAD + BAYER + `
in vec2 t; in vec2 sp; out vec4 o; uniform sampler2D tex, refl, shad, noise, pal; uniform vec2 view, world; uniform float time, wind, night, rain, shadeK; uniform vec3 sky, shadowTint;
float n2(vec2 p){ return texture(noise,p/256.).r; }
void main(){
  vec4 c=texelFetch(tex,ivec2(t),0); int a=int(c.a*255.+.5); vec2 w=floor(world+sp); vec2 s=(floor(sp)+.5)/view; s.y=1.-s.y;
  float sh=texture(shad,s).r*shadeK; vec3 k=c.rgb; float em=1.;
  if(a==200){
    float d=c.r*255.; int b=int(c.b*255.+.5); int pl=b>>5; int an=b&31; vec2 fl=vec2(0.);
    if(an>0){ float th=(float(an-1)/30.)*6.2831853-3.1415926; fl=vec2(cos(th),sin(th)); }
    vec2 u=w-fl*floor(time*14.); float idx=d<7.?5.:d<20.?4.:d<46.?3.:d<96.?2.:1.;
    float r1=n2(vec2(u.x*1.0,u.y*2.6)+vec2(time*3.,time*1.6)), r2=n2(vec2(u.x*1.7+91.,u.y*3.8)-vec2(time*4.2,-time*2.));
    float rip=r1+r2; if(rip>1.17) idx+=1.; else if(rip<.78) idx-=1.;
    if(an>0){ vec2 q=vec2(dot(u,vec2(-fl.y,fl.x)),dot(u,fl)); float st=n2(vec2(q.x*5.5,q.y*.62)); if(st>.70) idx+=1.; }
    float edge=3.5+2.*sin(time*1.4+n2(w*1.4)*9.); if(d<edge) idx=6.5; else if(d>edge+5.&&d<edge+7.5) idx+=1.;
    if(rain>.05){ vec2 g=floor(w/9.); float h=fract(sin(dot(g,vec2(12.9,78.2)))*43758.5); float ph=fract(time*1.3+h); vec2 ce=(g+.5)*9.+vec2(h*4.-2.,h*3.-1.); float rr=length((w-ce)*vec2(1.,1.5)); if(h<rain*.8&&abs(rr-ph*5.)<.7&&ph<.8) idx+=1.5; }
    int foam=int(c.g*255.+.5); if(foam==255){ float f=n2(vec2(w.x*3.,w.y*3.-time*30.)); idx=f>.5?7.:f>.4?6.:idx+1.; }
    if(foam==160) idx-=1.;
    idx=clamp(idx,0.,7.); k=texelFetch(pal,ivec2(int(idx),pl),0).rgb;
    if(pl==5){ em=0.; }
    else {
      vec2 ro=s+vec2(floor(sin(w.y*.55+time*2.2)*1.4+(n2(w*2.+time*9.)-.5)*3.)/view.x,0.); vec4 rf=texture(refl,ro);
      if(d>4.) { if(rf.a>.5&&foam!=255) k=mix(k,rf.rgb*vec3(.62,.78,.86),.5); else k=mix(k,sky,.16); }
      float sp2=n2(w*4.1+vec2(floor(time*3.)*17.,floor(time*3.)*31.)); if(sp2>.86-.05*(1.-night)&&rip>1.02&&d>10.&&foam!=255){ k=mix(k,vec3(1.,.98,.9),.75); em=mix(1.,.35,night); }
    }
    k*=1.-.28*sh;
  } else if(a==201){
    float y=c.r*255./3.; float x=w.x; int pl=int(c.b*255.+.5); float s1=n2(vec2(x*6.3,w.y*.55-time*52.)), s2=n2(vec2(x*3.1+40.,w.y*.34-time*38.));
    float idx=3.+floor((s1*.6+s2*.7)*5.2)-1.; if(y<3.) idx=6.; idx=clamp(idx,2.,7.); k=texelFetch(pal,ivec2(int(idx),min(pl,7)),0).rgb; k*=1.-.2*sh;
  } else { k=mix(k,k*shadowTint,sh); if(a==252) em=0.; if(rain>.2&&n2(w*.55)>.69){ float g=n2(vec2(w.x*2.,w.y*4.)+time*8.); k=mix(k*.8,sky,.22+(g>.62?.2:0.)); } }
  o=vec4(k,em);
}`;
export const LIGHT_VS = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 pos; layout(location=2) in vec4 col; uniform vec2 view; out vec2 d; flat out vec4 c; out vec2 sp;
void main(){ d=q*2.-1.; c=col; sp=pos.xy+d*pos.zw; gl_Position=vec4(sp/view*2.-1.,0.,1.); gl_Position.y*=-1.; }`;
export const LIGHT_FS = HEAD + BAYER + `in vec2 d; flat in vec4 c; in vec2 sp; out vec4 o;
void main(){ float r=length(d); if(r>1.) discard; float v=pow(1.-r,1.45); v=floor(v*9.+bayer(sp)*.9)/9.; o=vec4(c.rgb*v*c.a,1.); }`;
export const POST_VS = HEAD + `layout(location=0) in vec2 q; out vec2 t; void main(){ t=q; gl_Position=vec4(q*2.-1.,0.,1.); }`;
export const POST_FS = HEAD + BAYER + `
in vec2 t; out vec4 o; uniform sampler2D scene, light, noise; uniform vec2 view, world, frac, outSize; uniform float time, scale, cloud, sat, contrast, vig, shaft, under, flash, fade, wipe; uniform vec3 fogCol, lift, gain, shaftCol; uniform vec2 fog, wipeC; uniform vec2 windv;
float n2(vec2 p){ return texture(noise,p/256.).r; }
void main(){
  vec2 px=vec2(t.x,1.-t.y)*outSize/scale+frac; vec2 ip=floor(px); vec2 uv=(ip+.5)/view; uv.y=1.-uv.y;
  vec4 c=texture(scene,uv); vec3 l=texture(light,uv).rgb; vec2 w=ip+world; float by=bayer(w);
  if(cloud>0.){ float n=n2((w+windv*time*9.)*.18)*.62+n2((w+windv*time*9.)*.43+70.)*.38; l*=1.-cloud*step(.5+by*.06,n)*.22-cloud*step(.6+by*.06,n)*.07; }
  if(shaft>0.){ float a=w.x*.42+w.y*.55*sign(shaftCol.r-shaftCol.b+.001); float s=n2(vec2(a*.52,time*.8))*n2(vec2(a*.21+99.,time*.5)); s=floor(s*7.+by*.8)/7.; l+=shaftCol*max(0.,s-.24)*shaft*1.7; }
  float em=1.-c.a; vec3 k=c.rgb*mix(l,vec3(1.),em); k+=c.rgb*em*.12;
  if(fog.x>0.){ float n=n2((w*vec2(1.,1.7)+vec2(time*7.,time*1.4))*.26)*.6+n2((w*vec2(1.,1.9)-vec2(time*11.,0.))*.61+31.)*.4; float f=fog.y+fog.x*smoothstep(.28,.78,n); f=floor(f*10.+by*.85)/10.; k=mix(k,fogCol*(.55+.45*max(l.r,max(l.g,l.b))),clamp(f,0.,.94)*mix(1.,.45,em)); }
  float g=dot(k,vec3(.3,.59,.11)); k=mix(vec3(g),k,sat); k=(k-.5)*contrast+.5; k=k*gain+lift*(1.-g); 
  vec2 v=(ip/view-.5)*vec2(1.,.9); float vv=dot(v,v)*vig; vv=floor(vv*10.+by*.8)/10.; k*=1.-vv*.75;
  k=mix(k,vec3(1.,.98,.94),flash); if(wipe<1.5){ float r=length((ip-wipeC)); if(r>wipe*length(view)*.62+by*6.-3.) k=vec3(.06,.043,.078); }
  o=vec4(mix(k,vec3(.06,.043,.078),fade),1.);
}`;
