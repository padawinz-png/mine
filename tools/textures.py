"""Generates the tileable 512px texture layers (albedo+roughness, normal) used by the game.
Usage: python tools/textures.py   (needs numpy, scipy, pillow)"""
import numpy as np, os
from PIL import Image
from scipy.spatial import cKDTree
N=512
OUT=os.path.join(os.path.dirname(__file__),'../web/assets')
yy,xx=np.mgrid[0:N,0:N]/N
def noise(fx,fy,seed):
    r=np.random.default_rng(seed);a=r.uniform(0,2*np.pi,(fy,fx));gx,gy=np.cos(a),np.sin(a)
    x=xx*fx;y=yy*fy;i=np.floor(x).astype(int);j=np.floor(y).astype(int);u=x-i;v=y-j
    s=lambda t:t*t*t*(t*(t*6-15)+10)
    def g(a_,b_): I=(i+a_)%fx;J=(j+b_)%fy;return gx[J,I]*(u-a_)+gy[J,I]*(v-b_)
    p=g(0,0)*(1-s(u))+g(1,0)*s(u);q=g(0,1)*(1-s(u))+g(1,1)*s(u);return (p*(1-s(v))+q*s(v))*1.5
def fbm(fx,fy,o,seed,g=.55,ridge=False):
    s=0;a=1;t=0
    for k in range(o):
        if max(fx,fy)*2**k>N//2: break
        n=noise(fx*2**k,fy*2**k,seed+k*31); n=1-2*abs(n) if ridge else n
        s=s+a*n;t+=a;a*=g
    return s/t
def cells(n,seed,warp=0,asp=1.):
    r=np.random.default_rng(seed);P=r.random((n,2));T=np.concatenate([P+[a,b] for a in(-1,0,1) for b in(-1,0,1)])
    X=xx+warp*fbm(4,4,5,seed+5);Y=yy+warp*fbm(4,4,5,seed+9)
    d,i=cKDTree(T*[1,asp]).query(np.stack([X.ravel(),Y.ravel()*asp],1),k=2);i=i%n
    return (d[:,1]-d[:,0]).reshape(N,N),i[:,0].reshape(N,N),r.random(n)[i[:,0]].reshape(N,N),d[:,0].reshape(N,N)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def rgb(h): return np.array([int(h[i:i+2],16) for i in(0,2,4)])/255.
def ramp(t,*cs):
    t=np.clip(t,0,1)*(len(cs)-1);i=np.minimum(t.astype(int),len(cs)-2);f=(t-i)[...,None];C=np.array([rgb(c) for c in cs]);return C[i]*(1-f)+C[i+1]*f
def nrm(h,k):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k*N/512;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k*N/512
    n=np.stack([-gx,gy,np.ones_like(h)],-1);return n/np.linalg.norm(n,axis=-1)[...,None]
L=[]
def add(name,c,h,k,rough): L.append((name,np.clip(c,0,1),nrm(h,k),np.clip(np.broadcast_to(rough,h.shape),0,1),h))
def rockbase(seed):
    a=fbm(3,3,8,seed,.62);b=fbm(12,12,6,seed+100,.65);e,_,o,_=cells(26,seed+3,.10);m=ss(.0,.25,fbm(2,2,3,seed+50))
    ck=1-(1-ss(0,.014,e))*m; e2,_,o2,_=cells(150,seed+4,.05)
    h=.55*a+.35*b+.22*ck+.10*(o2-.5)*ss(0,.02,e2)+.12*(o-.5);return a,b,ck,o,o2,h
# 0 rock
a,b,ck,o,o2,h=rockbase(1)
c=ramp(.5+.75*a+.45*b+.10*(o2-.5),'4b4743','77716a','938c82','b7afa3');st=ss(.05,.4,fbm(3,3,5,77))[...,None];c=c*(1-.32*st)+.32*st*c*np.array([1.35,1.0,.68]);c*=(.45+.55*ck)[...,None]
add('rock',c,h,9,.88-.05*b)
# 1 coal
e,_,o,_=cells(120,11,.04,1.4);e2,_,o2,_=cells(600,12,.03);h=.6*o+.35*o2+.12*fbm(16,16,5,13);sh=ss(.55,1.,o2)
add('coal',ramp(.25*o+.35*o2+.25*fbm(8,8,5,14)+.15,'08080a','17171b','2a2b31','474a54')*(.55+.45*ss(0,.012,e))[...,None],h,5,.50-.30*sh)
# 2 gold ore, 3 crystal ore : rock with veins
for nm,seed,cs,rgh in(('gold',21,('7a4a10','d99a26','ffd766'),.28),('gem',31,('0b5f66','1fb9b3','9ffbf0'),.14)):
    a,b,ck,o,o2,h=rockbase(seed);v=fbm(3,3,5,seed+7,.55,True);e,_,q,_=cells(260,seed+8,.03);m=ss(.62,.74,v+.25*(q-.5))
    c=ramp(.42+.7*a+.4*b,'4b4743','77716a','938c82')*(.5+.5*ck)[...,None];g=ramp(.2+.65*q+.3*b,*cs)*(.6+.4*ss(0,.01,e))[...,None]
    add(nm,c*(1-m[...,None])+g*m[...,None],h+m*(.25+.5*q),7,(1-m)*.88+m*rgh)
# 4 grass ground
n=fbm(6,6,7,41,.7);f=fbm(64,16,3,42);f2=fbm(16,64,3,43);t=.5+.5*n+.45*np.where(noise(5,5,44)>0,f,f2)
add('grass',ramp(t,'2b3216','4f5a26','7a7a3a','a99a5c'),n*.5+f*.4+f2*.4,5,.95)
# 5 snow
n=fbm(4,4,8,51,.5);add('snow',ramp(.6+.5*n,'c9d6e6','e6edf5','fbfdff'),n,2.5,.6)
# 6 gravel path
e,_,o,d=cells(900,61,.012);m=ss(.25,.7,o+.6*fbm(5,5,4,62));n=fbm(6,6,7,63,.65);peb=ss(.0,.012,e)*m
add('gravel',ramp(.45+.7*n,'4d443b','74695d','94897b')*(1-.8*peb[...,None])+.8*peb[...,None]*ramp(o*.8+.2*n+.1,'5d554d','8d857b','b5aca0'),n*.4+peb*.5*(1-ss(0,.03,d)*.5),5,.93)
# 7 fresh broken rock (lighter)
a,b,ck,o,o2,h=rockbase(71);add('fresh',ramp(.55+.6*a+.5*b,'6b645c','958c81','b5ab9e','cfc6b8')*(.55+.45*ck)[...,None],h,10,.9)
# 8 weathered round timber (grain along v)
g=fbm(40,2,5,81,.6);g2=fbm(14,1,5,82,.6);cr=ss(.52,.75,fbm(26,1,4,83,.6,True))*ss(-.1,.25,fbm(6,3,3,84));mo=ss(.12,.45,fbm(3,3,6,85))*.55
c=ramp(.5+.7*g+.5*g2,'4e443a','7c7063','a09487','bdb3a5');c*=(1-.72*cr)[...,None];c=c*(1-mo[...,None])+mo[...,None]*c*np.array([1.18,.92,.60])
add('timber',c,g*.5+g2*.4-cr*.8,7,.9)
# 9 planks
k=4;pi=np.floor(xx*k).astype(int);ed=np.minimum((xx*k)%1,1-(xx*k)%1);r=np.random.default_rng(91).random(k)[pi];g=np.roll(fbm(48,2,5,92,.6),0,0);g=np.where(pi%2==0,g,np.roll(g,170,0));gap=ss(.0,.035,ed)
c=ramp(.42+.65*g+.35*(r-.5)+.25*fbm(8,2,4,93),'38291b','664a2f','8e6d47','b0905f')*(.18+.82*gap)[...,None];add('planks',c,g*.4+gap*.8,6,.85)
# 10 steel with rust
s=fbm(4,90,4,101,.6);n=fbm(5,5,8,102,.68);ru=ss(.10,.24,n);c=ramp(.5+.45*s+.3*n,'565a60','868b92','b4b9c0','dde1e6')
add('steel',c*(1-ru[...,None])+ru[...,None]*ramp(.5+fbm(20,20,5,103),'2e1a10','5d331c','8a5530'),s*.15+n*.35+ru*.15,4,(.30+.12*s)*(1-ru)+.85*ru)
# 11 leather
e,_,o,_=cells(1500,111,.01);n=fbm(4,4,7,112,.6);add('leather',ramp(.45+.7*n+.15*(o-.5),'2e1d10','573820','80552f','9d7143')*(.7+.3*ss(0,.008,e))[...,None],ss(0,.012,e)*.35+n*.7,5,.62+.15*n)
# 12 cloth
w=np.sin(xx*2*np.pi*64)*np.sin(yy*2*np.pi*64);n=fbm(4,4,7,121,.6);add('cloth',ramp(.5+.6*n+.16*w,'1d2833','2f4051','4a6074'),w*.25+n*.6,4,.95)
# 13 pine needles
n=fbm(30,10,5,131,.65);m=fbm(4,4,5,132);add('pine',ramp(.45+.8*n+.4*m,'101c0e','21381a','3c5a2a','5f7a3c'),n,6,.95)
# 14 handle wood (polished)
g=fbm(26,1,6,141,.62);g2=fbm(6,1,4,142);add('handle',ramp(.5+.75*g+.4*g2,'4a2c14','7d5028','a8743d','c4925a'),g*.4,4,.55)
# 15 straw / dry leaf
g=fbm(50,3,4,151,.6);add('straw',ramp(.5+.7*g,'8a6a35','c09a55','e6c98a'),g,4,.95)
os.makedirs(OUT,exist_ok=True)
A=np.concatenate([np.concatenate([L[r*4+q][1] for q in range(4)],1) for r in range(4)],0)
NN=np.concatenate([np.concatenate([np.dstack([L[r*4+q][2][...,:2]*.5+.5,L[r*4+q][3]]) for q in range(4)],1) for r in range(4)],0)
Image.fromarray((A*255).astype('uint8')).save(OUT+'/albedo.jpg',quality=88)
Image.fromarray((NN*255).astype('uint8')).save(OUT+'/normal.jpg',quality=90,subsampling=0)
print([l[0] for l in L])
