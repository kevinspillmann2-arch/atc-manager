import urllib.request,io,numpy as np,time
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as P
C=(2684000,1257400);R=16000;n=4;px=1200
def one(k):
    i,j=k;s=2*R/n;x0=C[0]-R+i*s;y1=C[1]+R-j*s
    u=f"https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ch.swisstopo.swissimage-product&STYLES=&CRS=EPSG:2056&BBOX={x0},{y1-s},{x0+s},{y1}&WIDTH={px}&HEIGHT={px}&TIME=2022&FORMAT=image/jpeg"
    for a in range(3):
        try:return k,Image.open(io.BytesIO(urllib.request.urlopen(u,timeout=50).read())).convert('RGB')
        except Exception as e:err=e;time.sleep(2)
    print(k,err);return k,None
W=Image.new('RGB',(n*px,n*px))
with P(4) as p:
    for (i,j),m in p.map(one,[(i,j) for i in range(n) for j in range(n)]):
        if m:W.paste(m,(i*px,j*px))
W.save('far22.png');W.resize((900,900)).save('chk22.png')
