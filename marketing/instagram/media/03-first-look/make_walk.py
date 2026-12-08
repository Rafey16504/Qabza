"""Synthetic wobbly walk loop for the post 3 screenshots (1 fix/s at 1.8 m/s, 40 s still at the start, 300 s at
the end). No real trail.

Usage: python marketing/instagram/media/03-first-look/make_walk.py OUT.gpx
"""
import math, sys
from datetime import datetime, timedelta, timezone
LAT, LNG, R = 31.5204, 74.3587, 6371008.8
def ll(n, e): return LAT + math.degrees(n/R), LNG + math.degrees(e/(R*math.cos(math.radians(LAT))))
way = [(-150,-190),(-120,-120),(-105,-20),(-20,15),(75,-5),(125,60),(100,150),(15,170),(-75,135),(-105,60),(-105,-20)]
pts=[]
for a,b in zip(way,way[1:]):
    d=math.dist(a,b); k=int(d/1.8)
    pts += [(a[0]+(b[0]-a[0])*i/k, a[1]+(b[1]-a[1])*i/k) for i in range(k)]
pts.append(way[-1]); pts = [way[0]]*40 + pts + [way[-1]]*300
t0=datetime(2026,12,1,6,tzinfo=timezone.utc)
out=['<?xml version="1.0" encoding="UTF-8"?>','<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>']
for i,p in enumerate(pts):
    la,lo=ll(*p); out.append(f'<trkpt lat="{la:.7f}" lon="{lo:.7f}"><time>{(t0+timedelta(seconds=i)).strftime("%Y-%m-%dT%H:%M:%SZ")}</time></trkpt>')
out.append('</trkseg></trk></gpx>')
open(sys.argv[1],'w').write('\n'.join(out))
print(len(pts),'fixes')
