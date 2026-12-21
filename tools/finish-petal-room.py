#!/usr/bin/env python3
"""P2 finish on the registered warm Petal rooms. Pass the immutable P1 assets folder."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT=Path(__file__).resolve().parent.parent
ASSETS=ROOT/'assets/themes/startup_office'
SIZE=(1376,768)
Y,X=np.mgrid[0:SIZE[1],0:SIZE[0]].astype('float32')

def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)

def area(pts, feather):
    mask=Image.new('L',SIZE)
    ImageDraw.Draw(mask).polygon(pts,fill=255)
    return np.asarray(mask.filter(ImageFilter.GaussianBlur(feather)),dtype='float32')/255

def pools(values):
    out=np.zeros_like(X)
    for x,y,w,h,k in values:
        out+=k*np.exp(-2*((X-x)/w)**2-2*((Y-y)/h)**2)
    return smooth(out)

def rgb(im):return np.asarray(im.convert('RGB'),dtype='float32')

def tint(base,mask,value):
    base+=mask[:,:,None]*np.asarray(value,dtype='float32')

def finish(src,glass,phase,screens):
    night=phase=='night'; dusk=phase=='sunset'
    r,g,b=src.transpose((2,0,1))
    lum=.25*r+.63*g+.12*b
    out=src.copy()
    solid=1-glass
    # Local light pools anchored to the actual bulbs and the sofa, not a global color grade.
    wood=pools([(116,239,120,56,.65),(557,322,112,60,.87),(744,269,137,88,1.),
                (121,484,112,63,.68),(583,587,109,64,.83),(703,154,121,35,.45)])
    tea=pools([(969,399,104,57,.73),(1078,409,126,55,.76),(1177,405,111,53,.67)])
    linen=pools([(1114,679,164,80,.98),(1161,670,98,51,.48),(956,697,72,43,.35)])
    activity=pools([(1028,221,116,62,.5),(1150,263,135,84,.45)])
    not_lamp=1-smooth((lum-191)/51)
    tint(out,wood*solid*not_lamp,[12,8,5] if night else [10,7,2])
    tint(out,tea*solid*not_lamp,[19,13,8] if night else [12,9,5])
    tint(out,linen*solid*not_lamp,[20,17,13] if night else [8,11,13])
    tint(out,activity*solid*not_lamp,[6,11,16] if night else [4,7,9])

    # The artwork's painted green reflection crossed the tea corridor. Soften its green cast
    # on ground only; retain its depth, planks, wood joints, counter and plant silhouettes.
    path=area([(902,504),(960,470),(1251,479),(1281,598),(1272,630),(935,635)],16)*solid
    green=smooth((g-b-9)/30)*(1-smooth((r-g-21)/35))
    tint(out,path*green,[7,-4,6] if night else [6,-5,5])
    # Fine weave and gentle colored return in the real cushion and rug polygons.
    sofa=area([(1049,641),(1186,640),(1205,662),(1201,692),(1169,708),(1049,705)],3)*solid
    rug=area([(949,653),(1227,653),(1244,674),(1233,718),(946,720),(927,703)],9)*solid
    yarn=np.sin(.91*X+1.65*Y)*np.sin(2.21*Y)
    diffuse=smooth((lum-39)/95)
    tint(out,sofa*diffuse,[7,9,8] if night else [6,8,10])
    tint(out,rug*diffuse*(.55+.27*yarn),[8,8,11] if night else [5,9,10])
    # Registred glass only. Warm window beams remain on the floor while blue hour glass
    # gains cooler highlights and a less crushed lower pane. No fake shadow moves.
    sky_bands=(.54+.32*np.cos((X+Y*.38)/72))*glass
    tint(out,sky_bands*(1-smooth((lum-137)/80)),[5,11,22] if night else [1,5,8] if dusk else [0,4,7])
    # Save the exact pre-encode monitor rectangles: atlas alphas, ink and hit areas are unchanged.
    for x,y,w,h in screens:
        out[y:y+h,x:x+w]=src[y:y+h,x:x+w]
    return np.uint8(np.clip(out+.5,0,255))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--source',required=True,type=Path,help='Previous stable warm room assets, unmodified')
    ap.add_argument('--directory',type=Path,default=ASSETS)
    a=ap.parse_args()
    assert a.source.resolve()!=a.directory.resolve(),'source must be preserved separately'
    glass=np.asarray(Image.open(a.source/'weather-glass.png').convert('RGBA'),dtype='float32')[:,:,3]/255
    glass=np.pad(glass,((0,SIZE[1]-len(glass)),(0,0)))
    t=json.loads((ASSETS/'theme.json').read_text())['office_interactions']
    a.directory.mkdir(exist_ok=True,parents=True)
    for phase,name in [('day','bg.jpg'),('sunset','bg-sunset.jpg'),('night','bg-night.jpg')]:
        src=rgb(Image.open(a.source/name)); assert src.shape==(SIZE[1],SIZE[0],3)
        Image.fromarray(finish(src,glass,phase,[*t['screens'],t['boss_screen']])).save(a.directory/name,quality=94,subsampling=0,optimize=True)
