/* ATC Manager – airline liveries for the Blender aircraft, drawn as canvas textures.
   Drawn by hand after photos of the real aircraft (no image files, no original logo files).
   Fuselage: s = metres from the nose, a = metres above the widest line (arc on the skin). Fin: x = metres aft, y = metres up. */
(function(){
'use strict';
const SANS='"Helvetica Neue",Helvetica,Arial,"Liberation Sans",sans-serif',SERIF='Georgia,"Times New Roman","Liberation Serif",serif',hi=!(matchMedia('(pointer:coarse)').matches||Math.min(screen.width,screen.height)<700);
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function poly(x,P){x.beginPath();P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fill()}
/** common pen: units are metres, y up; flip = text runs against x (starboard side) */
function pen(x,flip){return{x,flip,fill(c){x.fillStyle=c;return this},rect(a,b,w,h,c){x.fillStyle=c;x.fillRect(a,b,w,h)},poly(P,c){x.fillStyle=c;poly(x,P)},
 circle(a,b,r,c){x.fillStyle=c;x.beginPath();x.arc(a,b,r,0,7);x.fill()},ring(a,b,r,w,c){x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.arc(a,b,r,0,7);x.stroke()},
 line(P,w,c){x.strokeStyle=c;x.lineWidth=w;x.lineJoin='round';x.lineCap='round';x.beginPath();P.forEach((p,i)=>p.length===6?x.bezierCurveTo(...p):p.length===4?x.quadraticCurveTo(...p):i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke()},
 path(P,c){x.fillStyle=c;x.beginPath();P.forEach((p,i)=>p.length===6?x.bezierCurveTo(...p):p.length===4?x.quadraticCurveTo(...p):i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fill()},
 /** text in the box starting at a (towards the tail), base line b, cap height h; sx = stretch, sp = letter spacing; returns the width */
 text(t,a,b,h,c,o={}){const k=h/71.6,sx=(o.sx||1);x.save();x.font=`${o.it?'italic ':''}${o.w||700} 100px ${o.f||SANS}`;if('letterSpacing'in x)x.letterSpacing=(o.sp||0)+'px';const w=x.measureText(t).width*k*sx;if(o.mid)a-=w/2;if(o.rot!=null){x.translate(a+(o.mid?w/2:0),b);x.rotate(o.rot);x.translate(flip?w/2:-w/2,-h/2)}else x.translate(flip?a+w:a,b);x.scale(flip?-k*sx:k*sx,-k);if(o.sk)x.transform(1,0,-o.sk,1,0,0);x.fillStyle=c;x.fillText(t,0,0);if(o.st){x.strokeStyle=c;x.lineWidth=o.st;x.strokeText(t,0,0)}x.restore();return w}}}
const cross=(p,a,b,r,c)=>{const t=r*.32;p.rect(a-r,b-t,2*r,2*t,c);p.rect(a-t,b-r,2*t,2*r,c)};
/* one entry per airline. body(p,g): g.L length, g.R radius, g.f0/f1 fin root; fin(p,f): f.h height, f.at(chord,height) point, f.w(height) chord */
const A={
SWR:{eng:'#f1f3f4',wl:'#d5001c',body(p,g){p.text('SWISS',/^BCS/.test(g.t)?6.45:g.L*.155,-.36*g.R,.86*g.R,'#d5001c',{sx:1.12,st:3})},
 fin(p,f){p.band(.17,.865,'#d5001c');const[a,b]=f.at(.54,.53);cross(p,a,b,.165*f.h,'#fff')}},
EDW:{eng:'#f1f3f4',wl:'#e2231a',body(p,g){const s=g.L,q=g.R*1.6;p.path([[-1,-q*1.1],[s*.075,-q*1.1],[s*.115,-g.R*.5,s*.13,0],[s*.16,g.R*.75,s*.235,q]].concat([[-1,q]]),'#e2231a');
  const w=p.text('edelweiss',s*.235,-.52*g.R,.98*g.R,'#1f3f94',{w:800,sx:1.10,st:4});p.text('Switzerland',s*.235,-.95*g.R,.2*g.R,'#e2231a',{it:1,w:400,f:SERIF});flower(p,s*.105,.62*g.R,.2*g.R,'#fff')},
 fin(p,f){p.band(0,1,'#e2231a');const[a,b]=f.at(.58,.36);flower(p,a,b,.46*f.h,'#fff','#1f3f94');p.poly([[...f.at(-.6,-.1)],[...f.at(-.3,.1)],[...f.at(1.2,.02)],[...f.at(1.2,-.2)]],'#fff')}},
DLH:{eng:'#f1f3f4',wl:'#f1f3f4',body(p,g){const q=g.R*1.6;p.poly([[g.f0+.2,q],[g.f0+g.L*.03,q*.4],[g.f0+g.L*.085,-q],[g.f0+g.L*.152,-q],[g.f0+g.L*.195,0],[g.f0+g.L*.26,g.R*.2],[g.L*.985,g.R*.42],[g.L+1,q]],'#05164d');p.text('Lufthansa',g.L*.152,.34*g.R,.55*g.R,'#05164d',{sx:1.02})},
 fin(p,f){p.band(-.2,1,'#05164d');const[a,b]=f.at(.52,.40),r=.21*f.h;p.ring(a,b,r,r*.075,'#fff');crane(p,a,b,r,'#fff')}},
};
Object.assign(A,{
OAW:{eng:'#f1f3f4',wl:'#e3141b',body(p,g){const q=g.R*1.6,s=g.L;p.poly([[g.f0,q],[g.f0+s*.0,g.R*.9],[s*.80,g.R*.45],[s*.765,-.1*g.R],[s*.69,-g.R*.75],[s*.62,-q],[s*.80,-q],[s*.90,-g.R*.55],[s*.965,g.R*.5],[s*.965,q]],'#e3141b');p.text('helvetic',s*.13,-.06*g.R,.86*g.R,'#808488',{sk:-.18,sx:1.1});p.text('airways',s*.245,-.32*g.R,.22*g.R,'#808488',{w:400})},
 fin(p,f){p.band(-.2,1,'#e3141b');const[a,b]=f.at(.52,.40);cross(p,a,b,.21*f.h,'#fff')}},
AUA:{eng:'#d81e05',wl:'#c8142b',body(p,g){const w=p.text('Austrian',g.L*.165,.42*g.R,.52*g.R,'#d2142c',{f:SERIF,w:400});arrow(p,g.L*.165+(p.flip?-.3:w+.3),.42*g.R,.62*g.R,'#d2142c',p.flip);p.poly([[g.f0-1,g.R*1.6],[g.f0-1,g.R*1.42],[g.f0+g.L*.05,g.R*1.12],[g.L*.93,g.R*.98],[g.L*.93,g.R*1.6]],'#d2142c')},
 fin(p,f){p.path([[...f.at(-1,-.1)],[...f.at(-1,.18)],[...f.at(.1,.22),...f.at(1.2,.10)],[...f.at(1.2,-.1)]],'#d2142c');p.path([[...f.at(-.5,.84)],[...f.at(.4,.86),...f.at(1.3,.93)],[...f.at(1.3,1.1)],[...f.at(-.5,1.1)]],'#d2142c');const[a,b]=f.at(.42,.42);arrow(p,a+(p.flip?.17:-.17)*f.h,b,.2*f.h,'#d2142c',p.flip)}},
BAW:{base:'#eef0f2',eng:'#0a1f5c',wl:'#eef0f2',body(p,g){const s=g.L,q=g.R*1.6;p.path([[-1,-q],[-1,-.30*g.R],[s*.05,-.30*g.R],[s*.66,-.40*g.R],[s*.80,-.52*g.R,s*.86,-q]],'#0a1f5c');const a=s*.10,w=s*.155;
  p.path([[a,.62*g.R],[a+w*.35,.92*g.R,a+w,.86*g.R],[a+w*.5,.78*g.R,a+w*.30,.60*g.R],[a+w*.15,.52*g.R,a,.62*g.R]],'#c8102e');p.path([[a+w*.05,.57*g.R],[a+w*.25,.62*g.R,a+w*.33,.42*g.R],[a+w*.2,.44*g.R,a+w*.05,.57*g.R]],'#0a1f5c');
  p.text('BRITISH AIRWAYS',s*.145,.24*g.R,.33*g.R,'#0a1f5c',{f:SERIF,w:700,sx:1.05});p.poly([[s*.955,-q],[s*.945,q],[s+1,q],[s+1,-q]],'#c8102e')},
 fin(p,f){const W=(a,b,c,d,col)=>p.path([[...f.at(-.8,a)],[...f.at(-.1,a+.10),...f.at(.35,a-.02),...f.at(1.15,c)],[...f.at(1.15,d)],[...f.at(.35,b-.02),...f.at(-.1,b+.10),...f.at(-.8,b)]],col);
  W(.60,.80,.72,.95,'#c8102e');W(.40,.50,.30,.56,'#0a1f5c');W(.05,.26,-.06,.16,'#c8102e');W(-.12,-.02,-.3,-.14,'#0a1f5c')}},
EZY:{eng:'#ff6600',wl:'#ff6600',body(p,g){const s=g.L,q=g.R*1.6;p.path([[g.f0-.5,q],[g.f0-1.2,g.R],[s*.735,-.1*g.R,s*.66,-g.R*.8],[s*.63,-q],[s*.86,-q],[s*.92,-.4*g.R,s*.965,.35*g.R],[s*.965,q]],'#ff6600');
  p.path([[s*.045,.85*g.R],[s*.12,.62*g.R,s*.17,.26*g.R],[s*.34,.05*g.R,s*.52,-.65*g.R],[s*.44,.75*g.R,s*.37,1.05*g.R],[s*.2,1.35*g.R,s*.045,.85*g.R]],'#ff6600');p.text('easyJet',s*.165,.42*g.R,.52*g.R,'#fff',{f:'"Cooper Black",'+SERIF,w:900,sx:.98,st:4})},
 fin(p,f){p.band(-.2,1,'#ff6600');const[a,b]=f.at(.46,.56),[c,d]=f.at(.4,.2),[e,h]=f.at(.5,.9);p.text('easyJet',a,b,.17*f.h,'#fff',{f:'"Cooper Black",'+SERIF,w:900,mid:1,rot:Math.atan2(h-d,e-c),st:4})}},
AFR:{eng:'#f3f4f5',wl:'#f3f4f5',body(p,g){const h=.44*g.R,b=.44*g.R,s=g.L*.15,k=p.flip?1:0,w=p.text('AIRFRANCE',s+(k?h*.95:0),b,h,'#002157',{sx:1.12,w:700});const a=k?s:s+w+h*.2,d=h*.75;p.poly(k?[[a+d,b],[a+d*.55,b],[a,b+h],[a+d*.25,b+h]]:[[a,b],[a+d*.45,b],[a+d,b+h],[a+d*.75,b+h]],'#e4002b')},
 fin(p,f){const B=(a,b,c,d,col,t=1.02)=>p.poly([f.at(a,-.02),f.at(b,-.02),f.at(d,t),f.at(c,t)],col);B(.02,.24,.10,.42,'#002157');B(.33,.47,.52,.70,'#002157');B(.55,.63,.78,.90,'#002157');p.poly([f.at(.70,-.02),f.at(1.1,-.02),f.at(1.1,.72)],'#e4002b')}},
KLM:{base:'#eef1f3',eng:'#eef1f3',wl:'#eef1f3',body(p,g){const s=g.L,q=g.R*1.6,c='#009fe0';p.path([[-1,q],[-1,-.55*g.R],[s*.035,-.62*g.R],[s*.10,-.55*g.R,s*.20,-.42*g.R],[s*.45,-.12*g.R,s*.78,.02*g.R],[s*.86,.10*g.R,s*.93,.52*g.R],[s*.95,q]],c);p.line([[-1,-.55*g.R],[s*.035,-.62*g.R],[s*.10,-.55*g.R,s*.20,-.42*g.R],[s*.45,-.12*g.R,s*.78,.02*g.R],[s*.86,.10*g.R,s*.93,.52*g.R]],.07*g.R,'#0b2f6b');
  const cap=/^E/.test(g.t),t=cap?'cityhopper':'Royal Dutch Airlines',a=s*.15,h=.36*g.R,k=p.flip,w2=cap?s*.085:s*.12,x0=k?a+w2+.3:a;const w=p.text('KLM',x0,.40*g.R,h,'#fff',{sx:1.25,st:3});crown(p,x0+w/2,.86*g.R,h*.55,'#fff');p.text(t,k?a:a+w+.35,.40*g.R,cap?h*.72:h*.5,'#fff',{w:400})},
 fin(p,f){const[a,b]=f.at(.56,.38),h=.115*f.h;const w=p.text('KLM',a,b,h,'#00a1de',{sx:1.2,mid:1,st:3});crown(p,a,b+h*1.35,h*.62,'#00a1de')}},
UAE:{base:'#f4f2ec',eng:'#f1efe9',wl:'#d71a21',body(p,g){const s=g.L,q=g.R*1.6,big=g.t==='A388';p.path([[g.f0+s*.02,q],[g.f0,1.1*g.R],[s*.74,.2*g.R,s*.64,-.42*g.R],[s*.72,-.42*g.R,s*.80,.1*g.R],[g.f0+s*.09,.85*g.R],[g.f0+s*.11,q]],'#d71a21');
  const h=(big?.98:.86)*g.R,b=(big?-.02:-.12)*g.R,w=p.text('Emirates',s*(big?.12:.135),b,h,'#6e5f45',{f:SERIF,w:700,sx:1.05});p.text('\u0627\u0644\u0625\u0645\u0627\u0631\u0627\u062a',s*(big?.12:.135)+w+s*.012,b+h*.42,h*.5,'#6e5f45',{f:SERIF,w:700})},
 fin(p,f){const S=(P,c)=>p.path(P.map(q=>q.length===2?f.at(...q):[...f.at(q[0],q[1]),...f.at(q[2],q[3])]),c);
  S([[-.6,-.1],[.05,.20,.02,.52],[.30,.62,.42,.70],[.30,.35,.34,-.1]],'#d71a21');S([[.02,.52],[.15,.74,.75,1.05],[1.2,1.05],[1.2,.88],[.75,.80,.42,.62],[.2,.55,.02,.52]],'#00843d');S([[.34,-.1],[.36,.16,.55,.30],[.8,.45,1.2,.52],[1.2,.22],[.8,.12,.7,-.1]],'#1d1d1b')}},
QTR:{base:'#dfe2e1',eng:'#dfe2e1',wl:'#5c0632',body(p,g){const s=g.L,w=p.text('QATAR',s*.125,-.34*g.R,.92*g.R,'#6b0f3f',{f:SERIF,w:700,sx:1.16});p.text('\u0627\u0644\u0642\u0637\u0631\u064a\u0629',s*.125+w+s*.045,.42*g.R,.40*g.R,'#8c9296',{f:SERIF,w:700,sx:1.3})},
 fin(p,f){const c='#6b0f3f',S=P=>p.path(P.map(q=>q.length===2?f.at(...q):[...f.at(q[0],q[1]),...f.at(q[2],q[3])]),c);
  S([[.16,.14],[.10,.24,.20,.36],[.30,.50,.52,.60],[.70,.66,.92,.60],[.86,.50,.98,.42],[.84,.36,.92,.26],[.78,.22,.84,.10],[.74,.10,.70,-.05],[.45,-.05],[.50,.10,.44,.18],[.34,.22,.30,.12],[.24,.10,.16,.14]]);
  S([[.26,.46],[.40,.72,1.02,.86],[1.02,.82],[.50,.68,.36,.47]]);S([[.34,.54],[.52,.84,1.02,.98],[1.02,.94],[.60,.80,.42,.55]]);S([[.48,.56],[.66,.70,1.02,.74],[1.02,.68],[.72,.64,.58,.55]]);
  p.path([f.at(.30,.27),[...f.at(.36,.33),...f.at(.44,.30)],[...f.at(.38,.26),...f.at(.30,.27)]],'#dfe2e1')}},
THY:{base:'#f1f3f4',eng:'#f1f3f4',wl:'#c70a0c',body(p,g){const s=g.L;p.text('TURKISH AIRLINES',s*.135,.36*g.R,.42*g.R,'#232b45',{sx:1.02});
  for(let i=0;i<6;i++){const a=s*(.50+.030*i),k=i%2?.9:1;p.path([[a,-.75*g.R],[a+s*.055,-.45*g.R,a+s*.07*k,.15*g.R],[a+s*.075*k,.55*g.R,a+s*.045,.85*g.R],[a+s*.062*k,.45*g.R,a+s*.050*k,.10*g.R],[a+s*.035,-.35*g.R,a,-.75*g.R]],'#c3c8cb')}},
 fin(p,f){p.band(-.2,1,'#c70a0c');const[a,b]=f.at(.52,.46),r=.235*f.h;p.ring(a,b,r,r*.07,'#fff');const P=(u,v)=>[a+u*r,b+v*r];p.path([P(-.22,.98),[...P(-.05,.55),...P(-.42,.10)],[...P(-.62,-.12),...P(-.82,-.30)],[...P(-.45,-.28),...P(-.25,-.20)],[...P(.25,-.16),...P(.86,-.42)],[...P(.40,-.02),...P(.18,.22)],[...P(-.02,.50),...P(-.22,.98)]],'#fff')}},
UAL:{eng:'#0a3cb4',wl:'#f1f3f4',body(p,g){const s=g.L;p.text('UNITED',s*.14,-.10*g.R,.72*g.R,'#0a3cb4',{sx:1.42,w:700,st:2});p.path([[-1,-1.6*g.R],[-1,-.74*g.R],[s*.04,-.72*g.R],[s*.14,-.40*g.R,s*.24,-.78*g.R],[s*.40,-1.0*g.R,s*.60,-.72*g.R],[s*.78,-.36*g.R,s*.94,.18*g.R],[s*.90,-1.6*g.R]],'#e3e6e9');p.line([[s*.02,-.72*g.R],[s*.14,-.40*g.R,s*.24,-.78*g.R],[s*.40,-1.0*g.R,s*.60,-.72*g.R],[s*.78,-.36*g.R,s*.94,.18*g.R]],.05*g.R,'#3a4350')},
 fin(p,f){const x=p.x,g=x.createLinearGradient(0,0,0,f.h);g.addColorStop(0,'#1f9be0');g.addColorStop(.55,'#0f62c8');g.addColorStop(1,'#08309a');x.fillStyle=g;x.fillRect(-1,-1,f.X+2,f.h+2);
  const[a,b]=f.at(1.06,-.02),R=.80*f.h;x.save();x.beginPath();x.arc(a,b,R,0,7);x.clip();x.strokeStyle='#6fd0f7';x.lineWidth=.018*f.h;for(const k of[.18,.36,.54,.70,.84,.94]){x.beginPath();x.ellipse(a,b,R*k,R,-.45,0,7);x.stroke()}for(const v of[-.2,0,.2,.4,.58,.74,.88]){x.save();x.translate(a,b);x.rotate(-.45);x.beginPath();x.ellipse(0,R*v,R*Math.sqrt(1-v*v),R*.07,0,0,7);x.stroke();x.restore()}x.restore()}},
ACA:{eng:'#15171a',wl:'#f1f3f4',body(p,g){const s=g.L,q=g.R*1.6;p.path([[-1,-q],[-1,-.62*g.R],[s*.05,-.70*g.R],[s*.5,-.80*g.R,s*.80,-.92*g.R],[s*.86,-q]],'#15171a');p.path([[s*.012,.46*g.R],[s*.03,.80*g.R,s*.060,.82*g.R],[s*.072,.56*g.R,s*.066,.34*g.R],[s*.035,.36*g.R,s*.012,.46*g.R]],'#15171a');
  p.text('AIR CANADA',s*.135,.40*g.R,.46*g.R,'#15171a',{sx:1.28,w:700});const a=s*.146,b=-.30*g.R,r=.24*g.R;p.ring(a,b,r,r*.12,'#d22630');leaf(p,a,b,r*.80,'#d22630')},
 fin(p,f){p.band(-.2,1,'#15171a');const[a,b]=f.at(.50,.27),r=.215*f.h;p.ring(a,b,r,r*.10,'#e0202e');leaf(p,a,b,r*.82,'#e0202e')}},
SAS:{base:'#dcdddb',eng:'#dcdddb',wl:'#1433a0',body(p,g){const s=g.L,q=g.R*1.6;p.text('SAS',s*.20,-.72*g.R,1.30*g.R,'#ced1d2',{sx:1.35,sk:-.16,w:700,st:5});p.path([[g.f0+s*.05,q],[g.f0+s*.04,.75*g.R],[s*.755,-.25*g.R,s*.60,-.95*g.R],[s*.55,-q],[s*.88,-q],[s*.93,-.4*g.R,s*.965,.3*g.R],[s*.965,q]],'#1433a0');
  p.text('Scandinavian',s*.135,-.62*g.R,.15*g.R,'#6e7476',{w:400})},
 fin(p,f){p.band(-.2,1,'#1433a0');const[a,b]=f.at(.52,.20);p.text('SAS',a+.03*f.h,b,.19*f.h,'#fff',{mid:1,sk:-.18,sx:.98,w:700,st:4})}},
SIA:{eng:'#f1f3f4',wl:'#f1f3f4',body(p,g){const s=g.L;p.text('SINGAPORE AIRLINES',s*.13,.42*g.R,.36*g.R,'#0f1f4b',{sx:1.2,w:700});
const B=(o,w,a,c)=>p.path([[s*a,(.14-o)*g.R],[s*(a+.12),(.22-o)*g.R,s*.45,(.20-o)*g.R],[s*.75,(.18-o)*g.R,s*.90,(.44-o*.8)*g.R],[s*.89,(.40-(o+w)*.8)*g.R],[s*.75,(.18-o-w)*g.R,s*.45,(.20-o-w)*g.R],[s*(a+.12),(.22-o-w)*g.R,s*a,(.14-o)*g.R]],c);B(0,.34,.125,'#0f1f4b');B(.39,.09,.135,'#dc9a2c');B(.53,.06,.15,'#dc9a2c')},
 fin(p,f){p.band(.02,1,'#0f1f4b');p.poly([f.at(.93,.02),f.at(1.2,.02),f.at(1.2,1),f.at(.93,1)],'#dc9a2c');const S=P=>p.path(P.map(q=>q.length===2?f.at(...q):[...f.at(q[0],q[1]),...f.at(q[2],q[3])]),'#e2b04a');
  S([[.12,.40],[.30,.50,.40,.40],[.44,.62,.78,.78],[.60,.60,.62,.46],[.60,.34,.50,.30],[.34,.28,.30,.38],[.22,.40,.12,.40]]);S([[.26,.32],[.40,.22,.60,.28],[.74,.36,.80,.62],[.88,.34,.70,.22],[.48,.12,.26,.32]]);S([[.30,.18],[.52,.06,.74,.16],[.84,.24,.88,.42],[.94,.20,.76,.09],[.52,-.01,.30,.18]])}},
VLG:{eng:'#fbba16',wl:'#fbba16',body(p,g){const s=g.L,a=s*.15,h=.34*g.R,b=.44*g.R;if(p.flip){const w=p.text('com',a,b,h,'#fbba16',{sx:1.15,w:400,st:2});p.text('vueling',a+w+h*.12,b,h,'#5d6266',{sx:1.15,w:400,st:2})}else{const w=p.text('vueling',a,b,h,'#5d6266',{sx:1.15,w:400,st:2});p.text('com',a+w+h*.12,b,h,'#fbba16',{sx:1.15,w:400,st:2})}},
 fin(p,f){const n=17,d=f.h/n;for(let j=0;j<n+1;j++)for(let i=-2;i<f.X/d+2;i++){const x=(i+(j%2)/2)*d,y=(j+.3)*d,k=.30+.16*Math.min(1,j/n*1.3),v=(i*7+j*13)%17;p.circle(x,y,d*k,v===3?'#fbba16':v%4===1?'#8b9296':'#4d5458')}}},
});
A.CLH={...A.DLH};
const LEAF=[[0,1],[.17,.68],[.38,.79],[.30,.33],[.52,.55],[.58,.42],[.88,.47],[.78,.20],[.90,.12],[.40,-.30],[.46,-.46],[.06,-.40],[.08,-.95]];
function leaf(p,a,b,r,c){const P=LEAF.map(([u,v])=>[a+u*r,b+v*r*.92]);p.poly([...P,...LEAF.slice().reverse().map(([u,v])=>[a-u*r,b+v*r*.92])],c)}
/** three small balls and a cross on a bar: the royal crown, simplified */
function crown(p,a,b,r,c){p.rect(a-r*.62,b-r*.35,r*1.24,r*.2,c);for(const i of[-1.5,-.5,.5,1.5])p.circle(a+i*r*.36,b+r*.12-Math.abs(i)*r*.05,r*.15,c);p.rect(a-r*.07,b+r*.32,r*.14,r*.42,c);p.rect(a-r*.2,b+r*.46,r*.4,r*.13,c)}
/** Austrian arrow: points up and to the right as seen by the reader; a = left edge as read */
function arrow(p,a,b,h,c,flip){const d=flip?-1:1,P=(u,v)=>[a+d*u*h,b+v*h];p.path([P(0,.86),[...P(.8,1.02),...P(1.75,1.0)],[...P(1.2,.55),...P(.62,0)],[...P(.75,.40),...P(1.05,.80)],[...P(.6,.88),...P(0,.86)]],c)}
function flower(p,a,b,r,c,o){const x=p.x;for(const[c1,k]of o?[[o,1.0],[c,.82]]:[[c,1]]){for(let i=0;i<9;i++){const t=i/9*Math.PI*2+.3,l=r*(i%2?.86:1);x.save();x.translate(a,b);x.rotate(t);x.fillStyle=c1;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(l*.35,l*.30*k,l*.7,l*.24*k,l*k,0);x.bezierCurveTo(l*.7,-l*.24*k,l*.35,-l*.30*k,0,0);x.fill();x.restore()}}
 if(o){p.circle(a,b,r*.34,o);for(let i=0;i<7;i++){const t=i/6*Math.PI*2;p.circle(a+(i<6?Math.cos(t)*r*.2:0),b+(i<6?Math.sin(t)*r*.2:0),r*.088,'#f3cf3a')}}}
/** flying crane, head to the front (−x) and up */
function crane(p,a,b,r,c){const P=(u,v)=>[a+u*r,b+v*r],Q=(...q)=>{const o=[];for(let i=0;i<q.length;i+=2)o.push(...P(q[i],q[i+1]));return o};
 p.path([P(-.86,.40),Q(-.62,.36,-.46,.20,-.30,.02),Q(-.12,.10,.25,.16,.80,.36),Q(.55,.12,.40,.08,.30,.02),P(.66,.10),Q(.48,-.06,.30,-.10,.22,-.12),P(.50,-.10),Q(.30,-.26,.10,-.28,-.06,-.26),Q(-.30,-.22,-.42,-.06,-.50,.06),Q(-.60,.22,-.72,.32,-.86,.40)],c);
 p.path([P(-.02,-.22),P(.62,-.50),P(.70,-.42),P(.16,-.14)],c)}
const HAS=c=>!!A[c];
/** g = {L,R,s0,s1} fuselage; f = {z0,z1,h,le:[a,b],te:[a,b]} fin, le(q)=a+b*q in metres; base = panel texture */
function paint(code,g,f,base){const l=A[code],W=hi?3072:2048,H=W/4,B=cv(W,H),x=B.getContext('2d');x.fillStyle=l.base||'#f1f3f4';x.fillRect(0,0,W,H);
 const kx=W/g.L,ky=H/(2*Math.PI*g.R);for(const up of[0,1]){x.save();x.beginPath();x.rect(0,up?0:H/2,W,H/2);x.clip();x.setTransform(kx,0,0,up?ky:-ky,0,up?H*.25:H*.75);l.body(pen(x,FLIP(up)),g);x.restore()}
 if(base){x.globalCompositeOperation='multiply';x.drawImage(base,0,0,W,H);x.globalCompositeOperation='source-over'}
 const w=hi?512:256,T=cv(w*2,w),t=T.getContext('2d'),X=f.z1-f.z0,at=(c,q)=>{const a=f.le[0]+f.le[1]*q,e=f.te[0]+f.te[1]*q;return[a+(e-a)*c,q*f.h]};
 for(const side of[0,1]){t.save();t.beginPath();t.rect(side*w,0,w,w);t.clip();t.setTransform(1,0,0,1,0,0);t.fillStyle=l.base||'#f1f3f4';t.fillRect(side*w,0,w,w);t.setTransform(w/X,0,0,-w/f.h,side*w,w);const p=pen(t,!!side);p.band=(a,b,c)=>p.rect(-1,a*f.h,X+2,(b-a)*f.h,c);l.fin(p,{h:f.h,X,at,w:q=>at(1,q)[0]-at(0,q)[0]});t.restore()}
 return{body:B,tail:T,eng:l.eng,wl:l.wl,belly:l.belly}}
const FLIP=up=>!!up;// which half of the wrap is the starboard side
window.Lack={paint,has:HAS,A,pen};
})();
