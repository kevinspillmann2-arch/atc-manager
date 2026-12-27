import dl,re
from concurrent.futures import ThreadPoolExecutor as P
I=[i for i in dl.A['ch.swisstopo.swissimage-dop10'] if 2682<=int(re.search(r'_(\d{4})-',i[0])[1])<=2685 and 1255<=int(i[0][-4:])<=1258]
with P(8) as p:list(p.map(lambda i:dl.img(i,3000),I))
print(len(I))
