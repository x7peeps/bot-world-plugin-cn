#!/usr/bin/env python3
"""Re-light/re-material the registered Petal room with no geometry, glass or furniture moves."""
from pathlib import Path
from io import BytesIO
import argparse
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets/themes/startup_office'
SIZE = (1376, 768)
Y, X = np.mgrid[0:SIZE[1], 0:SIZE[0]].astype('float32')
# Patches are tied to furniture, daylight paths and soft surfaces on the existing art.
FLOOR = [[(44,188),(906,188),(917,657),(904,733),(37,733)],
         [(913,106),(1231,116),(1334,334),(1356,732),(908,733)]]
WORK_CARPET = [[(34,184),(895,184),(898,693),(876,716),(49,716),(30,698)]]
LOUNGE_CARPET = [[(938,645),(1240,645),(1242,718),(1210,728),(945,724),(933,710)]]
LEFT_PILLOW = [[(1071,643),(1099,639),(1112,668),(1077,675)]]
RIGHT_PILLOW = [[(1157,640),(1186,651),(1171,679),(1147,670)]]
THROW = [[(1142,676),(1173,680),(1173,706),(1135,704),(1137,688)]]
MAT = [[(955,202),(1040,202),(1039,307),(952,307)],
       [(1053,204),(1145,204),(1144,308),(1050,307)],
       [(1151,200),(1240,200),(1243,305),(1152,306)]]
PRACTICALS = [(117,227,125,78,.96),(580,305,128,80,.91),(111,476,113,81,.9),
              (576,577,133,80,.92),(740,268,151,123,.93),
              (699,141,156,92,.62),(1099,435,202,108,.72),
              (1100,680,147,92,.94),(1018,297,142,108,.53)]
WINDOW_BOUNCE = [(138,119,143,119,.56),(321,118,176,137,.61),(551,164,164,136,.56),
                 (732,122,161,120,.61),(1058,136,194,118,.48)]
MOON_FILL = [(319,498,370,171,.28),(1008,571,259,150,.32),(899,224,226,176,.18)]

def smooth(v):
    t = np.clip(v,0,1)
    return t*t*(3-2*t)

def polygon(polys, blur):
    m=Image.new('L',SIZE,0)
    drawer=ImageDraw.Draw(m)
    for pts in polys: drawer.polygon(pts,fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(blur))).astype('float32')/255

def pools(spots):
    out=np.zeros_like(X)
    for x,y,w,h,energy in spots:
        out+=energy*np.exp(-1.68*((X-x)**2/w**2+(Y-y)**2/h**2))
    return smooth(out)

def array(image):
    return np.asarray(image.convert('RGB')).astype('float32')

def load(args,name):
    if args.source:
        return Image.open(args.source/name)
    rel='assets/themes/startup_office/'+name
    return Image.open(BytesIO(subprocess.check_output(['git','show',args.base+':'+rel],cwd=ROOT)))

def mix(a,b,k):
    return a*(1-k[:,:,None])+b*k[:,:,None]

def fabric(rgb,mask,add,night,stripe=0):
    lum=rgb@np.array([.25,.63,.12])
    # Lift canvas threads independently of tone and preserve the painted compression folds.
    strength=smooth((lum-27)/60)
    yarn=np.sin((X+Y*.15)*4.4)*np.sin(Y*3.55)
    if stripe:
        yarn+=stripe*(.55*np.sin((X+Y*.36)*.34)+.33*np.cos(Y*.61))
    tint=np.asarray(add)*(0.73 if night else 1.)
    return rgb + mask[:,:,None]*(tint[None,None,:]*strength[:,:,None]+yarn[:,:,None]*1.75)

def grade(src,glass,phase):
    night=phase=='night'
    dusk=phase=='sunset'
    lum=src@np.array([.25,.62,.13])
    r,g,b=src.transpose(2,0,1)
    floor=polygon(FLOOR,24)
    windows=pools(WINDOW_BOUNCE)
    practicals=pools(PRACTICALS)
    room=1-glass
    # Correct the amber/gold daytime cast using linen/wood-specific channels, not a yellow wash.
    amber=smooth((r-g-13)/69)*smooth((g-b-8)/59)
    fiery=smooth((r-166)/84)*amber
    canvas=lum[:,:,None]+(src-lum[:,:,None])*(.88 if night else .86)
    if night:
        base=mix(src,canvas,(.38+practicals*.13)*room)
        base+=room[:,:,None]*((1-smooth((lum-77)/141))[:,:,None]*np.array([5,6,9]))
        base+=pools(MOON_FILL)[:,:,None]*room[:,:,None]*np.array([5,7,10])
        base+=practicals[:,:,None]*room[:,:,None]*np.array([15,12,7])
        nook=pools([(1117,679,111,71,.97),(1083,459,160,72,.62),(1026,261,104,83,.42)])
        base+=nook[:,:,None]*room[:,:,None]*np.array([14,11,7])
        base+=floor[:,:,None]*amber[:,:,None]*np.array([-2,2,4])
    else:
        base=mix(src,canvas,room*(.33+amber*.51))
        shadows=(1-smooth((lum-66)/144))*room
        base+=shadows[:,:,None]*np.array([13,15,18])
        base+=floor[:,:,None]*amber[:,:,None]*np.array([-7,13,29])
        base+=windows[:,:,None]*room[:,:,None]*np.array([10,11,13])
        base-=fiery[:,:,None]*np.array([11,5,3])
        base+=practicals[:,:,None]*room[:,:,None]*np.array([8,4,0])
        if not dusk:
            glass_rgb=lum[:,:,None]*.30+np.array([166,163,144])
            base=mix(base,np.clip(glass_rgb,0,255),glass*.69)
        else:
            base=mix(base,src,glass*.94)

    # Put warmth where people relax: oatmeal/sage weave, muted moss mats, and existing pillows.
    carpet_color=smooth((g-b-12)/28)*smooth((g-.55*r-3)/41)*(1-smooth((r-g-40)/47))
    weave=polygon(WORK_CARPET,10)*carpet_color*room
    bench=polygon(LOUNGE_CARPET,7)*carpet_color*room
    base=fabric(base,weave,[5,5,10] if night else [10,14,23],night,1)
    base=fabric(base,bench,[10,9,10] if night else [15,19,25],night,2)
    base=fabric(base,polygon(MAT,3),[5,8,9] if night else [11,13,15],night,2)
    base=fabric(base,polygon(LEFT_PILLOW,1.5),[12,11,9],night,3)
    base=fabric(base,polygon(RIGHT_PILLOW,1.7),[-8,11,14],night,2)
    base=fabric(base,polygon(THROW,1.4),[14,12,8],night,5)
    # Screens are recoloured by the actual atlas at runtime; preserve the authored black glass surfaces.
    import json
    screens=json.loads((ASSETS/'theme.json').read_text())['office_interactions']
    for x,y,w,h in [*screens['screens'],screens['boss_screen']]:
        base[y:y+h,x:x+w]=src[y:y+h,x:x+w]
    return np.uint8(np.clip(base+.5,0,255))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--base',default='9a6fab8',help='Previous art baseline commit, read only')
    ap.add_argument('--source',type=Path,help='Alternatively: directory with the previous day/dusk/night JPGs')
    ap.add_argument('--directory',type=Path,default=ASSETS)
    args=ap.parse_args()
    glass=np.asarray(load(args,'weather-glass.png').convert('RGBA'))[:,:,3].astype('float32')/255
    glass=np.pad(glass,((0,SIZE[1]-len(glass)),(0,0)))
    args.directory.mkdir(parents=True,exist_ok=True)
    for phase,name in [('day','bg.jpg'),('sunset','bg-sunset.jpg'),('night','bg-night.jpg')]:
        rgb=array(load(args,name))
        Image.fromarray(grade(rgb,glass,phase)).save(args.directory/name,quality=93,subsampling=0,optimize=True)
