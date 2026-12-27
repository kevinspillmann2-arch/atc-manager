import numpy as np,pickle,json,mapbox_earcut as ec
from scipy.ndimage import map_coordinates,gaussian_filter,distance_transform_edt,maximum_filter,zoom
from PIL import Image
from reg_t import fwd,inv
Image.MAX_IMAGE_PIXELS=None
import gzip
OUT='../../models/flughafen/'
def gz(n,b):open(OUT+n,'wb').write(gzip.compress(b,9,mtime=0))
DT=np.load('dtm.npy');DS=np.load('dsm.npy')
def hs(A,x,y):
    E,N=fwd(x,y);return map_coordinates(A,[(1261000-N)/2-.5,(E-2681000)/2-.5],order=1,mode='nearest')
# --- terrain: 20 m grid, flat (0) on the airfield, real relief outside
nx,ny=296,351;gy,gx=np.mgrid[0:ny,0:nx]*20.;gx-=2600;gy-=4000
P=np.asarray(Image.open('k_p8.png').resize((1475,1750),Image.BOX))[...,3]>60;R=np.asarray(Image.open('k_r8.png').resize((1475,1750),Image.BOX))[...,3]>60
pav=P|R;d=distance_transform_edt(~pav)*4.
ys,xs=np.mgrid[0:1750:6,0:1475:6];w=pav[::6,::6];h=hs(DT,xs*4.-2598,ys*4.-3998);A=np.c_[np.ones(w.sum()),xs[w],ys[w]];c,*_=np.linalg.lstsq(A,h[w],rcond=None);print('airfield plane',c,'residual',np.std(A@c-h[w]))
ref=lambda x,y:c[0]+c[1]*(x+2598)/4+c[2]*(y+3998)/4
dist=lambda x,y:map_coordinates(d,[(y+3998)/4,(x+2598)/4],order=1,mode='nearest')
DTs=gaussian_filter(DT,4)
def H(x,y):
    k=np.clip((dist(x,y)-110)/170,0,1);k=k*k*(3-2*k);z=hs(DTs,x,y)-ref(x,y);return z*k
T=H(gx,gy);print('terrain',T.min(),T.max(),(abs(T)<.05).mean())
# --- buildings
D=[q for t in(41,42,43,44) for q in pickle.load(open(f'g{t}.pkl','rb'))];pos=[];cls=[];tin=[];meta=[];seen=set();nr=0
def tri(rings):
    P=np.vstack(rings);n=np.zeros(3);r=rings[0]
    n=np.cross(r-r[0],np.roll(r,-1,0)-r[0]).sum(0);ln=np.linalg.norm(n)
    if ln<1e-6:return np.zeros((0,3,3)),None
    n/=ln
    if len(rings)==1 and len(r)==3:return r[None],n
    a=int(np.argmax(abs(n)));u=[(1,2),(0,2),(0,1)][a];e=np.cumsum([len(q) for q in rings]).astype(np.uint32)
    i=ec.triangulate_float64(P[:,u],e).reshape(-1,3);t=P[i]
    if len(t):
        m=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);f=(m@n)<0;t[f]=t[f][:,::-1]
    return t,n
def usage(d,x,y,h,area):
    o=d['attr'].get('OBJEKTART','')
    if o=='Lagertank':return 5
    if o in('Hochkamin','Turm','Sakraler Turm'):return 6
    if o in('Flugdach','Offenes Gebaeude'):return 7
    if 1150<x-0<2000 and False:return 0
    air=dist(np.array([x]),np.array([y]))[0]
    if 1240<x<1600 and 720<y<1150 and h>18:return 3      # The Circle
    if (150<x<950 and -520<y<-120 and h>8) or (650<x<1150 and 380<y<900) :return 0  # Dock E, A, B, Airside Center
    if 1000<x<1500 and 380<y<1000 and h>10:return 1       # terminals
    if 700<x<2000 and 1000<y<1800 and area>2500 and h>13:return 2  # hangars / maintenance
    if area>1800 and h<16:return 4                         # halls, logistics
    if h>16 or area>900:return 1
    return 8                                               # houses
for q in D:
    if q['attr'].get('OBJEKTART') in('Unterirdisches Gebaeude','Gebaeude unsichtbar') or q['id'] in seen:continue
    seen.add(q['id']);x,y=q['c'];rp=np.vstack([r[0] for r in q['roof']]);area=0;rt=[];wt=[]
    for r in q['roof']:
        t,n=tri(r)
        if len(t):rt.append(t);area+=abs((t[:,1,0]-t[:,0,0])*(t[:,2,1]-t[:,0,1])-(t[:,1,1]-t[:,0,1])*(t[:,2,0]-t[:,0,0])).sum()/2
    for r in q['wall']:
        t,n=tri(r)
        if len(t):wt.append(t)
    if area<12 or not rt:continue
    if area<45 and np.hypot(x-500,y-300)>2300:continue
    ga,gb=inv(rp[:,0],rp[:,1]);g0=np.median(hs(DT,ga,gb));base=min(g0,hs(DT,np.array([x]),np.array([y]))[0]);h=q['z'][1]-base
    if h<2:continue
    u=usage(q,x,y,h,area);dz=H(np.array([x]),np.array([y]))[0]
    for k,L in((0,rt),(1,wt)):
        for t in L:
            v=t.reshape(-1,3);a,b=inv(v[:,0],v[:,1]);z=v[:,2]-base+dz
            if k==1:
                if z.max()<dz-.5:continue
                z=np.maximum(z,dz-3)
            pos.append(np.stack([a,z,b],1).reshape(-1,3,3));cls.append(np.full(len(t),u*2+k,np.uint8));tin.append(np.full(len(t),nr*37%251,np.uint8))
    meta.append((x,y,h,area,u));nr+=1
V=np.concatenate(pos);C=np.concatenate(cls);TI=np.concatenate(tin);print('buildings',nr,'triangles',len(V),np.bincount(C//2),'bounds',V.reshape(-1,3).min(0),V.reshape(-1,3).max(0))
o=np.argsort(C,kind='stable');V=V[o];C=C[o];TI=TI[o]
a=V[:,1]-V[:,0];b=V[:,2]-V[:,0];ok=np.linalg.norm(np.cross(a,b),axis=1)>.02;V=V[ok];C=C[ok];TI=TI[ok]
q=np.round(V.reshape(-1,3)*np.array([8,16,8])).astype(np.int16);gz('gebaeude.gz',q.T.copy().tobytes()+TI.tobytes());cnt=np.bincount(C,minlength=18).tolist()
# --- trees from the surface model
gyy,gxx=np.mgrid[-3990:2990:7,-2590:3290:7.];rng=np.random.default_rng(3);gxx=gxx+rng.uniform(-2.6,2.6,gxx.shape);gyy=gyy+rng.uniform(-2.6,2.6,gyy.shape)
Hc=maximum_filter(DS-DT,3);hh=hs(Hc,gxx,gyy);M=np.load('m2022.npy',mmap_mode='r');E,N=fwd(gxx,gyy);r=np.clip(((1261000-N)/.8).astype(int),0,8749);k=np.clip(((E-2681000)/.8).astype(int),0,7499);col=np.asarray(M[r,k]).astype(float);green=col[...,1]-np.maximum(col[...,0],col[...,2])
Bm=maximum_filter(np.asarray(Image.open('k_b8.png')),9);bx=Bm[np.clip(((gyy+4000)/.8).astype(int),0,Bm.shape[0]-1),np.clip(((gxx+2600)/.8).astype(int),0,Bm.shape[1]-1)]>0
ok=(hh>4)&(hh<38)&(green>4)&~bx&(dist(gxx,gyy)>12);edge=distance_transform_edt(ok)*7;ctr=np.hypot(gxx-400,gyy-100);ok&=(edge<11)|(rng.random(ok.shape)<np.where(ctr<2400,.42,.22));ok&=(ctr<2600)|(rng.random(ok.shape)<.6);tx,ty,th=gxx[ok],gyy[ok],hh[ok];col=col[ok]
con=(col.mean(1)<62)&(rng.random(len(th))<.7);print('trees',len(th),'conifers',con.sum(),np.percentile(th,[5,50,95]))
tz=H(tx,ty);t=np.stack([tx*8,tz*16,ty*8,th*16*np.where(con,-1,1)],1).round().astype(np.int16);gz('baeume.gz',t.T.copy().tobytes())
gz('gelaende.gz',(T*50).round().clip(-32000,32000).astype(np.int16).tobytes())
# --- region: 120 m grid from DHM25/200, relative to the airfield
L=np.loadtxt('DHM200.xyz');xi=((L[:,0]-L[:,0].min())/200).astype(int);yi=((L[:,1].max()-L[:,1])/200).astype(int);G=np.full((yi.max()+1,xi.max()+1),420.);G[yi,xi]=L[:,2];fx0,fy1=L[:,0].min()+2e6,L[:,1].max()+1e6
fn=261;fy,fx=np.mgrid[0:fn,0:fn]*120.-15600;fx+=300;fy+=-400;E,N=fwd(fx,fy);F=map_coordinates(G,[(fy1-N)/200,(E-fx0)/200],order=1,mode='nearest')-ref(np.clip(fx,-2600,3300),np.clip(fy,-4000,3000))
gz('region.gz',(F*20).round().clip(-32000,32000).astype(np.int16).tobytes());print('region',F.min(),F.max())
e0,e1=fwd(np.array([0.,1000,0]),np.array([0.,0,1000]));u=(e0-(2684000-16000))/32000;v=(e1-(1257400-16000))/32000
json.dump(dict(cls=cnt,trees=len(t),grid=[nx,ny,20,-2600,-4000],region=[fn,120,-15300,-16000],ruv=[u[0],(u[1]-u[0])/1000,(u[2]-u[0])/1000,v[0],(v[1]-v[0])/1000,(v[2]-v[0])/1000]),open(OUT+'flughafen.json','w'))
pickle.dump(meta,open('meta.pkl','wb'))
near=[q for q in D if np.hypot(q['c'][0]-666,q['c'][1]-468)<60];print('tower?',[(round(q['c'][0]),round(q['c'][1]),round(q['z'][1]-q['z'][0]),q['attr']) for q in near])
