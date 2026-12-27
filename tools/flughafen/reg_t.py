import numpy as np
Q=np.load('aff.npy');A=np.array([[Q[2],Q[3]],[Q[4],Q[5]]]);I=np.linalg.inv(A)
def fwd(x,y):return Q[0]+A[0,0]*x+A[0,1]*y,Q[1]+A[1,0]*x+A[1,1]*y
def inv(E,N):u,v=E-Q[0],N-Q[1];return I[0,0]*u+I[0,1]*v,I[1,0]*u+I[1,1]*v
