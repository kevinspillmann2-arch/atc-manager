/* ATC Manager – picture pipeline of the 3D view.
   The scene is drawn in high dynamic range with depth; from that come screen-space global illumination, reflections on wet ground,
   volumetric clouds with their shadows, haze and bloom. Also here: weather states and the GPU particle systems. */
(function(){'use strict';
const V3=(x,y,z)=>new THREE.Vector3(x,y,z),P3=n=>Array.from({length:n},()=>new THREE.Vector3()),P4=n=>Array.from({length:n},()=>new THREE.Vector4()),lerp=(a,b,t)=>a+(b-a)*t;
// ---------- weather: cov = cloud amount, base/top = cloud height in m, dark = grey of the clouds, sun = direct light, amb = sky light, fog = haze per m, wet = water on the ground, rain = falling rain
const WET={
 schoen:{cov:.36,base:1050,top:2300,dark:.0,sun:1,amb:1,fog:.0000,wet:0,rain:0,storm:0},
 wolkig:{cov:.62,base:900,top:2300,dark:.3,sun:.55,amb:1.0,fog:.00002,wet:0,rain:0,storm:0},
 regen:{cov:.92,base:480,top:2100,dark:.62,sun:.05,amb:.86,fog:.00022,wet:1,rain:.65,storm:0},
 gewitter:{cov:1,base:420,top:3200,dark:.84,sun:.02,amb:.62,fog:.0003,wet:1,rain:1,storm:1},
 nebel:{cov:.8,base:300,top:900,dark:.35,sun:.08,amb:.95,fog:.0021,wet:.35,rain:0,storm:0}};
function weather(){const s={...WET.schoen,flash:0};let next=9;return{s,
 set(k){Object.assign(s,WET[k]||WET.schoen)},
 step(k,dt){const z=WET[k]||WET.schoen,f=1-Math.exp(-dt/7);for(const n in z)s[n]=lerp(s[n],z[n],n==='wet'?1-Math.exp(-dt/(z.wet>s.wet?14:45)):f);
  s.flash*=Math.exp(-dt*5);next-=dt*s.storm;if(next<0&&s.storm>.5){next=9+Math.random()*14;s.flash=1}}}}
// ---------- shared shader code: position from the logarithmic depth buffer, sky colour, cloud density
const HEAD=`precision highp float;precision highp sampler3D;
uniform sampler2D tC,tD,tSky;uniform float uFr;uniform vec3 uCam,uF,uX,uY,uSun,uSR,uSC,uDay;uniform float uNi;uniform float uL,uT;uniform vec2 uPx;uniform float uCov,uBase,uTop,uDark,uSunI,uAmb,uWet,uFog,uFlash;
varying vec2 vUv;
float rawD(vec2 u){return texture2D(tD,u).r;}
float dep(vec2 u){return exp2(rawD(u)*uL)-1.;}
vec3 ray(vec2 u){return uF+(u.x*2.-1.)*uX+(u.y*2.-1.)*uY;}
vec3 toUv(vec3 v){float w=dot(v,uF);return vec3(dot(v,uX)/dot(uX,uX)/w*.5+.5,dot(v,uY)/dot(uY,uY)/w*.5+.5,w);}
float ign(vec2 p){p+=5.588238*uFr;return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// clear sky from the table of the atmosphere, grey under a closed cloud cover
vec3 atm(vec3 d){float a=acos(clamp(dot(normalize(d.xz+vec2(1e-6,0.)),normalize(uSR.xz)),-1.,1.))/3.14159;return texture2D(tSky,vec2(a,sqrt(asin(clamp(d.y,0.,1.))/1.5708)*.996+.002)).rgb;}
vec3 skyC(vec3 d){vec3 c=atm(d);float g=dot(c,vec3(.25,.5,.25));c+=vec3(.0028,.0045,.0095)*uNi+vec3(.017,.012,.008)*uNi*exp(-max(d.y,0.)*7.);c=mix(c,vec3(.6,.63,.67)*uDay*mix(.8,1.,clamp(g*1.4/max(uDay.g,.05),0.,1.)),clamp(uCov*1.6-.75,0.,1.));return c*mix(1.,.5,uDark)*uAmb;}
`;
const CLOUD=`uniform sampler3D tN;
float cov2(vec2 p){p=p*.0001+uT*vec2(.0003,.00017);float a=texture(tN,vec3(p,.31)).r,b=texture(tN,vec3(p*2.7+.4,.73)).r;return clamp((mix(a,b,.35)-.2)/.42,0.,1.);}
float cloud(vec3 p,bool fine){float h=(p.y-uBase)/(uTop-uBase);if(h<0.||h>1.)return 0.;
 float cv=smoothstep(1.-uCov,1.28-uCov,cov2(p.xz));if(cv<=0.)return 0.;
 float prof=smoothstep(0.,.09,h)*smoothstep(1.,.25+.35*cv,h);vec3 q=p/vec3(3100.,2300.,3100.)+uT*vec3(.0011,0.,.0006);
 float d=clamp((texture(tN,q).r-.1)/.58,0.,1.)*prof;d=clamp((d-(1.-cv*.92))/(cv*.92),0.,1.);if(d<=0.)return 0.;
 if(fine){float e=texture(tN,p/520.+uT*.0016).g;d=clamp((d-(1.-e)*.32*(1.-d))/(1.-.1),0.,1.);}
 return d*cv;}
`;
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
// ---------- the atmosphere: sunlight scattered by air (blue), haze (white) and filtered by ozone, seen from Zurich's height; x = angle from the sun, y = height above the horizon
const SKY=`precision highp float;uniform vec3 uSR;uniform float uHaze,uTw;varying vec2 vUv;const float RG=6360e3,RT=6460e3;const vec3 BR=vec3(5.802e-6,13.558e-6,33.1e-6);
float hit(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,q=b*b-c;return q<0.?-1.:-b+sqrt(q);}
vec3 dens(vec3 p){float h=max(length(p)-RG,0.);return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 ext(vec3 q){return BR*q.x+vec3(4.4e-6*uHaze)*q.y+vec3(.65e-6,1.881e-6,.085e-6)*q.z;}
vec3 trans(vec3 p,vec3 d){float b=dot(p,d);if(b<0.&&dot(p,p)-b*b<RG*RG)return vec3(0.);float L=hit(p,d,RT)/10.;vec3 s=vec3(0.);for(float i=0.;i<10.;i++)s+=dens(p+d*L*(i+.5));return exp(-ext(s)*L);}
void main(){float a=vUv.x*3.14159,e=vUv.y*vUv.y*1.5708;vec3 s=normalize(vec3(length(uSR.xz),uSR.y,0.)),d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)),p=vec3(0.,RG+480.,0.);float mu=dot(s,d),L=hit(p,d,RT);
 float pr=.0597*(1.+mu*mu),g=.76,pm=.1194*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));vec3 T=vec3(1.),o=vec3(0.);float t0=0.;
 for(float i=1.;i<=40.;i++){float t=L*pow(i/40.,2.2),dt=t-t0;vec3 q=p+d*(t0+dt*.5),n=dens(q),x=ext(n),st=trans(q,s);vec3 sr=BR*n.x,sm=vec3(3.996e-6*uHaze)*n.y;
  vec3 S=(sr*pr+sm*pm)*st+(sr+sm)*.0796*.55*(st*.6+vec3(.10,.13,.17)*uTw);vec3 Tt=exp(-x*dt);o+=T*S*(1.-Tt)/max(x,vec3(1e-9));T*=Tt;t0=t;}
 o.g=min(o.g,mix(o.g,(o.r+o.b)*.5,.55));gl_FragColor=vec4(o*11.,1.);}`;
// ---------- global illumination in screen space: light that nearby surfaces block (a) and throw back in their colour (rgb)
const GI=HEAD+`uniform float uN;
vec3 P(vec2 u){return ray(u)*dep(u);}
void main(){float r0=rawD(vUv),w=exp2(r0*uL)-1.;if(r0>.99999||w>2600.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
 vec3 p=ray(vUv)*w;vec3 a=P(vUv+vec2(uPx.x,0.))-p,b=p-P(vUv-vec2(uPx.x,0.)),c=P(vUv+vec2(0.,uPx.y))-p,d=p-P(vUv-vec2(0.,uPx.y));
 vec3 n=normalize(cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(d,d)?c:d));if(dot(n,p)>0.)n=-n;
 float R=clamp(w*.045,1.2,14.),px=clamp(R/w/length(uY)*.5/uPx.y,3.,70.),an=ign(gl_FragCoord.xy)*6.2832,o=0.;vec3 g=vec3(0.);
 for(float i=0.;i<uN;i++){float k=(i+.5+.5*fract(an))/uN;float t=an+i*2.39996;vec2 u=vUv+vec2(cos(t),sin(t))*px*k*uPx;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;
  float q=rawD(u);if(q>.99999)continue;vec3 v=ray(u)*(exp2(q*uL)-1.)-p;float l=length(v)+1e-4,s=max(0.,dot(v,n)/l-.06),f=clamp(1.-l/R,0.,1.);o+=s*f;g+=min(texture2D(tC,u).rgb,vec3(3.))*s*f;}
 float z=smoothstep(2600.,1500.,w);gl_FragColor=vec4(g/uN*1.9*z,1.-clamp(o/uN*2.6,0.,.85)*z);}`;
const BLUR=HEAD+`uniform sampler2D tA;uniform vec2 uDir;
void main(){float w=dep(vUv);vec4 s=vec4(0.);float k=0.;for(float i=-3.;i<=3.;i++){vec2 u=vUv+uDir*i;float q=dep(u),f=exp(-i*i*.12)*exp(-abs(q-w)/(w*.012+.05)*1.5);s+=texture2D(tA,u)*f;k+=f;}gl_FragColor=s/max(k,1e-4);}`;
// ---------- reflections on wet pavement: march the mirrored ray through the depth buffer, otherwise mirror the sky
const SSR=HEAD+`uniform sampler2D tNo;uniform float uN,uRain;
float nz(vec2 p){return texture2D(tNo,p).g;}float nb(vec2 p){return texture2D(tNo,p).b;}
void main(){float r0=rawD(vUv);gl_FragColor=vec4(0.);if(r0>.99999||uWet<.02)return;float w=exp2(r0*uL)-1.;vec3 v=ray(vUv)*w,p=uCam+v;
 float g=smoothstep(.11,.06,abs(p.y-.03));if(g<=0.||w>9000.)return;
 float far=smoothstep(350.,60.,w);float pd=smoothstep(.42,.6,nb(p.xz*.004)*.6+nz(p.xz*.013+.3)*.4);
 vec2 rp=vec2(nz(p.xz*.55+uT*.31)-nz(p.xz*.55-uT*.27+.5),nz(p.xz*.61-uT*.29)-nz(p.xz*.61+uT*.33+.2))*.05*far*(.25+uRain);
 vec3 I=normalize(v),n=normalize(vec3(rp.x,1.,rp.y)),R=reflect(I,n);R.y=abs(R.y);
 float fr=.05+.95*pow(1.-clamp(-I.y,0.,1.),4.);float S=g*uWet*mix(.55,1.,pd)*fr;
 vec3 col=mix(skyC(R),vec3(.62,.66,.7)*uDay*mix(1.,.42,uDark)*uAmb,clamp(uCov*1.1-.2,0.,1.));
 float st=max(.35,w*.012),t=st*(.4+ign(gl_FragCoord.xy));float hit=0.;vec3 h=vec3(0.);
 for(float i=0.;i<uN;i++){vec3 q=v+R*t,s=toUv(q);if(s.z<.3||s.x<0.||s.x>1.||s.y<0.||s.y>1.)break;float z=dep(s.xy);
  if(s.z>z&&s.z-z<st*2.2+z*.01){float a=t-st,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;vec3 y=toUv(v+R*m);if(y.z>dep(y.xy))b=m;else a=m;}h=toUv(v+R*b);if(rawD(h.xy)<.99999&&(uCam+ray(h.xy)*dep(h.xy)).y>.22){hit=1.;break;}}
  st*=1.11;t+=st;}
 if(hit>0.){vec2 e=smoothstep(vec2(0.),vec2(.06),h.xy)*smoothstep(vec2(1.),vec2(.94),h.xy);col=mix(col,min(texture2D(tC,h.xy).rgb,vec3(12.)),e.x*e.y);}
 gl_FragColor=vec4(col,S);}`;
// ---------- volumetric clouds: march through the layer, sunlight through the cloud, smoothed over several pictures
const CL=HEAD+CLOUD+`uniform float uN,uJ,uKeep;uniform sampler2D tH;uniform vec3 oCam,oF,oX,oY;
void main(){vec3 d=normalize(ray(vUv));float y=d.y;vec4 o=vec4(0.,0.,0.,1.);float t0=0.,t1=0.;
 if(uCam.y<uBase){if(y>.006){t0=(uBase-uCam.y)/y;t1=(uTop-uCam.y)/y;}}else if(uCam.y>uTop){if(y<-.006){t0=(uTop-uCam.y)/y;t1=(uBase-uCam.y)/y;}}else t1=abs(y)<.001?9000.:((y>0.?uTop:uBase)-uCam.y)/y;
 float lim=60000.;if(t1>t0&&t0<lim){t1=min(t1,t0+min(16000.,(uTop-uBase)*5.));float st=(t1-t0)/uN,t=t0+st*fract(ign(gl_FragCoord.xy)+uJ),mu=dot(d,uSun);
  float ph=mix(.55,1.,.5+.5*mu)+.9*pow(max(mu,0.),14.);vec3 sunC=vec3(1.9,1.72,1.48)*uSC*uSunI+vec3(.03)*uDay,amb=uDay*mix(vec3(.62,.72,.86),vec3(.5,.53,.57),clamp(uDark*1.5,0.,1.))*uAmb*mix(1.,.44,uDark);
  for(float i=0.;i<uN;i++){vec3 p=uCam+d*t;float D=cloud(p,t<22000.);if(D>.004){float s=0.,l=70.;vec3 q=p;for(int k=0;k<4;k++){q+=uSun*l;s+=cloud(q,false)*l;l*=1.8;}
    float h=clamp((p.y-uBase)/(uTop-uBase),0.,1.),be=exp(-s*.0075)+.28*exp(-s*.0016);vec3 L=sunC*be*ph*(1.-exp(-D*9.))+amb*mix(.5,1.05,h)+vec3(.8,.85,1.)*uFlash*1.6*(1.-.72*uNi)*(1.-h);
    float a=1.-exp(-D*st*.011);o.rgb+=o.a*a*L;o.a*=1.-a;if(o.a<.02)break;}t+=st;}
  float f=exp(-max(0.,t0-4000.)/21000.)*smoothstep(lim,lim*.6,t0);o.rgb*=f;o.a=mix(1.,o.a,f);
  if(uCam.y>uBase*.8&&y<.02){float k=1.-smoothstep(.42,.6,uCov)*smoothstep(.02,-.02,y);o.rgb*=k;o.a=mix(1.,o.a,k);}
  vec3 v=uCam+d*(t0+st*3.)-oCam;float z=dot(v,oF);vec2 u=vec2(dot(v,oX)/dot(oX,oX),dot(v,oY)/dot(oY,oY))/z*.5+.5;if(z>0.&&u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.)o=mix(o,texture2D(tH,u),uKeep);}
 gl_FragColor=o;}`;
// ---------- bloom: only what is brighter than white, smaller and smaller, then softly back up
const DOWN=`precision highp float;uniform sampler2D tA;uniform vec2 uPx;uniform float uCut;varying vec2 vUv;
vec3 s(float x,float y){vec3 c=texture2D(tA,vUv+vec2(x,y)*uPx).rgb;if(!(c.r>=0.&&c.g>=0.&&c.b>=0.))c=vec3(0.);c=min(c,vec3(24.));if(uCut>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uCut)/max(l,1e-4);}return c;}
void main(){gl_FragColor=vec4(s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.))*.0625,1.);}`;
const UP=`precision highp float;uniform sampler2D tA;uniform vec2 uPx;varying vec2 vUv;vec3 s(float x,float y){return texture2D(tA,vUv+vec2(x,y)*uPx).rgb;}
void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))/16.,1.);}`;
const COPY='precision highp float;uniform sampler2D tA;varying vec2 vUv;void main(){vec4 c=texture2D(tA,vUv);gl_FragColor=(c.r>=0.&&c.g>=0.&&c.b>=0.)?min(c,vec4(60.)):vec4(0.,0.,0.,1.);}';
// ---------- final picture
const FIN=HEAD+CLOUD+`uniform sampler2D tGI,tSSR,tCl,tB;uniform float uGI,uRe,uBl,uCS;uniform sampler2D tLM;uniform vec3 uE0;uniform vec4 uLp[10],uLd[10];uniform int uLn;
const vec3 BRAY=vec3(5.8e-6,13.5e-6,30e-6);float gm(vec2 u){float q=rawD(u);return q>.99999?0.:smoothstep(.11,.06,abs(uCam.y+ray(u).y*(exp2(q*uL)-1.)-.03));}
void main(){vec4 c4=texture2D(tC,vUv);vec3 c=clamp(c4.rgb,vec3(0.),vec3(80.));float r=rawD(vUv);bool sky=r>.99999;float w=exp2(r*uL)-1.;vec3 v=ray(vUv),d=normalize(v);float dist=w*length(v);
 vec2 ct=1./vec2(textureSize(tCl,0));vec4 cl=(texture2D(tCl,vUv)*2.+texture2D(tCl,vUv+ct*vec2(.9,.35))+texture2D(tCl,vUv-ct*vec2(.9,.35))+texture2D(tCl,vUv+ct*vec2(-.35,.9))+texture2D(tCl,vUv-ct*vec2(-.35,.9)))/6.;
 if(sky){c=skyC(d);float m=dot(d,uSR);if(uNi>.3&&d.y>0.){vec3 q=d*170.,i=floor(q);float h=fract(sin(dot(i,vec3(127.1,311.7,74.7)))*43758.55);if(h>.985){float r=length(q-i-.5);c+=vec3(.9,.95,1.)*smoothstep(.34,.0,r)*(h-.985)*(h-.985)*900.*smoothstep(.3,.9,uNi)*smoothstep(.02,.25,d.y);}float o=dot(d,uSun);c+=vec3(.95,.97,1.)*(.9*smoothstep(.99995,.99997,o)+.02*pow(max(o,0.),600.))*step(uSC.r,.1)*uNi;}
  c+=vec3(1.,.86,.66)*uSC*uSunI*(26.*smoothstep(.99994,.99998,m)+.5*pow(max(m,0.),900.)+.16*pow(max(m,0.),28.));c=c*cl.a+cl.rgb;}
 else{vec3 p=uCam+v*w;float g=gm(vUv);if(uWet>.02){vec2 e=uPx*.75;g=(g*2.+gm(vUv+vec2(e.x,e.y*.4))+gm(vUv-vec2(e.x,e.y*.4))+gm(vUv+vec2(-e.x*.4,e.y))+gm(vUv-vec2(-e.x*.4,e.y)))/6.;}
  // lamps: at night the picture itself says how much light a surface throws back
  if(uNi>.01&&w<9000.){vec3 al=c/uE0;float am=max(al.r,max(al.g,al.b));al*=1.05/(1.+am*am*.25);vec3 li=vec3(0.);vec2 q=(p.xz+vec2(2600.,4000.))/vec2(5900.,7000.);if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)li=texture2D(tLM,q).rgb*smoothstep(30.,7.,p.y);li=li/(1.+li*.9)*.45;
   for(int i=0;i<10;i++){if(i>=uLn)break;vec3 k=p-uLp[i].xyz;float l=length(k),a=dot(k/max(l,.01),uLd[i].xyz);if(a>uLd[i].w)li+=vec3(1.,.95,.86)*uLp[i].w*smoothstep(uLd[i].w,mix(uLd[i].w,1.,.55),a)/(1.+l*l*.0011)*smoothstep(1.5,7.,l);}
   c+=al*li*uNi*mix(1.,.55,uWet*g)*clamp(c4.a,0.,1.);/* alpha 0: inside a cabin, no flood light there */}
  if(uGI>0.){vec4 q=texture2D(tGI,vUv);vec3 al=c/(max(c.r,max(c.g,c.b))+.35);c=c*mix(1.,q.a,uGI)+al*q.rgb*uGI;}
  if(uCS>0.&&p.y<uBase&&w<16000.){vec3 q=p+uSun*((mix(uBase,uTop,.25)-p.y)/uSun.y);float s=smoothstep(1.1-uCov,1.4-uCov,cov2(q.xz));c*=mix(1.,.56,s*uCS*uSunI*smoothstep(16000.,9000.,w));}
  c*=mix(1.,.6,uWet*g);
  if(uRe>0.&&g>0.){vec4 q=vec4(0.);float n=0.;for(int i=0;i<5;i++){vec2 o=i==0?vec2(0.):i==1?vec2(1.6,.5):i==2?vec2(-1.6,-.5):i==3?vec2(-.5,1.6):vec2(.5,-1.6);vec4 s=texture2D(tSSR,vUv+o*uPx);float k=s.a>.001?1.:0.;q+=s*k;n+=k;}if(n>0.){q/=n;c=mix(c,q.rgb,clamp(q.a*g,0.,1.));}}
  float up=d.y,te=uCam.y<uBase?(up>0.?(uBase-uCam.y)/up:1e9):uCam.y>uTop?(up<0.?(uTop-uCam.y)/up:1e9):0.;float k=clamp((dist-te)/900.,0.,1.);c=mix(c,c*cl.a+cl.rgb,k);}
// air between the eye and the ground: blue light is lost first, haze and the glow of the sky are added
 if(!sky){float cy=max(uCam.y,1.),py=max(uCam.y+v.y*w,0.),dy=py-cy;float am=abs(dy)<2.?exp(-cy/1300.):1300.*(exp(-cy/1300.)-exp(-py/1300.))/dy;vec3 be=BRAY+vec3(4.e-5)*am;vec3 T=exp(-be*dist);vec3 hz=skyC(normalize(vec3(d.x,.045,d.z)));c=c*T+hz*vec3(.93,.97,1.)*(1.-T);}
 vec3 fc=mix(skyC(vec3(1.,.02,0.)),vec3(.6,.64,.68)*uDay*mix(1.,.5,uDark)*uAmb,clamp(uFog*4000.,0.,1.));float fd=sky?(d.y>.0?min(40000.,420./max(d.y,.004)):40000.):dist*min(1.,(1.-exp(-max(uCam.y,1.)/420.))/max(uCam.y,1.)*420.);c=mix(c,fc,1.-exp(-fd*uFog));
 c+=texture2D(tB,vUv).rgb*uBl;c*=1.+uFlash*(.35+3.*uNi);gl_FragColor=vec4(clamp(c,0.,60.),1.);}`;
// ---------- temporal anti-aliasing: every picture is shifted by part of a pixel and joined with the previous ones
const TAA=HEAD+`uniform sampler2D tA,tH;uniform vec3 oCam,oF,oX,oY;uniform float uKeep;
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
void main(){vec3 c=tm(texture2D(tA,vUv).rgb),m=c,q=c*c;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){if(x==0&&y==0)continue;vec3 s=tm(texture2D(tA,vUv+vec2(x,y)*uPx).rgb);m+=s;q+=s*s;}
 m/=9.;vec3 sd=sqrt(max(q/9.-m*m,0.))*.9;float r=rawD(vUv),w=r>.99999?1e6:exp2(r*uL)-1.;vec3 v=uCam+ray(vUv)*w-oCam;float z=dot(v,oF);vec2 u=vec2(dot(v,oX)/dot(oX,oX),dot(v,oY)/dot(oY,oY))/z*.5+.5;
 vec3 h=tm(texture2D(tH,u).rgb),h2=tm(texture2D(tH,vUv).rgb);/* a followed aircraft stands still in the picture */vec3 e=abs(h-m),e2=abs(h2-m);if(w<900.&&e2.r+e2.g+e2.b<(e.r+e.g+e.b)*.7)h=h2;
 float k=(z<=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.)?0.:uKeep;gl_FragColor=vec4(it(mix(c,clamp(h,m-sd,m+sd),k)),1.);}`;
// ---------- exposure like a camera: average brightness of the picture, followed slowly
const EXPO=`precision highp float;uniform sampler2D tA,tH;uniform float uKeep;varying vec2 vUv;void main(){float s=0.,n=0.;for(float y=.5;y<12.;y++)for(float x=.5;x<16.;x++){vec2 u=vec2(x/16.,y/12.);float k=1.3-.8*u.y-.5*abs(u.x-.5);vec3 c=texture2D(tA,u).rgb;s+=k*log2(clamp(dot(c,vec3(.2126,.7152,.0722)),.004,4.));n+=k;}
 gl_FragColor=vec4(mix(exp2(s/n),texture2D(tH,vec2(.5)).r,uKeep),0.,0.,1.);}`;
// ---------- film: exposure, soft highlights that lose their colour (AgX), muted greens, light sharpening, grain
const OUT=HEAD+`uniform sampler2D tA,tE,tNo;uniform float uSh,uEx;uniform vec4 uHp[8];uniform vec3 uHd[8];uniform int uHn;
vec3 agx(vec3 c){c=mat3(.842479062,.042328242,.042375655,.0784336,.878468636,.0784336,.079223745,.079166127,.879142974)*max(c,vec3(1e-7));c=clamp((log2(c)+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;
 c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;c=max(c,vec3(0.));float l=dot(c,vec3(.2126,.7152,.0722));c=pow(c,vec3(1.48));l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.14);
 return clamp(mat3(1.196879005,-.052896852,-.052971636,-.098020881,1.15190313,-.09804345,-.099029744,-.098961177,1.151073673)*c,0.,1.);}
// hot exhaust bends the light: every jet is a widening cone behind an engine
vec2 heat(vec2 u){vec2 o=vec2(0.);vec3 r=normalize(ray(u));float z=dep(u)*length(ray(u));for(int i=0;i<8;i++){if(i>=uHn)break;vec3 w=uCam-uHp[i].xyz,d=uHd[i];float b=dot(r,d),e=dot(d,w),k=dot(r,w),q=max(1.-b*b,.02),s=clamp((e-b*k)/q,0.,46.);float t=max(dot(uHp[i].xyz+d*s-uCam,r),.1);if(t>z+3.)continue;
  float R=length(uCam+r*t-uHp[i].xyz-d*s)/(1.1+s*.11),a=exp(-R*R)*smoothstep(0.,2.5,s)*(1.-s/46.)*uHp[i].w;vec2 g=vec2(dot(r,vec3(d.z,0.,-d.x)),r.y)*t;vec2 n=vec2(texture2D(tNo,vec2(s*.15-uT*1.7,g.y*.23+uT*.3)).g,texture2D(tNo,vec2(s*.17-uT*1.5+.4,g.y*.27-uT*.25)).g)-.5;o+=n*a*.20/max(t,28.)/length(uY);}return o;}
void main(){vec2 vUv=vUv;if(uHn>0)vUv+=heat(vUv);vec3 c=texture2D(tA,vUv).rgb;vec3 n=(texture2D(tA,vUv+vec2(uPx.x,0.)).rgb+texture2D(tA,vUv-vec2(uPx.x,0.)).rgb+texture2D(tA,vUv+vec2(0.,uPx.y)).rgb+texture2D(tA,vUv-vec2(0.,uPx.y)).rgb)*.25;c=max(c+clamp(c-n,-.25*c,.25*c+.02)*uSh,vec3(0.));
 float g=max(0.,c.g-max(c.r,c.b)),l=dot(c,vec3(.2126,.7152,.0722));vec3 ol=vec3(l*1.06,l*1.02,l*.62);c=mix(c,ol,clamp(g/max(c.g,1e-4)*1.15,0.,.62)*exp(-min(dep(vUv),9e4)/7000.));// plants are olive, not signal green
 c*=clamp(pow(.34/max(texture2D(tE,vec2(.5)).r,.01),.55),.62,uEx)*1.95;vec2 q=vUv-.5;c*=1.-dot(q,q)*.28;c=agx(c);
 gl_FragColor=vec4(c+(ign(gl_FragCoord.xy)+ign(gl_FragCoord.yx+37.)-1.)*.011*(1.-.6*l),1.);}`;

const LEVEL={ultra:{aa:4,gi:20,ssr:64,cl:60,cs:.5,shadow:4096,pr:2},hoch:{aa:4,gi:12,ssr:40,cl:36,cs:.5,shadow:4096,pr:1.5},mittel:{aa:2,gi:0,ssr:26,cl:24,cs:.34,shadow:2048,pr:1.25}};
let noise3=null;const load3=()=>noise3=noise3||fetch('models/himmel/wolken.gz').then(r=>{if(!r.ok)throw new Error('wolken');return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}).then(b=>{const t=new THREE.Data3DTexture(new Uint8Array(b),64,64,64);t.format=THREE.RGFormat;t.type=THREE.UnsignedByteType;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t}).catch(e=>{noise3=null;throw e});

async function create({renderer,scene,camera,sunDir,noise,level}){const L=LEVEL[level],gl=renderer.getContext();if(!L||!renderer.capabilities.isWebGL2||!gl.getExtension('EXT_color_buffer_float'))return null;
 const N3=await load3();gl.getExtension('OES_texture_float_linear');
 const HF={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false},rt=(o={})=>new THREE.WebGLRenderTarget(4,4,{...HF,...o});
 const main=rt({depthBuffer:true,samples:L.aa});main.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);main.depthTexture.format=THREE.DepthFormat;main.depthTexture.minFilter=main.depthTexture.magFilter=THREE.NearestFilter;
 const half=rt(),gi=[rt(),rt()],ssr=rt(),cl=[rt(),rt()],bl=[0,1,2,3,4,5].map(()=>rt()),bu=[0,1,2,3,4].map(()=>rt());
 const U={tC:{value:null},tD:{value:main.depthTexture},uCam:{value:V3()},uF:{value:V3()},uX:{value:V3()},uY:{value:V3()},tSky:{value:null},uFr:{value:0},uSun:Licht.U.uSD,uSR:Licht.U.uSR,uSC:Licht.U.uSC,uDay:Licht.U.uDay,uNi:Licht.U.uNi,uL:{value:1},uT:{value:0},tN:{value:N3},tNo:{value:noise},uRain:{value:0},uFlash:{value:0},uCov:{value:0},uBase:{value:1e3},uTop:{value:2e3},uDark:{value:0},uSunI:{value:1},uAmb:{value:1},uWet:{value:0},uFog:{value:0}};
 const mat=(f,u={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:f,uniforms:{...U,uPx:{value:new THREE.Vector2()},...u},depthTest:false,depthWrite:false,toneMapped:false});
 const v=x=>({value:x}),o4=[0,0,0,0].map(()=>v(V3())),mGI=mat(GI,{uN:v(L.gi)}),mBlur=mat(BLUR,{tA:v(null),uDir:v(new THREE.Vector2())}),mSSR=mat(SSR,{uN:v(L.ssr)}),mCl=mat(CL,{uN:v(L.cl),uJ:v(0),uKeep:v(0),tH:v(null),oCam:o4[0],oF:o4[1],oX:o4[2],oY:o4[3]}),mDown=mat(DOWN,{tA:v(null),uCut:v(0)}),mUp=mat(UP,{tA:v(null)}),mCopy=mat(COPY,{tA:v(null)}),
  mFin=mat(FIN,{tC:v(null),tGI:v(null),tSSR:v(null),tCl:v(null),tB:v(null),uGI:v(L.gi?.9:0),uRe:v(0),uBl:v(.16),uCS:v(1),tLM:v(null),uE0:v(V3(1,1,1)),uLp:v(P4(10)),uLd:v(P4(10)),uLn:v(0)}),mTaa=mat(TAA,{tA:v(null),tH:v(null),uKeep:v(0),oCam:o4[0],oF:o4[1],oX:o4[2],oY:o4[3]}),mExp=mat(EXPO,{tA:v(null),tH:v(null),uKeep:v(0)}),mOut=mat(OUT,{tA:v(null),tE:v(null),uSh:v(.55),uEx:v(1.7),uHp:v(P4(8)),uHd:v(P3(8)),uHn:v(0)}),mSky=mat(SKY,{uHaze:v(3.2),uTw:v(1)});
 const comp=rt(),ta=[rt(),rt()],ex=[rt(),rt()],lut=rt();ex.forEach(t=>t.setSize(1,1));lut.setSize(128,128);let skyE=99,last=0;const HAL=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r-.5};
 mUp.blending=THREE.AdditiveBlending;mUp.premultipliedAlpha=true;
 const quad=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)).setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2)),mFin);quad.frustumCulled=false;const S2=new THREE.Scene(),C2=new THREE.Camera();S2.add(quad);
 const pass=(m,t,keep)=>{quad.material=m;renderer.setRenderTarget(t);renderer.autoClear=!keep;renderer.render(S2,C2)};
 const px=(m,t)=>m.uniforms.uPx.value.set(1/t.width,1/t.height);
 let w=0,h=0,n=0;const r=V3(),up=V3(),sz=new THREE.Vector2();
 function size(){renderer.getDrawingBufferSize(sz);if(sz.x===w&&sz.y===h)return;w=sz.x;h=sz.y;n=0;const s=(t,k)=>t.setSize(Math.max(2,w*k|0),Math.max(2,h*k|0));s(main,1);s(comp,1);ta.forEach(t=>s(t,1));s(half,.5);gi.forEach(t=>s(t,.5));s(ssr,.5);cl.forEach(t=>s(t,L.cs));bl.forEach((t,i)=>s(t,.5**(i+1)));bu.forEach((t,i)=>s(t,.5**(i+1)))}
 const lamps={e0:V3(1,1,1),p:P4(10),d:P4(10),n:0},jets={p:P4(8),d:P3(8),n:0};
 return{L,main,lamps,jets,render(wx,t){size();const s=wx.s,A=renderer.autoClear,TM=renderer.toneMapping,SA=renderer.shadowMap.needsUpdate;
   const T=Math.tan(camera.fov*Math.PI/360),o=mCl.uniforms;o.oCam.value.copy(U.uCam.value);o.oF.value.copy(U.uF.value);o.oX.value.copy(U.uX.value);o.oY.value.copy(U.uY.value);
   renderer.toneMapping=THREE.NoToneMapping;if(Math.abs(Licht.S.el-skyE)>.08){skyE=Licht.S.el;mSky.uniforms.uTw.value=Math.min(1,Licht.S.day*1.4);pass(mSky,lut);U.tSky.value=lut.texture}
   const pe=camera.projectionMatrix.elements,p8=pe[8],p9=pe[9],ph=1+n%16;pe[8]+=HAL(ph,2)*2/w;pe[9]+=HAL(ph,3)*2/h;U.uFr.value=n%16;
   renderer.setRenderTarget(main);renderer.autoClear=true;renderer.render(scene,camera);pe[8]=p8;pe[9]=p9;
   camera.matrixWorld.extractBasis(r,up,U.uF.value);U.uF.value.negate();U.uX.value.copy(r).multiplyScalar(T*camera.aspect);U.uY.value.copy(up).multiplyScalar(T);U.uCam.value.setFromMatrixPosition(camera.matrixWorld);U.uL.value=Math.log2(camera.far+1);U.uT.value=t;
   U.uCov.value=s.cov;U.uBase.value=s.base;U.uTop.value=s.top;U.uDark.value=s.dark;U.uSunI.value=s.sun;U.uAmb.value=s.amb;U.uWet.value=s.wet;U.uFog.value=s.fog;U.uFlash.value=s.flash;U.uRain.value=s.rain;
   mCopy.uniforms.tA.value=main.texture;pass(mCopy,half);U.tC.value=half.texture;
   if(L.gi){px(mGI,gi[0]);pass(mGI,gi[0]);for(const[a,b,x,y]of[[0,1,1,0],[1,0,0,1]]){mBlur.uniforms.tA.value=gi[a].texture;mBlur.uniforms.uDir.value.set(x/gi[0].width,y/gi[0].height);pass(mBlur,gi[b])}}
   const wet=s.wet>.02;if(wet){px(mSSR,ssr);pass(mSSR,ssr)}
   const a=cl[n&1],b=cl[1-(n&1)];o.tH.value=b.texture;o.uKeep.value=n?.88:0;o.uJ.value=(n*.61803)%1;pass(mCl,a);n++;
   let src=main;bl.forEach((q,i)=>{mDown.uniforms.tA.value=src.texture;px(mDown,src);mDown.uniforms.uCut.value=i?0:1.7-1.15*U.uNi.value;pass(mDown,q);src=q});
   for(let i=4;i>=0;i--){mCopy.uniforms.tA.value=bl[i].texture;pass(mCopy,bu[i]);const f=i===4?bl[5]:bu[i+1];mUp.uniforms.tA.value=f.texture;px(mUp,f);pass(mUp,bu[i],true)}
   const f=mFin.uniforms;f.tC.value=main.texture;f.tGI.value=gi[0].texture;f.tSSR.value=ssr.texture;f.tCl.value=a.texture;f.tB.value=bu[0].texture;f.uRe.value=wet?1:0;f.tLM.value=Licht.S.map;f.uE0.value.copy(lamps.e0);f.uLn.value=lamps.n;for(let k=0;k<lamps.n;k++){f.uLp.value[k].copy(lamps.p[k]);f.uLd.value[k].copy(lamps.d[k])}px(mFin,main);pass(mFin,comp);
   const i=n&1,D=Math.min(.2,Math.max(.001,t-last));last=t;px(mTaa,main);mTaa.uniforms.tA.value=comp.texture;mTaa.uniforms.tH.value=ta[1-i].texture;mTaa.uniforms.uKeep.value=n>1?lerp(.87,.5,Math.min(1,s.rain*1.4)):0;pass(mTaa,ta[i]);
   mExp.uniforms.tA.value=half.texture;mExp.uniforms.tH.value=ex[1-i].texture;mExp.uniforms.uKeep.value=n>1?Math.exp(-D/1.4):0;pass(mExp,ex[i]);
   px(mOut,main);mOut.uniforms.tA.value=ta[i].texture;mOut.uniforms.tE.value=ex[i].texture;mOut.uniforms.uEx.value=lerp(1.7,4,U.uNi.value);mOut.uniforms.uHn.value=jets.n;for(let k=0;k<jets.n;k++){mOut.uniforms.uHp.value[k].copy(jets.p[k]);mOut.uniforms.uHd.value[k].copy(jets.d[k])}pass(mOut,null);
   renderer.autoClear=A;renderer.toneMapping=TM},
  dispose(){[comp,...ta,...ex,lut].forEach(t=>t.dispose());[mTaa,mExp,mOut,mSky].forEach(m=>m.dispose());[main,half,...gi,ssr,...cl,...bl,...bu].forEach(t=>t.dispose());main.depthTexture.dispose();[mGI,mBlur,mSSR,mCl,mDown,mUp,mCopy,mFin].forEach(m=>m.dispose());quad.geometry.dispose()}}}

// ---------- particle systems: everything moves on the graphics card, the processor only starts new particles
const LOGV='#include <common>\n#include <logdepthbuf_pars_vertex>\n',LOGF='precision highp float;\n#include <common>\n#include <logdepthbuf_pars_fragment>\n';
function particles(scene){const Q=()=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));g.setIndex([0,1,2,0,2,3]);return g};
 const T={value:0},Li={value:V3(1,1,1)},add=(g,m,o)=>{const q=new THREE.Mesh(g,m);q.frustumCulled=false;q.renderOrder=o;scene.add(q);return q},M=o=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,...o});
 // smoke, spray, exhaust, vapour
 const N=5000,g=Q(),A=new Float32Array(N*4).fill(-1e4),B=new Float32Array(N*4).fill(1),C=new Float32Array(N*4),aA=new THREE.InstancedBufferAttribute(A,4),aB=new THREE.InstancedBufferAttribute(B,4),aC=new THREE.InstancedBufferAttribute(C,4);[aA,aB,aC].forEach(a=>a.setUsage(THREE.DynamicDrawUsage));g.setAttribute('a',aA);g.setAttribute('b',aB);g.setAttribute('c',aC);g.instanceCount=N;
 const smoke=add(g,M({uniforms:{T,Li},vertexShader:LOGV+`attribute vec4 a,b,c;uniform float T;varying vec2 q;varying float al,sd;
void main(){float t=T-a.w,k=t/b.w;q=position.xy;sd=fract(a.w*7.13+a.x);if(k<0.||k>1.){gl_Position=vec4(0.,0.,-9.,1.);al=0.;
#ifdef USE_LOGDEPTHBUF
vFragDepth=1.;vIsPerspective=1.;
#endif
return;}
 vec3 p=a.xyz+b.xyz*(1.-exp(-t*1.6))/1.6;p.y+=c.w*t;float s=mix(c.x,c.y,sqrt(k)),r=sd*6.28;vec2 o=mat2(cos(r),-sin(r),sin(r),cos(r))*position.xy*s;vec4 m=viewMatrix*vec4(p,1.);m.xy+=o;gl_Position=projectionMatrix*m;al=c.z*smoothstep(0.,.08,k)*(1.-k)*(1.-k);
 #include <logdepthbuf_vertex>
}`,fragmentShader:LOGF+`uniform vec3 Li;varying vec2 q;varying float al,sd;void main(){
 #include <logdepthbuf_fragment>
 float d=length(q)*2.;float n=.5+.5*sin(q.x*17.+sd*40.)*sin(q.y*19.+sd*70.);float a=al*smoothstep(1.,.15,d+n*.22);if(a<.004)discard;gl_FragColor=vec4(Li*(.86+.14*q.y),a);}`}),6);
 let head=0,lo=N,hi=0,all=false;const now=()=>T.value;
 function emit(x,y,z,vx,vy,vz,life,s0,s1,al,rise=0){const i=head*4;A[i]=x;A[i+1]=y;A[i+2]=z;A[i+3]=now();B[i]=vx;B[i+1]=vy;B[i+2]=vz;B[i+3]=life;C[i]=s0;C[i+1]=s1;C[i+2]=al;C[i+3]=rise;lo=Math.min(lo,head);hi=Math.max(hi,head+1);head++;if(head===N){head=0;all=true}}
 // rain: a box of drops around the camera
 const RN=14000,rg=Q(),R=new Float32Array(RN*4);for(let i=0;i<R.length;i++)R[i]=Math.random();rg.setAttribute('a',new THREE.InstancedBufferAttribute(R,4));const ru={T,Li,B:{value:46},W:{value:V3(3,-9.5,2)},O:{value:0}};
 const rain=add(rg,M({uniforms:ru,vertexShader:LOGV+`attribute vec4 a;uniform float T,B;uniform vec3 W;varying float al;varying vec2 q;void main(){vec3 b=vec3(B,B*.7,B);vec3 w=W*(.85+.3*a.w);vec3 p=mod(a.xyz*b+w*T-cameraPosition,b)-b*.5+cameraPosition;vec3 e=normalize(p-cameraPosition),s=normalize(w),x=normalize(cross(s,e));float d=distance(p,cameraPosition);
 p+=x*position.x*max(.009,d*.0021)+s*position.y*(.42+.3*a.w);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;q=position.xy;al=smoothstep(.6,3.,d)*smoothstep(B*.5,B*.25,d)*step(.02,p.y);
 #include <logdepthbuf_vertex>
}`,fragmentShader:LOGF+`uniform vec3 Li;uniform float O;varying float al;varying vec2 q;void main(){
 #include <logdepthbuf_fragment>
 gl_FragColor=vec4(Li*1.15,al*O*(1.-4.*q.y*q.y)*(1.-abs(q.x)*1.4));}`,side:THREE.DoubleSide}),7);rain.visible=false;
 // splashes on the ground near the camera
 const SN=2600,sg=Q(),SA=new Float32Array(SN*4);for(let i=0;i<SA.length;i++)SA[i]=Math.random();sg.setAttribute('a',new THREE.InstancedBufferAttribute(SA,4));
 const spl=add(sg,M({uniforms:ru,vertexShader:LOGV+`attribute vec4 a;uniform float T;varying float k;varying vec2 q;void main(){float c=T*(2.2+a.w)+a.z*9.;k=fract(c);float s=floor(c);vec2 j=fract(sin(vec2(s*12.9+a.x*78.,s*39.3+a.y*31.))*43758.5);vec2 p=mod(j*70.-cameraPosition.xz,70.)-35.+cameraPosition.xz;q=position.xy*2.;vec4 m=viewMatrix*vec4(p.x+position.x*(.05+.3*k),.035,p.y+position.y*(.05+.3*k),1.);gl_Position=projectionMatrix*m;
 #include <logdepthbuf_vertex>
}`,fragmentShader:LOGF+`uniform vec3 Li;uniform float O;varying float k;varying vec2 q;void main(){
 #include <logdepthbuf_fragment>
 float d=length(q);gl_FragColor=vec4(Li,O*1.2*(1.-k)*smoothstep(.55,.8,d)*smoothstep(1.,.85,d));}`,side:THREE.DoubleSide}),5);spl.visible=false;
 const mem=new Map(),D=Math.PI/180,rn=(a=1)=>(Math.random()-.5)*2*a;
 return{emit,step(dt,t,wx,cam,list,SPEC){T.value=t%5000;const s=wx.s;Li.value.set(.82,.85,.88).multiplyScalar(lerp(1,.62,s.dark)*s.amb*(Licht.S.day*.95+.05)+s.flash*.6);
   const z=Math.tan(cam.fov*D/2)/.466;ru.B.value=46/Math.max(.35,z);ru.O.value=.7*s.rain;rain.visible=s.rain>.02;rg.instanceCount=Math.round(RN*Math.min(1,.25+s.rain*.75));spl.visible=s.rain>.05&&cam.position.y<45;
   if(dt>0)for(const o of list){const a=o.a;let m=mem.get(a);if(!m)mem.set(a,m={air:a.alt>3,c:0});const p=o.root.position,d=p.distanceTo(cam.position)*z;m.c+=dt;if(d>3500){m.air=a.alt>3;continue}
     const P=SPEC[a.type]||SPEC.A320,h=a.h*D,fx=Math.sin(h),fz=-Math.cos(h),kt=a.v/.514444,rot=o.root.quaternion,at=(x,y,z0,V)=>V.set(x,y,z0).applyQuaternion(rot).add(p),q=V3(),sp=P.S||34,tr=P.gear.tr/2;
     // rubber smoke when the wheels touch down
     if(m.air&&a.alt<1&&kt>60){for(const sd of[-1,1])for(let i=0;i<46;i++){at(sd*tr+rn(.7),.3,rn(1.5)+2,q);emit(q.x,q.y,q.z,fx*a.v*.35*Math.random()+rn(2),.6+Math.random()*1.6,fz*a.v*.35*Math.random()+rn(2),1.6+Math.random()*2,.8,6+Math.random()*4,.42,.3)}}m.air=a.alt>3;
     let e=0;if(s.wet>.25&&a.alt<1&&kt>32){// spray from the wheels and engines on a wet runway
       e=Math.min(9,kt/16)*s.wet;for(let i=0;i<e*dt*34;i++){const sd=Math.random()<.5?-1:1;at(sd*(tr+rn(1.2)),.3,3+Math.random()*4,q);const b=a.v*.16*Math.random();emit(q.x+fx*a.v*dt*Math.random(),q.y,q.z+fz*a.v*dt*Math.random(),fx*b+rn(2.5),1.5+Math.random()*kt*.028,fz*b+rn(2.5),1+Math.random()*1.7,1,5+kt*.05,.32,-.5)}}
     if((a.st==='roll'||a.st==='climb')&&a.alt<2500){// thin exhaust haze at take-off thrust
       const ex=P.eng.x[0];if(Math.random()<dt*26)for(const sd of[-1,1]){at(sd*ex,2,5,q);emit(q.x,q.y,q.z,-fx*22+rn(2),rn(1),-fz*22+rn(2),1.5+Math.random(),1.2,7,.045,.6)}}
     if(a.alt>25&&a.alt<2600&&(s.wet>.3||s.fog>.0001)&&Math.random()<dt*55)for(const sd of[-1,1]){at(sd*sp*.49,3.4,3,q);emit(q.x,q.y,q.z,rn(.4),rn(.3),rn(.4),1.1,.35,1.5,.32,-.4)}// vapour at the wing tips in moist air
   }
   if(hi>lo||all){for(const b of[aA,aB,aC]){b.updateRange=all?{offset:0,count:-1}:{offset:lo*4,count:(hi-lo)*4};b.needsUpdate=true}lo=N;hi=0;all=false}},
  dispose(){for(const q of[smoke,rain,spl]){scene.remove(q);q.geometry.dispose();q.material.dispose()}}}}
// ---------- two shadow maps for one sun: a sharp one near the point of view, a wide one for everything further away.
// The second light has no brightness; its map is only read where the first one ends.
{const C=THREE.ShaderChunk,a='vDirectionalShadowCoord[ i ] ) : 1.0;',k='lights_fragment_begin';if(C[k].includes(a))C[k]=C[k].replace(a,a+`
		#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
		if(directLight.visible&&receiveShadow){vec3 sq=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;vec2 se=smoothstep(vec2(.5),vec2(.46),abs(sq.xy-.5));float sn=se.x*se.y;
		if(sn<1.)directLight.color*=mix(getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]),1.,sn);}
		#endif`)}
// a wall seen edge-on from far away gives no usable direction for its normal map: keep the plain normal there
{const C=THREE.ShaderChunk,k='normal_fragment_maps',a='normal = perturbNormal2Arb( - vViewPosition, normal, mapN, faceDirection );';if(C[k].includes(a))C[k]=C[k].replace(a,`{vec3 n0=normal,n1=perturbNormal2Arb( - vViewPosition, normal, mapN, faceDirection );float l=dot(n1,n1),e=max(length(fwidth(vUv))*2.,0.);normal=(l>.5&&l<1.5&&dot(n1,n0)>.05)?normalize(mix(n1,n0,clamp(e*6.-.6,0.,1.))):n0;}`)}
// no surface may be negative or endlessly bright: single wrong samples at far edges would otherwise grow into spots
{const C=THREE.ShaderChunk,k='output_fragment',a='gl_FragColor = vec4( outgoingLight, diffuseColor.a );';if(C[k].includes(a))C[k]=C[k].replace(a,'gl_FragColor = vec4( min( max( outgoingLight, vec3( 0.0 ) ), vec3( 60.0 ) ), diffuseColor.a );')}
window.Grafik={create,weather,particles,LEVEL,WET};
})();
