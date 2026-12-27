import sys,numpy as np,pickle,glob
from lxml import etree
from reg_t import inv
B='{http://www.opengis.net/citygml/building/2.0}';G='{http://www.opengis.net/gml}';N='{http://www.opengis.net/citygml/generics/2.0}'
def run(t):
    f=glob.glob(f'b{t}/*.gml')[0];out=[]
    for _,e in etree.iterparse(f,tag=B+'Building',huge_tree=True):
        d=dict(id=e.get(G+'id'),roof=[],wall=[],attr={})
        for k,s in (('roof','RoofSurface'),('wall','WallSurface')):
            for q in e.iter(B+s):
                for a in q.iter(N+'stringAttribute'):
                    if a.get('name') in('OBJEKTART','GEBAEUDE_NUTZUNG','NAME_KOMPLETT'):d['attr'][a.get('name')]=a[0].text
                for p in q.iter(G+'Polygon'):
                    R=[np.array(r.text.split(),float).reshape(-1,3)[:-1] for r in p.iter(G+'posList')]
                    if R and len(R[0])>2:d[k].append(R)
        for a in e.iter(N+'stringAttribute'):
            if a.get('name') in('OBJEKTART','GEBAEUDE_NUTZUNG','NAME_KOMPLETT'):d['attr'][a.get('name')]=a[0].text
        if d['roof']:
            P=np.vstack([r[0] for r in d['roof']]);x,y=inv(P[:,0].mean(),P[:,1].mean())
            if -2600<x<3300 and -4000<y<3000:d['c']=(x,y);d['z']=(min(r[0][:,2].min() for r in d['roof']+d['wall']),P[:,2].max());out.append(d)
        e.clear()
        while e.getprevious() is not None:del e.getparent()[0]
    pickle.dump(out,open(f'g{t}.pkl','wb'));tri=sum(sum(len(r)-2 for r in p)+0 for d in out for k in('roof','wall') for p in d[k]);from collections import Counter
    print(t,len(out),'tris',tri,Counter(d['attr'].get('OBJEKTART') for d in out).most_common(12))
run(sys.argv[1])
