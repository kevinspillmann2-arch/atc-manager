import json,urllib.request,zipfile,io,os,re,sys
from concurrent.futures import ThreadPoolExecutor as P
import numpy as np,rasterio
from rasterio.enums import Resampling
A=json.load(open('assets.json'))
def bld(t):
    i=next(i for i in A['ch.swisstopo.swissbuildings3d_3_0'] if i[0]=='swissbuildings3d_3_0_2025_1071-'+t);h=next(v for k,v in i[2].items() if 'citygml' in k);z=zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(h,timeout=60).read()));z.extractall('b'+t);return t,[(n.filename,n.file_size//1000000) for n in z.infolist()]
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MAX_RETRY='3',GDAL_CACERT=os.environ.get('SSL_CERT_FILE','/root/.ccr/ca-bundle.crt'),CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt')
def img(i,px):
    y,x,n=re.search(r'_(\d{4})_(\d{4})-(\d{4})',i[0]).groups();f=f'i/{y}_{x}_{n}_{px}.npy'
    if os.path.exists(f):return
    h=next(v for k,v in i[2].items() if '_0.1_' in k)
    with rasterio.open('/vsicurl/'+h) as d:a=d.read([1,2,3],out_shape=(3,px,px),resampling=Resampling.average)
    np.save(f,a.transpose(1,2,0))
if __name__=='__main__':
    os.makedirs('i',exist_ok=True)
    if sys.argv[1]=='b':
        with P(4) as p:
            for r in p.map(bld,('41','42','43','44')):print(r)
    else:
        px=int(sys.argv[2])
        with P(12) as p:list(p.map(lambda i:img(i,px),A['ch.swisstopo.swissimage-dop10']))
        print(len(os.listdir('i')))
