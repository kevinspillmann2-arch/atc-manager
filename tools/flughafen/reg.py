import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter,zoom
from scipy.optimize import minimize
Image.MAX_IMAGE_PIXELS=None
m=np.asarray(Image.open('mask.png'))[...,3].astype(np.float32)/255
M=np.load('m2025.npy').astype(np.float32);sat=M.max(2)-M.min(2);lum=M.mean(2);g=np.clip((lum-115)/40,0,1)*np.clip((34-sat)/14,0,1);g=gaussian_filter(g,1)
x0,y0,r=2681000,1261000,.8
def T(p,x,y): # game -> lv95
    e,n,a,s=p;c,sn=np.cos(a),np.sin(a);return e+s*(c*x+sn*y),n+s*(sn*x-c*y)
def score(p,step,sg):
    ys,xs=np.mgrid[0:5000:step,0:3500:step];mm=mf[::step,::step];E,N=T(p,xs-1400,ys-3000);v=map_coordinates(gg,[(y0-N)/r,(E-x0)/r],order=1,mode='nearest');a=mm-mm.mean();b=v-v.mean();return -(a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum())
p=np.load('reg.npy')
for sg,step,d in ((2,5,(1.5,1.5,.0008,.0003)),):
    gg=gaussian_filter(g,sg/r);mf=gaussian_filter(m,sg)
    S=np.vstack([p]+[p+np.eye(4)[i]*d[i] for i in range(4)]);q=minimize(score,p,args=(step,sg),method='Nelder-Mead',options=dict(initial_simplex=S,maxiter=160,xatol=1e-5,fatol=1e-6));p=q.x;print(sg,p,q.fun)
np.save('reg.npy',p)
# refine as a general affine map
def TA(q,x,y):return q[0]+q[2]*x+q[3]*y,q[1]+q[4]*x+q[5]*y
e,n,a,s=p;c,k=np.cos(a),np.sin(a);T=TA;q=np.array([e,n,s*c,s*k,s*k,-s*c]);S=np.vstack([q]+[q+np.eye(6)[i]*[1.5,1.5,6e-4,6e-4,6e-4,6e-4][i] for i in range(6)])
z=minimize(score,q,args=(5,2),method='Nelder-Mead',options=dict(initial_simplex=S,maxiter=220,xatol=1e-6,fatol=1e-6));print(z.x,z.fun);np.save('aff.npy',z.x)
