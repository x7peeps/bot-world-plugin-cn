#!/usr/bin/env python3
"""Offline registered relight. The daylight source is never written or resampled."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import argparse,json,random

ROOT=Path(__file__).resolve().parent.parent
ASSET=ROOT/'assets/themes/startup_office'
# Design-space glass outlines from bg.jpg, measured from the inner edge of every arch.
WINDOWS=[
 [(104,87),(104,51),(110,36),(123,25),(143,18),(159,15),(178,16),(198,20),(214,31),(224,44),(225,86)],
 [(267,83),(267,45),(275,26),(294,17),(321,12),(347,11),(371,13),(394,20),(412,30),(422,43),(422,83)],
 [(460,85),(460,47),(465,37),(476,23),(495,16),(512,15),(532,21),(545,29),(553,44),(555,84)],
 [(602,85),(602,48),(610,35),(632,23),(665,16),(708,11),(751,12),(789,19),(811,29),(829,44),(833,85)],
 [(929,100),(929,51),(936,37),(951,24),(975,15),(1000,11),(1022,17),(1037,27),(1046,40),(1050,100)],
 [(1052,100),(1053,43),(1060,27),(1075,17),(1100,13),(1123,13),(1142,19),(1159,31),(1168,45),(1170,100)],
 [(1254,98),(1254,52),(1260,44),(1265,51),(1271,65),(1276,88),(1279,148),(1278,171),(1268,155),(1260,129)],
 [(1293,172),(1293,125),(1299,112),(1306,119),(1312,135),(1317,163),(1318,224),(1316,249),(1305,230),(1297,205)],
 [(1324,254),(1323,202),(1326,182),(1331,173),(1343,181),(1351,203),(1358,233),(1364,280),(1365,338),(1355,327),(1341,297),(1331,276)],
 [(1321,478),(1322,430),(1329,408),(1336,402),(1347,416),(1356,439),(1361,467),(1366,513),(1366,573),(1352,554),(1338,521),(1328,494)],
]
OCCLUDERS=[
 [(699,0),(724,0),(726,23),(719,28),(708,29),(699,25)], # glass behind the main pendant
 [(236,100),(239,79),(248,64),(258,56),(284,46),(294,44),(302,53),(305,63),(319,62),(325,70),(340,75),(352,88),(340,102)], # pot plant in front of arch 2
 [(500,104),(503,80),(513,59),(534,50),(550,58),(561,72),(567,93),(552,103)], # leafy accent by arch 3
 [(738,106),(738,80),(764,63),(777,59),(778,39),(784,43),(795,59),(814,50),(831,49),(823,65),(826,83),(846,100)], # tree at boss area
 [(1235,264),(1250,248),(1274,250),(1292,263),(1303,278),(1268,303),(1240,311)],
]
SOURCES=[
 (77,23,26,32,1.1),(438,21,30,29,.83),(713,22,39,34,.98),(1053,22,33,29,.88),
 (116,226,22,18,1.1),(583,305,21,15,1.05),(114,477,22,18,1),(581,572,22,17,1.1),
 (746,232,31,27,1.05),(1317,378,29,25,1.05),
 (972,374,14,12,.62),(1024,370,16,12,.66),(1076,371,13,11,.7),(1124,370,14,12,.68),
 (1174,372,13,11,.65),(1226,370,14,12,.58),(1287,87,15,18,.63),
]
POOLS=[
 (177,131,121,89,.40),(398,122,114,88,.26),(708,153,141,84,.6),
 (186,258,147,67,.86),(497,272,165,66,.54),(243,353,155,60,.54),(506,351,142,65,.73),
 (157,417,113,78,.36),(443,463,120,87,.47),(190,509,155,64,.76),(500,592,151,63,.77),
 (185,630,155,62,.43),(740,299,113,111,.58),(783,578,109,73,.31),
 (1161,436,271,83,.64),(1060,420,193,69,.32),(1113,563,183,70,.33),
 (1287,399,77,106,.39),(1121,690,134,63,.57),(1065,610,154,56,.22),
 (938,173,160,107,.27),(1011,246,127,96,.16),(1240,268,98,111,.28),(842,627,169,90,.19),
]
SIZE=(1376,768)
def smoothstep(x):
 x=np.clip(x,0,1);return x*x*(3-2*x)
def masks(src,lum):
 g=Image.new('L',SIZE);d=ImageDraw.Draw(g)
 for p in WINDOWS:d.polygon(p,fill=255)
 for p in OCCLUDERS:d.polygon(p,fill=0)
 geometry=np.asarray(g.filter(ImageFilter.GaussianBlur(.74))).astype('float32')/255.
 r,gg,b=src.transpose(2,0,1)
 # Separate genuine glass from dark wooden mullions in the registered paint; keep curved frame geometry.
 luma=smoothstep((lum-67)/73)
 green=np.clip(.7+(r-gg)/39,.12,1.)
 return geometry*luma*green
def draw_exterior(mask,night):
 im=Image.new('RGB',SIZE)
 rng=random.Random(74)
 dr=ImageDraw.Draw(im)
 for i,p in enumerate(WINDOWS):
  x=min(v[0] for v in p);xa=max(v[0] for v in p)
  y=min(v[1] for v in p);ya=max(v[1] for v in p)
  w,h=xa-x,ya-y
  colors=([(19,29,65),(30,59,103),(49,90,132)] if night else [(93,70,123),(163,100,136),(249,163,127)])
  for j in range(h+1):
   z=(2*j/max(h,1)); k=min(int(z),1); mix=z-k
   col=tuple(round(float(a)*(1-mix)+float(b)*mix) for a,b in zip(colors[k],colors[k+1]))
   dr.line((x,y+j,xa,y+j),fill=col)
  if night:
   for q in range(max(5,w//10)):
    sx=rng.randrange(x+1,xa); sy=rng.randrange(y+8,max(y+9,ya-19))
    dr.point((sx,sy),fill=rng.choice([(158,190,220),(103,154,194),(208,215,225)]))
    if q%12==5 and i<6:dr.point((sx+1,sy),fill=(188,208,226))
  for j in range(2):
   cx=x-2; floor=ya-2+j
   while cx<=xa:
    width=rng.randrange(4,13); height=rng.randrange(6,19)+(4 if j==0 else 0)
    col=((29,48,75) if j else (45,70,104)) if night else ((237,159,115) if j==0 else (130,84,107))
    dr.rectangle((cx,floor-height,cx+width,floor),fill=col)
    if night and j:
     for sy in range(floor-height+3,floor-1,4):
      for sx in range(cx+2,cx+width,4):
       if rng.random()>.40:dr.rectangle((sx,sy,sx+1,sy),fill=rng.choice([(228,181,116),(155,183,197),(192,158,124)]))
    cx+=width+rng.randrange(1,3)
 if night:
  # One moon silhouette, aligned behind the opening and its painted mullions.
  dr.ellipse((630,35,650,55),fill=(224,232,228))
  dr.ellipse((638,31,656,49),fill=(41,69,111))
 return np.asarray(im.filter(ImageFilter.GaussianBlur(.38))).astype('float32')
def build(args):
 orig=Image.open(ASSET/'bg.jpg').convert('RGB')
 src=np.asarray(orig).astype('float32')
 y,x=np.mgrid[0:768,0:1376]
 lum=src[:,:,0]*.30+src[:,:,1]*.58+src[:,:,2]*.12
 soft=np.asarray(Image.fromarray(np.uint8(lum)).filter(ImageFilter.GaussianBlur(29))).astype('float32')
 mask=masks(src,lum)
 glow=np.zeros_like(lum); core=glow.copy()
 for px,py,sx,sy,a in POOLS:
  glow+=a*np.exp(-.5*(((x-px)/sx)**2+((y-py)/sy)**2)*2.9)
 for px,py,sx,sy,a in SOURCES:
  core+=a*np.exp(-.5*(((x-px)/sx)**2+((y-py)/sy)**2)*2.1)
 warm=np.clip(glow,0,1.)
 core=np.clip(core,0,1.)
 cap=np.clip((soft-101)/80,0,1)
 night_base=src*np.array([.405,.443,.575]) + np.array([3,9,19])
 # Compress bright daylight shafts locally without losing the original furniture/lining.
 night_base-= (cap*np.maximum(0,lum-soft+2)*.24)[:,:,None]
 night_base+= (warm[:,:,None]*(src*np.array([.57,.45,.25])+np.array([27,15,3])))
 night_base+=core[:,:,None]*(src*np.array([.37,.29,.13])+np.array([49,28,9]))
 blue=np.exp(-(((x-922)/98)**2+((y-300)/141)**2)*.7)+.4*np.exp(-(((x-393)/290)**2+((y-694)/68)**2))
 night_base+=blue[:,:,None]*np.array([4,14,30])
 # Remove sun shafts specifically from unobstructed walks and mat borders, not from furniture or details.
 floor=Image.new('L',SIZE); fd=ImageDraw.Draw(floor)
 for poly in [
   [(838,194),(924,126),(924,348),(916,500),(923,672),(851,672)],
   [(944,475),(1284,475),(1283,563),(1245,611),(932,611)],
   [(920,610),(1234,610),(1215,653),(973,657),(929,646)],
   [(76,653),(614,653),(634,690),(553,715),(72,713)],
   [(943,184),(1272,181),(1278,204),(944,206)],
   [(944,273),(1292,273),(1282,336),(945,338)],
 ]: fd.polygon(poly, fill=255)
 for box in [(937,474,1011,551),(1214,474,1289,551),(1234,260,1300,338),(955,204,1042,310),(1051,205,1145,310),(1150,204,1242,310)]:
  fd.rectangle(box,fill=0)
 floor=np.asarray(floor.filter(ImageFilter.GaussianBlur(10))).astype('float32')/255.
 smooth_lum=Image.fromarray(np.uint8(lum)).filter(ImageFilter.BoxBlur(4))
 lower=np.asarray(smooth_lum.filter(ImageFilter.MinFilter(31)).filter(ImageFilter.GaussianBlur(8))).astype('float32')
 shaft=np.maximum(0,np.asarray(smooth_lum,dtype='float32')-lower-5.0)*floor
 night_base/=1+shaft[:,:,None]/.95/125
 # Repaint the lit glass in the entrance door without affecting the frame or walk area.
 for left,right in [(1260,1284),(1293,1319)]:
  strip=night_base[574:646,left:right]
  night_base[574:646,left:right]=strip*.57+np.array([6,12,23])

 data=json.loads((ASSET/'theme.json').read_text())
 for x0,y0,w,h in [*data['office_interactions']['screens'],data['office_interactions']['boss_screen']]:
  night_base[y0:y0+h,x0:x0+w,:]*=.68
 a=mask[:,:,None]*.96
 night=np.clip(night_base*(1-a)+draw_exterior(mask,True)*a,0,255)
 dusk=src*np.array([.865,.795,.827])+np.array([1,1,8])
 dusk+=(warm[:,:,None]*(np.array([25,13,2])))+(core[:,:,None]*np.array([18,10,4]))
 a=mask[:,:,None]*.81
 sunset=np.clip(dusk*(1-a)+draw_exterior(mask,False)*a,0,255)
 out=args.directory;out.mkdir(parents=True,exist_ok=True)
 Image.fromarray(np.uint8(night)).save(out/'bg-night.jpg',quality=91,subsampling=0,optimize=True)
 Image.fromarray(np.uint8(sunset)).save(out/'bg-sunset.jpg',quality=90,subsampling=0,optimize=True)
 # Keep the upper strip + side windows only; no floor pixels can accept weather.
 alpha=Image.fromarray(np.uint8(np.clip(mask*1.25,0,1)*255)).crop((0,0,1376,588))
 rgba=Image.new('RGBA',alpha.size,(255,255,255,255));rgba.putalpha(alpha)
 rgba.save(out/'weather-glass.png',optimize=True)

if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--directory',type=Path,default=ASSET)
 build(ap.parse_args())
