import pickle,numpy as np
from PIL import Image,ImageDraw
from reg_t import inv
D=[d for t in(41,42,43,44) for d in pickle.load(open(f'g{t}.pkl','rb'))]
def draw(x0,y0,w,h,n,out):
    im=Image.new('L',(n,round(n*h/w)));g=ImageDraw.Draw(im);k=n/w
    for d in D:
        if d['attr'].get('OBJEKTART') in('Unterirdisches Gebaeude','Gebaeude unsichtbar'):continue
        x,y=d['c']
        if not(x0-300<x<x0+w+300 and y0-300<y<y0+h+300):continue
        for r in d['roof']:
            a,b=inv(r[0][:,0],r[0][:,1]);g.polygon(list(zip((a-x0)*k,(b-y0)*k)),fill=255,outline=255)
    im.save(out)
for q in range(4):draw(-700+(q%2)*1350,-1150+(q//2)*1350,1350,1350,4096,f'k_b{q}.png')
draw(-2600,-4000,5900,7000,7375,'k_b8.png');draw(-1150,-2900,1650,1750,2062,'k_b9.png')
