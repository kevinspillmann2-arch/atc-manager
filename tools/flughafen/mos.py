import numpy as np,glob,re,os
def mosaic(y,px=1250):
    T={};
    for f in glob.glob(f'i/{y}_*_{px}.npy'):
        x,n=map(int,re.search(r'_(\d{4})_(\d{4})_',f).groups());T[x,n]=f
    X=sorted({k[0] for k in T});N=sorted({k[1] for k in T});M=np.zeros((len(N)*px,len(X)*px,3),np.uint8)
    for (x,n),f in T.items():M[(N[-1]-n)*px:(N[-1]-n+1)*px,(x-X[0])*px:(x-X[0]+1)*px]=np.load(f)
    return M,X[0]*1000,(N[-1]+1)*1000,1000/px
