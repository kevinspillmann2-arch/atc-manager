import numpy as np,json,sys,glob,re
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter,median_filter,binary_opening,binary_dilation,uniform_filter,zoom
from concurrent.futures import ProcessPoolExecutor as PE
from reg_t import fwd
Image.MAX_IMAGE_PIXELS=None
X0,Y0,S=-700,-1150,2700;YR=(2019,2022,2025);R3=1/3.
st=np.array([s['p'] for s in json.load(open('../../data.json'))['S']])
def mask(k,q):return np.asarray(Image.open(f'k_{k}{q}.png'))
PATCH=[(1598,150,34)]  # aircraft on the runway in the 2025 image: use 2022 there
def patch(gx,gy,rw,w):
    for x,y,r in PATCH:
        k=np.clip((r-np.hypot(gx-x,gy-y))/5,0,1)[...,None]
        if k.max()>0:rw=rw*(1-k)+w[1]*k
    return rw
def low():
    n=675;ys,xs=np.mgrid[0:n,0:n]*4.+2;E,N=fwd(xs+X0,ys+Y0);P=np.zeros((n,n))
    for q in range(4):
        a=mask('p',q)[...,3]/255.;P[(q//2)*337:(q//2)*337+338,(q%2)*337:(q%2)*337+338]=zoom(a[::4,::4],338/1024,order=1)
    ok=P>.9;B={}
    for y in YR:
        M=np.load(f'm{y}.npy',mmap_mode='r');v=np.zeros((n,n,3))
        for i in range(3):v[...,i]=map_coordinates(uniform_filter(np.asarray(M[2200:7300,2200:6200,i]).astype(np.float32),5),[(1261000-N)/.8-2200,(E-2681000)/.8-2200],order=1,mode='nearest')
        l=v.mean(2);o=ok&(l>95)&(l<235)&((v.max(2)-v.min(2))<34);g=lambda a,w,s:gaussian_filter(np.where(w,a,0),s)/(gaussian_filter(w.astype(float),s)+1e-6)
        for s in (25,12,9):b=g(l,o,s);o=o&(abs(l-b)<(26 if s==25 else 15))
        B[y]=np.stack([g(v[...,i],o,7)+0*l for i in range(3)],-1);B[y][gaussian_filter(o.astype(float),7)<.002]=np.nan
        f=np.nanmedian(B[y].reshape(-1,3),0);B[y]=np.where(np.isnan(B[y]),f,B[y]);print(y,f)
    np.save('bg.npy',np.stack([B[y] for y in YR]))
REG={8:(-2600,-4000,7375,8750,.8),9:(-1150,-2900,2062,2187,.8)}
def quad(q):
    B=np.load('bg.npy');n=4096;nh=n;px=1350/n;x0=X0+(q%2)*1350;y0=Y0+(q//2)*1350;T={}
    if q in REG:x0,y0,n,nh,px=REG[q]
    out=np.zeros((nh,n,3),np.uint8);MM={y:np.load(f'm{y}.npy',mmap_mode='r') for y in YR}
    def tile(y,a,b):
        k=(y,a,b)
        if k not in T:T[k]=np.load(f'i/{y}_{a}_{b}_3000.npy',mmap_mode='r')
        return T[k]
    def samp(y,E,N):
        if q in REG:
            c0,r0=max(0,int((E.min()-2681000)/.8)-3),max(0,int((1261000-N.max())/.8)-3);A=np.asarray(MM[y][r0:int((1261000-N.min())/.8)+4,c0:int((E.max()-2681000)/.8)+4]);c=[(1261000-N)/.8-r0-.5,(E-2681000)/.8-c0-.5];return np.stack([map_coordinates(A[...,i],c,order=1,output=np.float32,mode='nearest') for i in range(3)],-1)
        e0,n1=E.min()-2,N.max()+2;w=int((E.max()+2-e0)*3)+2;h=int((n1-N.min()+2)*3)+2;A=np.zeros((h,w,3),np.uint8);c0,r0=int((e0-2682000)*3),int((1259000-n1)*3)
        for a in range(2682,2686):
            for b in range(1255,1259):
                X,Y=(a-2682)*3000,(1258-b)*3000;xa,xb,ya,yb=max(c0,X),min(c0+w,X+3000),max(r0,Y),min(r0+h,Y+3000)
                if xa<xb and ya<yb:A[ya-r0:yb-r0,xa-c0:xb-c0]=tile(y,a,b)[ya-Y:yb-Y,xa-X:xb-X]
        c=[(1259000-N)*3-r0-.5,(E-2682000)*3-c0-.5];return np.stack([map_coordinates(A[...,i],c,order=1,output=np.float32) for i in range(3)],-1)
    P=mask('p',q)[...,3].astype(np.float32)/255;Rw=mask('r',q)[...,3].astype(np.float32)/255;Mk=mask('m',q).astype(np.float32);Bm=mask('b',q);rng=np.random.default_rng(q);H=512
    for r in range(0,nh,H):
        a,b=max(0,r-24),min(nh,r+H+24);ys,xs=np.mgrid[a:b,0:n];gx,gy=x0+(xs+.5)*px,y0+(ys+.5)*px;E,N=fwd(gx,gy);v=[samp(y,E,N) for y in YR];cc=[(gy-Y0-2)/4,(gx-X0-2)/4];bg=[np.stack([map_coordinates(B[k][...,i],cc,order=1,mode='nearest').astype(np.float32) for i in range(3)],-1) for k in range(3)]
        ref=np.array([163,161,155],np.float32)*(.5+.5*bg[2].mean(2,keepdims=True)/np.nanmean(B[2]))
        w=[v[k]/bg[k]*ref for k in range(3)];med=np.median(np.stack(w),0)
        d=np.full(gx.shape,1e9,np.float32);near=st[(st[:,1]>gy.min()-80)&(st[:,1]<gy.max()+80)&(st[:,0]>gx.min()-80)&(st[:,0]<gx.max()+80)]
        for s in near:d=np.minimum(d,(gx-s[0])**2+(gy-s[1])**2)
        zone=np.clip((78-np.sqrt(d))/10,0,1);l=med.mean(2);o=(abs(gaussian_filter(l,1)-ref.mean(2))>13)|((med.max(2)-med.min(2))>24);o=binary_dilation(binary_opening(o,iterations=1),iterations=6 if px<.5 else 3);o=gaussian_filter((o&(zone>.3)).astype(np.float32),2)
        z=[rng.normal(size=(int((b-a)/s)+3,int(n/s)+3)).astype(np.float32) for s in (1.6,9,70)];gr=1+.022*map_coordinates(z[0],[(ys-a)/1.6,xs/1.6],order=1)+.02*map_coordinates(z[1],[(ys-a)/9,xs/9],order=1)+.028*map_coordinates(z[2],[(ys-a)/70,xs/70],order=1)
        ap=med*(1-o[...,None])+ref*gr[...,None]*o[...,None]
        rw=w[2]*1.;far=(abs(v[2].mean(2)-v[1].mean(2))>70)&(v[2].mean(2)>215)&(med.mean(2)<150);rw=np.where(gaussian_filter(far.astype(np.float32),2)[...,None]>.25,med,rw);rw=patch(gx,gy,rw,w);rm=gaussian_filter(Rw[a:b],1.5)[...,None];pav=ap*(1-rm)+rw*rm
        g=v[1]*np.array([.92,.95,.88],np.float32)+4;m=gaussian_filter(P[a:b],2.)[...,None];m=np.maximum(m,rm);e=.33/px;bb=gaussian_filter((gaussian_filter(Bm[a:b].astype(np.float32)/255,4*e)>.12).astype(np.float32),1.5)[...,None];m=m*(1-bb);pav=pav*np.array([.965,.995,.975],np.float32);f=g*(1-m)+pav*m
        k=Mk[a:b];al=k[...,3:]/255*.72*np.clip(m*1.3,0,1)*(1-rm);f=f*(1-al)+k[...,:3]*al;out[r:min(nh,r+H)]=np.clip(f,0,255).astype(np.uint8)[r-a:r-a+min(H,nh-r)]
    Image.fromarray(out).save(f'core{q}.png',compress_level=1);return q
if __name__=='__main__':
    if sys.argv[1]=='low':low()
    else:
        with PE(3) as p:print(list(p.map(quad,map(int,sys.argv[2:]))))
