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
from shapely.geometry import Polygon,Point
from shapely.ops import unary_union
from PIL import ImageDraw
RT=dict(p=[],k=[],a=[],c=[]);EQ=[];PH=np.load('m2022.npy',mmap_mode='r');PH5=np.load('m2025.npy',mmap_mode='r');rq=np.random.default_rng(12)
EN=['dach_klima','dach_licht','dach_rohr','dach_kanal'];MEAN=np.array([[168,163,154],[118,112,72],[212,213,210],[90,91,91],[186,190,192],[120,68,50],[70,74,82]],float)
def photo(r):
    c=((r[:,0]-2681000)/.8).astype(int);w=((1261000-r[:,1])/.8).astype(int);x0,x1,y0,y1=c.min(),c.max()+1,w.min(),w.max()+1
    im=Image.new('L',(x1-x0+1,y1-y0+1));ImageDraw.Draw(im).polygon(list(zip((c-x0).tolist(),(w-y0).tolist())),fill=1);m=np.asarray(im)>0
    if m.sum()>60:
        from scipy.ndimage import binary_erosion
        e=binary_erosion(m,iterations=2);m=e if e.sum()>20 else m
    x0=np.clip(x0,0,7400);y0=np.clip(y0,0,8600);A=np.asarray(PH[y0:y0+m.shape[0],x0:x0+m.shape[1]]).astype(float);m=m[:A.shape[0],:A.shape[1]]
    return A[m] if m.any() else np.array([[150,150,145.]])
def roofkind(r,n,area,u):
    A=photo(r);md=np.median(A,0);l=A.mean(1);R,G,B=md;slope=np.degrees(np.arccos(min(1,abs(n[2]))));blue=((A[:,2]>A[:,0]+6)&(l<130)).mean();gr=((A[:,1]>A[:,2]+14)&(A[:,1]>A[:,0]-14)).mean();lum=md.mean()
    if blue>.30 and area>60 and slope<40:k=6
    elif slope>12:k=5 if (u==8 or R>B+16) else 4
    elif slope>2.5 and area>150 and lum>110:k=4
    elif gr>.42:k=1
    elif lum>172:k=2
    elif lum<88:k=3
    elif R>B+18 and lum<150:k=1 if rq.random()<.5 else 0
    else:k=0
    return k,md
def yaw(r):
    e=np.roll(r,-1,0)-r;L=np.hypot(e[:,0],e[:,1]);i=int(np.argmax(L));return np.arctan2(e[i,1],e[i,0])%(np.pi/2)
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
    rr=[]
    for r in q['roof']:
        t,n=tri(r)
        if len(t):rt.append(t);rr.append((r,t,n));area+=abs((t[:,1,0]-t[:,0,0])*(t[:,2,1]-t[:,0,1])-(t[:,1,1]-t[:,0,1])*(t[:,2,0]-t[:,0,0])).sum()/2
    for r in q['wall']:
        t,n=tri(r)
        if len(t):wt.append(t)
    if area<12 or not rt:continue
    if area<45 and np.hypot(x-500,y-300)>2300:continue
    ga,gb=inv(rp[:,0],rp[:,1]);g0=np.median(hs(DT,ga,gb));base=min(g0,hs(DT,np.array([x]),np.array([y]))[0]);h=q['z'][1]-base
    if h<2:continue
    u=usage(q,x,y,h,area);dz=H(np.array([x]),np.array([y]))[0]
    loc=lambda v:np.stack([(ab:=inv(v[:,0],v[:,1]))[0],v[:,2]-base+dz,ab[1]],1)
    tower=np.hypot(x-792,y-477)<3
    def cut(t):  # the control tower is a model of its own
        c=t.mean(1);return t[~((np.hypot(c[:,0]-739.8,c[:,2]-473.5)<10.8)&(t[...,1].max(1)>dz+25.5))] if tower else t
    for t in wt:
        w=loc(t.reshape(-1,3)).reshape(-1,3,3)
        if w[...,1].max()<dz-.5:continue
        w[...,1]=np.maximum(w[...,1],dz-3);w=cut(w)
        if len(w):pos.append(w);cls.append(np.full(len(w),u*2+1,np.uint8));tin.append(np.full(len(w),nr*37%251,np.uint8))
    key=lambda p,q_:tuple(np.round(p[:2],1))+tuple(np.round(q_[:2],1));E={}
    for r,t,n in rr:
        for g_ in r:
            for p0,p1 in zip(g_,np.roll(g_,-1,0)):E.setdefault(key(p0,p1),[]).append(min(p0[2],p1[2]))
    big=u!=8 and np.hypot(x-500,y-300)<3200;UC={};FL={}
    for r,t,n in rr:
        w=cut(loc(t.reshape(-1,3)).reshape(-1,3,3))
        if not len(w):continue
        ar=abs((t[:,1,0]-t[:,0,0])*(t[:,2,1]-t[:,0,1])-(t[:,1,1]-t[:,0,1])*(t[:,2,0]-t[:,0,0])).sum()/2;zk=round(r[0][:,2].mean()/.6)
        if (zk,) not in UC or ar>200:UC[(zk,)]=(roofkind(r[0],n,ar,u),yaw(r[0]))
        (k,md),an=UC[(zk,)];sl=np.degrees(np.arccos(min(1,abs(n[2]))));tn=np.clip(md/MEAN[k],.55,1.45);tn=tn*.55+tn.mean()*.45 if k not in(5,) else np.clip(tn,.6,1.25)
        if k==6:tn=np.ones(3)
        RT['p'].append(w);RT['k'].append(np.full(len(w),k));RT['a'].append(np.full(len(w),round(an/(np.pi/2)*250)));RT['c'].append(np.tile((tn*150).clip(0,255).round(),(len(w),1)))
        if not big or sl>4 or ar<8:continue
        # parapet along free edges
        g_=r[0];pp=[]
        for p0,p1 in zip(g_,np.roll(g_,-1,0)):
            L=np.hypot(*(p1-p0)[:2])
            if L<1.2 or key(p1,p0) in E and max(E[key(p1,p0)])>=min(p0[2],p1[2])-.4:continue
            dv=(p1-p0)/L;i_=np.array([-dv[1],dv[0],0]);hh=.75;A,B_=p0+[0,0,-.05],p1+[0,0,-.05];Ai,Bi=A+i_*.35,B_+i_*.35;up=np.array([0,0,hh])
            for a_,b_,c_,d_ in((A,B_,B_+up,A+up),(Bi,Ai,Ai+up,Bi+up),(A+up,B_+up,Bi+up,Ai+up)):pp+=[np.array([a_,b_,c_]),np.array([a_,c_,d_])]
        if pp:
            w=cut(loc(np.array(pp).reshape(-1,3)).reshape(-1,3,3))
            if len(w):pos.append(w);cls.append(np.full(len(w),19,np.uint8));tin.append(np.full(len(w),nr*37%251,np.uint8))
        FL.setdefault(zk,[an,k,r[0][:,2].max(),[]])[3].append(Polygon(g_[:,:2],[h_[:,:2] for h_ in r[1:]]).buffer(.05))
    for an,k,zt,PL in FL.values():
        if k!=6 and np.hypot(x-700,y-500)<2600:
            G_=unary_union([p_ if p_.is_valid else p_.buffer(0) for p_ in PL]);ar=G_.area
            if ar<320:continue
            G_=G_.buffer(-4.2)
            if G_.is_empty:continue
            c_,s_=np.cos(an),np.sin(an);b0=G_.bounds;m=np.array([(b0[0]+b0[2])/2,(b0[1]+b0[3])/2]);Rr=np.hypot(b0[2]-b0[0],b0[3]-b0[1])/2;st=16 if ar<4000 else 21
            for i_ in np.arange(-Rr,Rr,st):
                for j_ in np.arange(-Rr,Rr,st):
                    if rq.random()>.42:continue
                    e_,n_=m+[c_*i_-s_*j_,s_*i_+c_*j_]+rq.uniform(-1.5,1.5,2)
                    if G_.contains(Point(e_,n_)):
                        l_=loc(np.array([[e_,n_,zt]]))[0]
                        if tower and np.hypot(l_[0]-739.8,l_[2]-473.5)<13:continue
                        EQ.append((int(rq.choice(4,p=[.22,.38,.28,.12])),l_[0],l_[1],l_[2],an+rq.integers(0,2)*np.pi/2))
    meta.append((x,y,h,area,u));nr+=1
V=np.concatenate(pos);C=np.concatenate(cls);TI=np.concatenate(tin);print('buildings',nr,'wall triangles',len(V),np.bincount(C//2))
o=np.argsort(C,kind='stable');V=V[o];C=C[o];TI=TI[o]
a=V[:,1]-V[:,0];b=V[:,2]-V[:,0];ok=np.linalg.norm(np.cross(a,b),axis=1)>.02;V=V[ok];C=C[ok];TI=TI[ok]
q=np.round(V.reshape(-1,3)*np.array([8,16,8])).astype(np.int16);gz('gebaeude.gz',q.T.copy().tobytes()+TI.tobytes());cnt=np.bincount(C,minlength=20).tolist()
rp=np.concatenate(RT['p']);rk=np.concatenate(RT['k']);ra=np.concatenate(RT['a']);rc=np.concatenate(RT['c']);a=rp[:,1]-rp[:,0];b=rp[:,2]-rp[:,0];ok=np.linalg.norm(np.cross(a,b),axis=1)>.02;rp,rk,ra,rc=rp[ok],rk[ok],ra[ok],rc[ok];o=np.argsort(rk,kind='stable');rp,rk,ra,rc=rp[o],rk[o],ra[o],rc[o]
gz('daecher.gz',np.round(rp.reshape(-1,3)*np.array([8,16,8])).astype(np.int16).T.copy().tobytes()+ra.astype(np.uint8).tobytes()+rc.astype(np.uint8).tobytes());rcnt=np.bincount(rk,minlength=7).tolist()
eq=np.array(sorted(EQ));gz('dachaufbauten.gz',np.stack([eq[:,1]*8,eq[:,2]*16,eq[:,3]*8,eq[:,4]*1000],0).round().astype(np.int16).tobytes());ecnt=np.bincount(eq[:,0].astype(int),minlength=4).tolist();print('roofs',rcnt,'equipment',ecnt)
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
json.dump(dict(cls=cnt,roof=rcnt,equip=ecnt,trees=len(t),grid=[nx,ny,20,-2600,-4000],region=[fn,120,-15300,-16000],ruv=[u[0],(u[1]-u[0])/1000,(u[2]-u[0])/1000,v[0],(v[1]-v[0])/1000,(v[2]-v[0])/1000]),open(OUT+'flughafen.json','w'))
pickle.dump(meta,open('meta.pkl','wb'))
near=[q for q in D if np.hypot(q['c'][0]-666,q['c'][1]-468)<60];print('tower?',[(round(q['c'][0]),round(q['c'][1]),round(q['z'][1]-q['z'][0]),q['attr']) for q in near])
