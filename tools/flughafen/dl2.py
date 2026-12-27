import dl,re,json,numpy as np,rasterio,os,sys
from concurrent.futures import ThreadPoolExecutor as P
from rasterio.enums import Resampling
def best(c):
    T={}
    for i in dl.A[c]:
        m=re.search(r'_(\d{4})_(\d{4})-(\d{4})',i[0])
        if m:T.setdefault((int(m[2]),int(m[3])),[]).append((int(m[1]),i[2]))
    return {k:max(v,key=lambda q:q[0]) for k,v in T.items()}
def dem(c,px,pat,out):
    T=best(c);X=sorted({k[0] for k in T});N=sorted({k[1] for k in T});M=np.zeros((len(N)*px,len(X)*px),np.float32)
    def one(k):
        u=next(v for q,v in T[k][1].items() if q.endswith('.tif') and pat in q)
        with rasterio.open('/vsicurl/'+u) as d:M[(N[-1]-k[1])*px:(N[-1]-k[1]+1)*px,(k[0]-X[0])*px:(k[0]-X[0]+1)*px]=d.read(1,out_shape=(px,px),resampling=Resampling.average)
    with P(10) as p:list(p.map(one,T))
    np.save(out,M);print(out,M.shape,X[0],N[-1]+1,sorted({v[0] for v in T.values()}),M.min(),M.max())
dem('ch.swisstopo.swissalti3d',500,'_2_','dtm.npy');dem('ch.swisstopo.swisssurface3d-raster',500,'_0.5_','dsm.npy')
