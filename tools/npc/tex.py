"""Painted textures for the woman at the sawmill: tileable cloth, hair and leather, and the face with open and closed eyes. Writes into the current folder."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter as gf, map_coordinates
N=512;yy,xx=np.mgrid[0:N,0:N]/N;R=np.random.default_rng(4)
def ns(sx,sy,seed=0): 
    a=gf(np.random.default_rng(seed).normal(size=(N,N)),(sy,sx),mode='wrap');return a/a.std()
def save(n,c,h=None):
    Image.fromarray((np.clip(c,0,1)*255).astype('u1')).save(f't_{n}.png')
    if h is not None: h=(h-h.min())/(h.max()-h.min());Image.fromarray((h*255).astype('u1')).save(f'h_{n}.png')
g=lambda v:np.repeat(np.asarray(v)[...,None],3,2)
# knit: 8x8 columns of V stitches, value only (tinted in the shader)
u=(xx*8)%1;v=yy*8;s=np.where(u<.5,u*2,(1-u)*2)            # 0 at column edge, 1 in the middle
w=(v+s*.75)%1;h=np.sqrt(np.clip(np.sin(np.pi*w),0,1))*np.sqrt(np.clip(np.sin(np.pi*np.clip(s*.92+.04,0,1)),0,1));h=gf(h,1.5,mode='wrap')
save('knit',g(.50+.50*h+.035*ns(2,2,1)+.03*ns(30,30,2)),h+.03*ns(1,3,3))
# rib: vertical ribs
r=.5+.5*np.cos(2*np.pi*xx*8);h=r**.6*(.86+.14*np.sin(2*np.pi*yy*16+np.abs(xx*8%1-.5)*5));save('rib',g(.46+.52*h+.03*ns(2,2,5)),h)
# denim twill
t=.5+.5*np.sin(2*np.pi*(xx*64+yy*64));save('denim',np.array([.15,.225,.345])*g(.80+.30*t+.07*ns(1,5,6)+.05*ns(5,1,7)+.02*ns(40,40,8))+g(.022*np.clip(ns(1,7,9),0,3)),t+.2*ns(1,3,6))
# red plaid, same family as the hut curtains and the player's shirt
def band(q,c,w): return ((np.abs((q-c+.5)%1-.5)<w)).astype(float)
def pl(q): return np.clip(band(q,.25,.14)+0,0,1)
q=xx*2;p=yy*2;A=pl(q);B=pl(p);c=np.array([.60,.045,.05])*g(1-.42*A-.42*B)
for z,m in((q,1),(p,1)): l=band(z,.75,.018);c=c*(1-.6*g(l))+.6*g(l)*np.array([.85,.72,.45])
save('plaid',c*g(.92+.12*(.5+.5*np.sin(2*np.pi*(xx+yy)*80))+.04*ns(2,2,11)),.5+.5*np.sin(2*np.pi*(xx+yy)*80))
# hair strands run along v
h=.55*ns(2.2,120,12)+.5*ns(7,160,13)+.35*ns(1,70,14);save('hair',np.array([.47,.165,.062])*g(np.clip(.98+.24*h,.35,1.9)),h)
# leather
h=.6*ns(3,3,15)+.5*ns(9,9,16);e=ns(30,30,17);save('leather',np.array([.34,.165,.075])*g(1+.09*h+.13*e),h)
# ---- face, front projected: x -.16..+.16, z 1.31..1.63
S=4096;K=S/.32;X=lambda x:(x+.16)*K;Z=lambda z:(1.63-z)*K
zz,xm=np.mgrid[0:1024,0:1024];xm=(xm+.5)/1024*.32-.16;zz=1.63-(zz+.5)/1024*.32
SK=np.array([.93,.685,.545]);im=np.ones((1024,1024,3))*SK
def blob(x,z,sx,sz,col,a):
    global im;k=(a*np.exp(-((xm-x)/sx)**2-((zz-z)/sz)**2))[...,None];im=im*(1-k)+np.array(col)*k
for s in(-1,1):
    blob(s*.077,1.415,.027,.019,(.93,.36,.30),.60);blob(s*.056,1.468,.040,.036,(.84,.50,.38),.20)
blob(0,1.4255,.016,.009,(.92,.42,.33),.38);blob(0,1.4085,.012,.004,(.70,.36,.27),.40);blob(0,1.372,.022,.004,(.74,.42,.32),.28)
face=Image.fromarray((np.clip(im,0,1)*255).astype('u1')).resize((S,S),Image.BICUBIC);rough=Image.new('L',(S,S),120)
def soft(poly,col,a=255,blur=0,clip=None):
    m=Image.new('L',(S,S),0);ImageDraw.Draw(m).polygon([(X(x),Z(z)) for x,z in poly],fill=a)
    if blur: m=m.filter(ImageFilter.GaussianBlur(blur))
    if clip is not None: m=Image.fromarray((np.asarray(m).astype('u2')*np.asarray(clip)//255).astype('u1'))
    face.paste(Image.new('RGB',(S,S),col),(0,0),m);return m
rg=np.random.default_rng(21);D=ImageDraw.Draw(face)
for i in range(46):                                      # freckles over nose and cheeks
    s=rg.choice([-1,1]);x=s*abs(rg.normal(.052,.026));z=1.424+rg.normal(0,.0085);r=rg.uniform(.0007,.0014);c=tuple(int(q) for q in np.array([196,120,84])+rg.integers(-10,10))
    D.ellipse([X(x-r),Z(z+r),X(x+r),Z(z-r)],fill=c)
def curve(P,n=80):
    from scipy.interpolate import PchipInterpolator,CubicSpline;P=np.array(P,float);t=np.linspace(0,1,len(P));return CubicSpline(t,P)(np.linspace(0,1,n))
def stroke(P,w,col,blur=2,a=255):
    C=curve(P);d=np.gradient(C,axis=0);d/=np.linalg.norm(d,axis=1)[:,None];nn=np.stack([-d[:,1],d[:,0]],1);W=np.interp(np.linspace(0,1,80),np.linspace(0,1,len(w)),w)[:,None]/2
    return soft(np.concatenate([C+nn*W,(C-nn*W)[::-1]]),col,a,blur)
shut=face.copy()          # the same face before the eyes are painted, for blinking
for s in(-1,1):
    f=lambda P:[(s*(.0565+x),1.4585+z) for x,z in P]
    up=[(-.0270,-.0070),(-.0215,.0125),(-.0030,.0275),(.0175,.0215),(.0300,.0030)];lo=[(.0300,.0030),(.0215,-.0195),(.0020,-.0285),(-.0170,-.0215),(-.0270,-.0070)]
    U=curve(f(up));Lw=curve(f(lo));eye=np.concatenate([U,Lw])
    m=soft(eye,(250,246,240),255,2);ic=np.array(f([(-.0012,-.0010)])[0]);ang=np.linspace(0,2*np.pi,120)
    ci=lambda r,o=(0,0),e=1.0:np.stack([ic[0]+o[0]+r*np.cos(ang),ic[1]+o[1]+r*e*np.sin(ang)],1)
    soft(ci(.0222,e=1.1),(40,48,26),255,3,m);soft(ci(.0205,e=1.1),(84,112,52),255,7,m);soft(ci(.0150,(0,-.0075),.80),(158,184,84),225,28,m);soft(ci(.0165,(0,.011),.62),(38,54,28),170,30,m)
    for a in np.linspace(0,2*np.pi,44,endpoint=False):
        c_,s_=np.cos(a),np.sin(a)*1.1;soft([(ic[0]+.0112*c_-.0003*s_,ic[1]+.0112*s_+.0003*c_),(ic[0]+.0190*c_,ic[1]+.0190*s_),(ic[0]+.0112*c_+.0003*s_,ic[1]+.0112*s_-.0003*c_)],(196,206,120),80,2,m)
    soft(ci(.0108,e=1.1),(16,14,12),255,4,m)
    soft(np.concatenate([U,(U-[0,.0062])[::-1]]),(70,50,50),130,16,m)       # lid shadow
    soft(ci(.0056,(-.0072,.0092),1.12),(255,255,255),255,2,m);soft(ci(.0026,(.0082,-.0098)),(255,255,255),225,3,m)
    rough.paste(12,(0,0),m)
    stroke(f(lo),[.0006,.0014,.0010,.0008,.0004],(120,62,46),3,200)
    stroke(f(up[:-1]+[(.0305,.0040),(.0365,.0115)]),[.0014,.0040,.0056,.0062,.0052,.0004],(46,22,18),2)
    stroke(f([(.0220,.0165),(.0300,.0165),(.0350,.0205)]),[.0040,.0026,.0003],(46,22,18),2);stroke(f([(.0150,.0230),(.0225,.0260),(.0265,.0300)]),[.0040,.0024,.0003],(46,22,18),2)
    stroke(f([(-.0195,.0225),(-.0030,.0350),(.0165,.0305),(.0275,.0170)]),[.0003,.0013,.0014,.0003],(170,96,72),4,210)
    stroke(f([(-.0225,.0430),(-.0040,.0525),(.0160,.0515),(.0325,.0395)]),[.0022,.0064,.0060,.0010],(126,54,28),5,235)
opened=face;face=shut
for s in(-1,1):
    f=lambda P:[(s*(.0565+x),1.4585+z) for x,z in P];low=[(-.0270,-.0070),(-.0130,-.0150),(.0030,-.0170),(.0190,-.0120),(.0315,.0010)]
    U=curve(f([(-.0270,-.0070),(-.0215,.0125),(-.0030,.0275),(.0175,.0215),(.0300,.0030)]));soft(np.concatenate([U,curve(f(low))[::-1]]),(232,164,132),150,14)
    stroke(f(low),[.0010,.0036,.0046,.0042,.0006],(46,22,18),2)
    for a,b in(((.0100,-.0150),(.0135,-.0215)),((.0190,-.0120),(.0250,-.0180)),((.0270,-.0050),(.0350,-.0085))): stroke(f([a,((a[0]+b[0])/2,(a[1]+b[1])/2-.0008),b]),[.0034,.0022,.0003],(46,22,18),2)
    stroke(f([(-.0195,.0225),(-.0030,.0350),(.0165,.0305),(.0275,.0170)]),[.0003,.0010,.0011,.0003],(170,96,72),4,170)
    stroke(f([(-.0225,.0430),(-.0040,.0525),(.0160,.0515),(.0325,.0395)]),[.0022,.0064,.0060,.0010],(126,54,28),5,235)
shut=face;face=opened
# mouth: closed smile
L=[(-.0285,1.3925),(-.0170,1.3860),(0,1.3835),(.0170,1.3860),(.0285,1.3925)]
soft(np.concatenate([curve([(-.0250,1.3905),(-.0110,1.3905),(-.0045,1.3920),(0,1.3905),(.0045,1.3920),(.0110,1.3905),(.0250,1.3905)]),curve(L)[::-1]]),(206,92,84),225,6)
soft(np.concatenate([curve(L[1:4]),curve([(.0185,1.3850),(.0095,1.3772),(0,1.3752),(-.0095,1.3772),(-.0185,1.3850)])]),(220,104,94),225,7)
soft(np.concatenate([curve([(-.007,1.3808),(0,1.3802),(.007,1.3808)]),curve([(.007,1.3790),(0,1.3780),(-.007,1.3790)])]),(246,170,156),170,8)
stroke(L,[.0006,.0019,.0021,.0019,.0006],(120,38,36),2)
for s in(-1,1): stroke([(s*.0280,1.3900),(s*.0300,1.3930),(s*.0302,1.3962)],[.0016,.0016,.0004],(176,92,74),4,210)
face.resize((2048,2048),Image.LANCZOS).save('t_face.png');rough.resize((2048,2048)).save('r_face.png')

shut.resize((2048,2048),Image.LANCZOS).save('t_shut.png')
