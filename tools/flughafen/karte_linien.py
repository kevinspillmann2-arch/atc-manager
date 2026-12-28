"""Cleans the painted lines of map.svg against the aerial photos (three years).
The source map joins separate strokes with false connecting lines (zigzags at the stands). A stroke next to a sharp
turn that is visible in none of the photos is removed. Red hatched areas are found and measured (angle) as well.
usage: karte_linien.py map_in.svg map_out.svg TILES_DIR   (tiles: year_east_north_pixels.npy, see dl.py)"""
import sys,re,glob,os,math,json
import numpy as np
from shapely.geometry import LineString,Polygon
from shapely.ops import unary_union,polygonize
from scipy.ndimage import gaussian_filter1d
A=np.load(os.path.dirname(os.path.abspath(__file__))+'/aff.npy');T={}
for f in glob.glob(sys.argv[3]+'/*.npy'):
    y,e,n,p=map(int,os.path.basename(f)[:-4].split('_'));k=(y,e,n)
    if k not in T or T[k][0]<p:T[k]=(p,f)
T={k:np.load(v[1],mmap_mode='r') for k,v in T.items()}
def px(x,y,yr):
    E,N=A[0]+A[2]*x+A[3]*y,A[1]+A[4]*x+A[5]*y;o=np.full(x.shape+(3,),np.nan);e0,n0=E//1000,N//1000
    for e,n in {(int(a),int(b)) for a,b in zip(e0.ravel(),n0.ravel())}:
        M=T.get((yr,e,n))
        if M is None:continue
        s=M.shape[0]/1000;k=(e0==e)&(n0==n);o[k]=M[np.clip(((n+1)*1000-N[k])*s,0,M.shape[0]-1).astype(int),np.clip((E[k]-e*1000)*s,0,M.shape[1]-1).astype(int)]
    return o
IDX=dict(y=lambda c:(c[...,0]+c[...,1])/2-c[...,2],r=lambda c:c[...,0]-(c[...,1]+c[...,2])/2,w=lambda c:c.mean(-1))
def seen(a,b,kind):
    """share of the stroke with a coloured line on it, best year and sideways shift"""
    a,b=np.array(a),np.array(b);L=np.hypot(*(b-a));d=(b-a)/L;n=np.array([-d[1],d[0]]);t=np.arange(min(.6,L*.12),L-min(.6,L*.12),.33);u=np.arange(-3.6,3.61,.3);best=None
    X=a[0]+d[0]*t[:,None]+n[0]*u;Y=a[1]+d[1]*t[:,None]+n[1]*u
    for yr in(2019,2022,2025):
        v=IDX[kind](px(X,Y,yr))
        if np.isnan(v).mean()>.3:continue
        v=np.nan_to_num(v,nan=np.nanmedian(v));v=v-np.median(v,1)[:,None];s=max((v[:,i:i+2].max(1)>(9 if kind=='w' else 5)).mean() for i in range(len(u)-1) if abs(u[i])<1.6);best=s if best is None else max(best,s)
    return best
S=open(sys.argv[1]).read().replace('stroke-width=".8"/>','stroke-width=".5"/>');j0=S.find('<g stroke-linecap="butt"');t0=S.rfind('</g></g>',0,j0)+8;t1=S.find('</g>',j0);B=S[t0:t1];stat={};RED=[];BARS=[]
ST=[(np.array(s['p']),np.array([math.sin(math.radians(s['h'])),-math.cos(math.radians(s['h']))])) for s in json.load(open(os.path.dirname(os.path.abspath(__file__))+'/../../data.json'))['S']]
def stand(g):
    """yellow stroke at a stand: True = false connecting line (neither on the centre line nor square to it)"""
    a,b=np.array(g[0]),np.array(g[1]);d=b-a;L=np.hypot(*d);r=None
    for p,u in ST:
        n=np.array([-u[1],u[0]]);la,lb=(a-p)@n,(b-p)@n;q=max(abs((a-p)@u),abs((b-p)@u))
        if q>75 or min(abs(la),abs(lb))>7 or max(abs(la),abs(lb))>14:continue
        t=math.degrees(math.asin(min(1,abs(d@n)/L)));w=t>80 or t<4 and abs(la)<1.6 and abs(lb)<1.6
        if t>80 and L<13:return 'bar'
        if w:return False
        if min(abs((a-p)@u),abs((b-p)@u))<32:r=True
    return r
def fix(m):
    a=m.group(0);k=re.search(r'class="(\w+)"',a)[1];q=re.search(r' d="([^"]*)"',a);kind={'yl':'y','yb':'y','rl':'r','wl':'w'}.get(k)
    if not kind:return a
    G=[];p=s0=None  # segments: start, end, command text, end vector, start vector
    for c,v in re.findall(r'([A-Za-z])([^A-Za-z]*)',q[1]):
        v=[float(x) for x in re.findall(r'-?\d*\.?\d+',v)]
        if c=='M':p=s0=tuple(v[:2]);G.append(None);v=v[2:];c='L'
        if c=='Z':
            if math.dist(p,s0)>.05:G.append((p,s0,'L',s0))
            p=s0;continue
        z={'L':2,'Q':4,'C':6}[c]
        for i in range(0,len(v),z):
            e=tuple(v[i+z-2:i+z])
            if math.dist(p,e)>.05:G.append((p,e,c,tuple(v[i:i+z])))
            p=e
    def sharp(i,j):
        if i<0 or j>=len(G) or not G[i] or not G[j]:return False
        f,g=G[i],G[j];e=np.subtract(f[1],f[3][-4:-2] if f[2]!='L' else f[0]);h=np.subtract(g[3][:2],g[0]);return float(e@h)<-.02*np.hypot(*e)*np.hypot(*h) or float(e@h)<.35*np.hypot(*e)*np.hypot(*h) and g[2]==f[2]=='L'
    drop=set()
    for i,g in enumerate(G):
        if g and g[2]=='L' and math.dist(g[0],g[1])>2.2 and (sharp(i-1,i) or sharp(i,i+1)):
            if kind=='y' and (w:=stand(g)) is not None:
                if w:drop.add(i)
                if w=='bar' and k=='yl':BARS.append((g[0],g[1]))
                continue
            s=seen(g[0],g[1],kind);lim=.3 if kind!='w' else .12
            if s is not None and s<lim:drop.add(i)
    stat[k]=np.add(stat.get(k,(0,0)),(len(drop),len([g for g in G if g])))
    out='';p=None
    for i,g in enumerate(G):
        if not g or i in drop:continue
        if p is None or math.dist(p,g[0])>.01:out+='M%g %g'%g[0]
        out+=g[2]+' '.join('%g'%v for v in g[3]);p=g[1]
        if k=='rl':RED.append(LineString([g[0],g[1]]))
    return a.replace(q[1],out) if out else ''
B=re.sub(r'<path[^>]*?/?>',fix,B);print({k:tuple(map(int,v)) for k,v in stat.items()})
# hatched red areas
ext=[LineString([np.array(l.coords[0])-(d:=np.subtract(l.coords[1],l.coords[0])/l.length)*.9,np.array(l.coords[1])+d*.9]) for l in RED if l.length>.2];H=[];n=0
for g in polygonize(unary_union(ext)):
    if not 25<g.area<900 or g.buffer(-1.5).is_empty:continue
    x0,y0,x1,y1=g.bounds;X,Y=np.meshgrid(np.arange(x0,x1,.33),np.arange(y0,y1,.33));import shapely
    k=shapely.contains_xy(g.buffer(-.9),X,Y);best=(0,0,2.)
    if k.sum()<60:continue
    for yr in(2019,2022,2025):
        v=IDX['r'](px(X[k],Y[k],yr))
        if np.isnan(v).any():continue
        v=np.clip(v-np.median(v),-6,14)
        q=[];co=np.array(g.exterior.coords);ed=[math.degrees(math.atan2(*(f-e)[::-1])) for e,f in zip(co,co[1:]) if math.dist(e,f)>4]
        for an in range(0,180,5):
            if any(abs((an-e+90)%180-90)<14 for e in ed):continue
            c,s=math.cos(math.radians(an)),math.sin(math.radians(an));r=-X[k]*s+Y[k]*c
            for per in np.arange(1.35,1.7,.05):
                ph=r*2*math.pi/per;z=math.hypot((v*np.cos(ph)).mean(),(v*np.sin(ph)).mean())
                q.append((z,an,per))
        if not q:continue
        z,an,per=max(q);z/=np.median([w[0] for w in q])+1e-6
        if z>best[0]:best=(z,an,per)
    H.append((g,*best))
H.sort(key=lambda h:-h[1]);print('areas',len(H));o=''
gate=[p for p,u in ST]
near=lambda g:min(np.hypot(*(p-g.centroid.coords[0])) for p in gate)<45
OK=[(g,50 if 38<an<66 else an) for g,z,an,per in H if near(g) and (38<an<66 and z>(2.4 if g.area<360 else 3.6) or z>7)]
for g,z,an,per in H:  # the other half of an area that a stand boundary cuts in two
    for f,a in list(OK):
        if g is not f and g.area<250 and not any(g is q for q,_ in OK) and g.buffer(.1).intersection(f).area>.8 and (v:=unary_union([g,f]).buffer(.05)).area/v.convex_hull.area>.93:OK.append((g,a));break
for g,an in OK:
    print(round(g.area),[round(v) for v in g.centroid.coords[0]],an);per=1.5
    c,s=math.cos(math.radians(an)),math.sin(math.radians(an));cx,cy=g.centroid.coords[0];R=60;gi=g.buffer(-.1);per=1.5
    for i in np.arange(-R,R,per):
        l=LineString([(cx-s*i-c*R,cy+c*i-s*R),(cx-s*i+c*R,cy+c*i+s*R)]).intersection(gi)
        for l in getattr(l,'geoms',[l]):
            if l.geom_type=='LineString' and l.length>.5:o+='M%.1f %.1fL%.1f %.1f'%(*l.coords[0],*l.coords[-1])
    n+=1
i=B.find('>',B.find('<g stroke-linecap="butt"'))+1;B=B[:i]+f'<path class="rl" d="{o}" stroke-width=".2"/><path class="yl" d="{''.join('M%g %gL%g %g'%(*a,*b) for a,b in BARS)}" stroke-width=".32"/>'+B[i:];print('hatched',n)
open(sys.argv[2],'w').write(S[:t0]+B+S[t1:])
