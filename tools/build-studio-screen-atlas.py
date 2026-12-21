#!/usr/bin/env python3
"""Build the local, fictional display filmstrips. Usage: python3 tools/build-studio-screen-atlas.py."""
from pathlib import Path
import argparse
import re
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
MODES = ('code', 'research', 'writing', 'media', 'design', 'ops', 'general', 'dashboard', 'game', 'lock')
W, H, FRAMES = 64, 28, 12

INK = dict((mode, (base, accent)) for mode, base, accent in re.findall(
    r"(\w+):\['(#[0-9a-f]{6})','(#[0-9a-f]{6})'\]",
    (ROOT/'shared/studio-screens.ts').read_text(encoding='utf-8'),
))
if set(INK) != set(MODES):
    raise ValueError('Studio screen palette does not match atlas rows')

def work_badge(p,kind):
    if kind not in MODES[:8]:
        return
    base, ink = INK[kind]
    p.rounded_rectangle((2,6,20,25),radius=2,fill=base)
    p.line([(3,24),(19,24)],fill=ink,width=1)
    def line(pts): p.line(pts,fill=ink,width=2,joint='curve')
    if kind=='code':
        line([(8,10),(4,15),(8,20)]); line([(14,10),(18,15),(14,20)])
        p.line([(12,10),(10,20)],fill=ink,width=1)
    elif kind=='research':
        p.ellipse((5,8,15,18),outline=ink,width=2); line([(13,16),(18,21)])
    elif kind=='writing':
        p.rounded_rectangle((6,8,16,21),radius=1,outline=ink,width=2)
        p.line([(9,12),(13,12)],fill=ink,width=1); p.line([(9,16),(13,16)],fill=ink,width=1)
    elif kind=='media':
        p.polygon([(7,9),(7,20),(17,14)],fill=ink)
    elif kind=='design':
        p.ellipse((4,9,13,18),outline=ink,width=2)
        p.rectangle((11,13,18,20),outline=ink,width=2)
    elif kind=='ops':
        line([(4,18),(7,15),(9,17),(12,10),(15,19),(18,13)])
    elif kind=='general':
        p.rectangle((5,10,15,19),outline=ink,width=1)
        p.rectangle((8,8,17,16),outline=ink,width=2)
    else:
        p.arc((4,10,18,23),182,356,fill=ink,width=2); line([(11,17),(15,12)])

def frame(kind, i):
    color = dict(code='#66d498', research='#77d9df', writing='#f4ce8b', media='#e2a7cb',
                 design='#c7a8f4', ops='#84cafd', general='#ead387', dashboard='#94ceda',
                 game='#f5cc82', lock='#a8c6e7')[kind]
    bg = dict(code='#102524', research='#112b36', writing='#30303a', media='#2b243d',
              design='#2b2940', ops='#13283c', general='#282b38', dashboard='#152d39',
              game='#15213c', lock='#101d2d')[kind]
    im = Image.new('RGB', (W, H), bg)
    p = ImageDraw.Draw(im)
    def box(x, y, w, h, c, outline=None):
        if w > 0 and h > 0: p.rectangle((x,y,x+w-1,y+h-1), fill=c, outline=outline)
    def line(x, y, width, c=color): box(x,y,width,1,c)
    def dot(x,y,c=color): box(x,y,2,2,c)

    if kind in ('code','research','writing','media','design','ops','general','dashboard'):
        box(1,1,62,26,None,'#4e6b74')
        box(2,2,60,4,'#30424c')
        for j,c in enumerate(('#e1a797','#dfcb87','#96d0a9')): dot(4+j*4,3,c)
        line(18,4,14,'#7990a5')
    if kind == 'code':
        box(3,7,9,18,'#28413e')
        for j in range(4): line(5,9+j*4,4,'#778e88')
        for j,width in enumerate((14,20,16,27)):
            x,y=16+(j%2)*5,9+j*4
            dot(x,y,('#6fbcdd','#dbb989',color,'#a2bedf')[j]); line(x+5,y,width,color)
            line(x+7+width,y,6,'#4a8a75')
        xx=28+(i%6)*4
        line(26,24,xx-26,'#67969a')
        if i%4 < 3: box(xx,22,2,3,'#e0eed4')
    elif kind == 'research':
        for j in range(3):
            yy=8+j*6
            box(6,yy,28,5,'#294456')
            dot(8,yy+1,'#e8c98e'); line(13,yy+1,12+(j%2)*4,color); line(13,yy+3,8,'#7b9da9')
        cx=48+((i%7)-3)//2; cy=15+(i//4)%2
        p.ellipse((cx-6,cy-6,cx+5,cy+5),outline='#bdecef',width=2)
        p.line((cx+4,cy+4,cx+11,cy+10),fill='#bdecef',width=2)
        dot(cx-1,cy-1,'#e5db99')
    elif kind == 'writing':
        box(13,7,38,18,'#e8d6b6')
        line(17,10,21,'#5d6a81')
        for j,w in enumerate((26,22,17)): line(17,13+j*3,w,'#9e887a')
        xx=18+i*2
        line(17,22,i*2,'#596b80'); box(xx,20,1,3,'#916a52')
        for n in range(3): dot(5,10+n*4,'#a392c2')
    elif kind == 'media':
        box(5,7,27,12,'#634866')
        p.polygon([(6,17),(12,12),(18,16),(22,9),(31,17)],fill='#a771a0')
        p.ellipse((8,8,11,11),fill='#f1bb9c')
        p.polygon([(17,10),(17,16),(23,13)],fill='#f5e3ee')
        for j,ht in enumerate((2,4,7,10,4,7,3,5,2)):
            box(35+j*3,14-ht//2,1,ht,color if j!=(i//2)%9 else '#eee2ff')
        box(6,21,52,4,'#5b4669')
        for j in range(4): line(7+j*13,22,10,('#de8da8','#b094d4','#dfb879','#87c5c5')[j])
        box(7+i*4,19,1,7,'#ffe6cd')
    elif kind == 'design':
        for j,c in enumerate(('#e5a1b7','#efbf84','#acb5ec','#78c7bb')): box(6,8+j*4,7,3,c)
        box(20,8,32,17,'#484665')
        xx=25+i//3
        box(xx,11,18,11,'#8162a0','#e2c5ee')
        p.ellipse((xx+3,13,xx+10,19),fill='#edb4b8')
        box(xx+11,13,5,5,'#8ed6cb')
        for u,v in ((0,0),(18,0),(0,11),(18,11)): dot(xx+u-1,10+v,'#f8ddf8')
    elif kind in ('ops','dashboard'):
        box(5,8,36,15,'#1b384c')
        for j in range(4): line(7,10+j*3,31,'#395366')
        points=[(7+j*5,19-h) for j,h in enumerate((2,5,4,(i%6)+2,3,7,5))]
        p.line(points,fill=color,width=1)
        for x,y in points: dot(x,y,color)
        for j in range(3):
            box(45,9+j*5,12,3,'#375364')
            box(45,9+j*5,(5+j*2+(i+j)%4),3,('#88bfba','#e5bd7e',color)[j])
        if kind=='dashboard':
            box(40,24,16,1,'#d5cf96'); dot(6,24,'#d5cf96')
    elif kind == 'general':
        box(8,7,47,18,'#344457')
        for j,ln in enumerate((25,30,18)):
            xx,yy=12,10+j*5
            box(xx,yy,3,3,None,color)
            if j<1+i//6: p.line((xx,yy+1,xx+1,yy+2,xx+3,yy-1),fill='#c5e7be')
            line(xx+7,yy+1,ln,'#c5cbd0')
        dot(49,10+(i//4)%3*5,'#dac578')
    elif kind == 'game':
        box(1,1,62,26,None,'#405782')
        p.ellipse((48,4,55,11),fill='#f3cf8a')
        for x,y in ((5,5),(24,4),(35,8),(58,7),(29,12)): box(x,y,1,1,'#c5d3ef')
        p.polygon([(2,20),(8,13),(17,20),(29,13),(39,20),(47,15),(61,20)],fill='#344a73')
        box(2,21,60,5,'#313e63')
        for j in range(5): line(3+(j*13-i*2)%58,24,4,'#6c8098')
        obstacle=55-(i*4)%44
        box(obstacle,17,5,5,'#87c9b6'); box(obstacle+1,16,3,2,'#bce6d7')
        heights=(0,0,0,3,7,9,9,7,3,0,0,0)
        cy=20-heights[i]
        box(14,cy-5,7,5,'#e7a082'); box(15,cy-7,5,3,'#ffe6a8')
        box(18,cy-6,1,1,'#28344d')
        dot(15+(i%2),cy,'#e9ccd0'); dot(19-(i%2),cy,'#e9ccd0')
        star_x=29+((i//3)%2)*3
        if i not in (6,7): p.line((star_x-2,12,star_x+2,12),fill='#f9de96'); p.line((star_x,10,star_x,14),fill='#f9de96')
        else:
            for x,y in ((22,9),(25,13),(22,15),(29,9)): box(x,y,1,1,'#f9de96')
    elif kind == 'lock':
        # Boot wallpaper -> shackle shuts -> screen sleeps -> leaves a standby LED -> wake.
        if i >= 7 and i <= 9:
            box(1,1,62,26,'#121a26', '#3c4b58')
            dot(57,21,('#a7784f','#b79165','#a7784f')[i-7])
        else:
            wallpaper=('#283854','#2a405e','#263957','#263752','#253550','#23304a','#1a2a40','#121a26','#121a26','#121a26','#203048','#263651')[i]
            box(1,1,62,26,wallpaper,'#455570')
            p.polygon([(2,22),(19,12),(33,19),(48,11),(61,17),(61,26),(2,26)],fill='#31466a' if i<6 or i>9 else '#23344f')
            p.ellipse((28,4,36,13),outline='#c4d6ef',width=2)
            if i < 2 or i==11: box(34,10,5,4,wallpaper); line(36,9,2,'#c4d6ef')
            box(25,12,15,10,'#b3c8df')
            dot(31,15,'#2e415c'); box(32,16,1,3,'#2e415c')
            dot(56,21,'#cca879')
    # Static shape/color at left; the fictional activity stays in a separate animated pane.
    # This remains recognizable at 28x16, and it never shows any live text.
    work_badge(p,kind)
    return im

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--output', type=Path, default=ROOT/'assets/themes/startup_office/screen-atlas.png')
    args=ap.parse_args()
    atlas=Image.new('RGB',(W*FRAMES,H*len(MODES)))
    for y,mode in enumerate(MODES):
        for i in range(FRAMES): atlas.paste(frame(mode,i),(i*W,y*H))
    atlas.save(args.output,optimize=True)

if __name__=='__main__': main()
