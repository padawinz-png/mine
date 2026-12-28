"""Generates the tileable 512px texture layers (albedo+roughness, normal) used by the game.
Usage: python tools/textures.py   (needs numpy, scipy, pillow)"""
import numpy as np, os
from PIL import Image, ImageDraw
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
def scatter(n,seed,shape,base,colors,wmin,wmax,lmin,lmax,flat=0.):
    """Paints n small overlapping leaves or needles; returns colour and height."""
    r=np.random.default_rng(seed);c=Image.new('RGB',(N,N),base);h=Image.new('L',(N,N),0);dc,dh=ImageDraw.Draw(c),ImageDraw.Draw(h);P=np.array([rgb(q) for q in colors])
    for i in range(n):
        x,y=r.random(2)*N;a=r.normal(np.pi/2,.7) if flat else r.random()*6.283;l=r.uniform(lmin,lmax);w=r.uniform(wmin,wmax);k=i/n;q=P[r.integers(len(P))]*(.45+.62*k)*r.uniform(.85,1.12);ca,sa=np.cos(a),np.sin(a);bend=r.normal(0,.12)*l
        for ox in (-N,0,N):
            for oy in (-N,0,N):
                X,Y=x+ox,y+oy
                if not(-l<X<N+l and -l<Y<N+l): continue
                p=lambda s:[(X+ca*u-sa*v*s,Y+sa*u+ca*v*s) for u,v in shape(l,w,bend)]
                f=lambda z:tuple(int(min(1,max(0,e))*255) for e in q*z);up,dn=p(1),p(-1)
                dc.polygon(up,fill=f(1.08));dc.polygon(dn,fill=f(.84));dh.polygon(up,fill=int(60+170*k));dh.polygon(dn,fill=int(45+165*k))
    return np.asarray(c)/255.,np.asarray(h)/255.
leaf=lambda l,w,b:[(-l/2,0),(-l*.22,w*.42),(l*.08,w*.5),(l*.34,w*.26),(l/2,0)]
def strands(n,seed,base,colors,wmin,wmax,lmin,lmax,lean):
    """Straw or fur: n thin strands that run down the tile, each leaning a little."""
    r=np.random.default_rng(seed);c=Image.new('RGB',(N,N),base);h=Image.new('L',(N,N),0);dc,dh=ImageDraw.Draw(c),ImageDraw.Draw(h);P=np.array([rgb(q) for q in colors])
    for i in range(n):
        x,y=r.random(2)*N;l=r.uniform(lmin,lmax);w=r.uniform(wmin,wmax);k=i/n;d=r.normal(0,lean)*l;q=P[r.integers(len(P))]*(.55+.5*k)*r.uniform(.82,1.14)
        for ox in (-N,0,N):
            for oy in (-N,0,N):
                X,Y=x+ox,y+oy
                if -40<X<N+40 and -l<Y<N: dc.polygon([(X-w/2,Y),(X+w/2,Y),(X+d+w*.3,Y+l),(X+d-w*.3,Y+l)],fill=tuple(int(min(1,max(0,e))*255) for e in q));dh.line([(X,Y),(X+d,Y+l)],fill=int(50+190*k),width=max(1,round(w)))
    return np.asarray(c)/255.,np.asarray(h)/255.
needle=lambda l,w,b:[(-l/2,0),(-l/4,w/2+b*.6),(l/4,w/2+b*.6),(l/2,0)]
def pebbles(n,seed,rmin,rmax,colors,power=2.2,flat=.55):
    """n rounded stones or crumbs pressed into the ground, small ones first. Returns colour, height (0 where there is none) and the shade they throw."""
    r=np.random.default_rng(seed);C=np.zeros((N,N,3));H=np.zeros((N,N));S=np.ones((N,N));P=np.array([rgb(q) for q in colors])
    for R in np.sort(rmin+(rmax-rmin)*r.random(n)**power):
        x,y=r.random(2)*N;a=r.random()*6.283;q=r.uniform(.62,1.);k=int(R*1.7)+3;iy=np.arange(int(y)-k,int(y)+k+1);ix=np.arange(int(x)-k,int(x)+k+1);v,u=np.meshgrid(iy-y,ix-x,indexing='ij');an=np.arctan2(v,u)
        U=(u*np.cos(a)+v*np.sin(a))/R;V=(-u*np.sin(a)+v*np.cos(a))/(R*q);w=1+.07*np.sin(3*an+x)+.05*np.sin(5*an+y);d=(abs(U)**2.5+abs(V)**2.5)**(1/2.5)/w;m=ss(1.04,.96,d);I=np.ix_(iy%N,ix%N)
        S[I]*=1-.55*ss(1.45,.95,d);h=np.clip(1-d**2.6,0,1)**flat*(R/rmax)**.6;c=P[r.integers(len(P))]*r.uniform(.82,1.16)*(.80+.34*np.clip(1-d,0,1))[...,None]*(1+.10*(-U*np.sin(a)-V*np.cos(a)))[...,None]
        C[I]=C[I]*(1-m[...,None])+c*m[...,None];H[I]=np.where(m>.5,np.maximum(h,.02),H[I]*(1-m));S[I]=S[I]*(1-m)+m
    return C,H,S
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
# 1 pine bark : tall plates split by deep fissures
X=xx*7+.45*fbm(5,3,5,11);k=np.floor(X);ed_=np.minimum(X%1,1-X%1);r_=np.random.default_rng(12).random(64);Y=yy*3+r_[(k%7).astype(int)]*3+.25*fbm(8,4,4,13);eh=np.minimum(Y%1,1-Y%1)
g=fbm(30,5,6,14,.65);pl=ss(.03,.24,ed_+.10*g)*ss(.0,.07,eh+.05*g+.02);o=r_[((k%7)*3+np.floor(Y)%3).astype(int)]
c=ramp(.30+.55*g+.35*(o-.5)+.25*pl,'2e231b','5a4637','84705c','a8947e')*(.30+.70*pl)[...,None];mo=ss(.12,.4,fbm(3,2,5,15))*.35;c=c*(1-mo[...,None])+mo[...,None]*c*np.array([.88,1.08,.62])
add('bark',c,pl*.9+g*.35,9,.95)
# 2 fresh split wood (grain along v)
g=fbm(34,2,6,21,.62);g2=fbm(9,1,5,22);sp=ss(.60,.80,fbm(20,1,4,23,.6,True))
add('wood',ramp(.55+.55*g+.45*g2-.25*sp,'a9713a','cf9a5c','e6bd84','f3d9aa'),g*.6-sp*.4,5,.8)
# 3 birch bark
g=fbm(6,20,6,31,.6);l=ss(.30,.46,fbm(5,26,3,32)+.12*noise(3,5,33));sc=ss(.42,.62,fbm(4,4,4,34)+.1*g)
c=ramp(.62+.5*g,'b5aca0','ddd6cb','f4f0e8')*(1-.82*l)[...,None]+.82*l[...,None]*rgb('2a2420');c=c*(1-.7*sc[...,None])+.7*sc[...,None]*rgb('3a322b')
add('birch',c,g*.4-l*.5-sc*.5,5,.75)
# 4 grass ground
n=fbm(6,6,7,41,.7);f=fbm(64,16,3,42);f2=fbm(16,64,3,43);t=.5+.5*n+.45*np.where(noise(5,5,44)>0,f,f2)
n=fbm(4,4,5,45);c,h=scatter(6500,46,needle,'#1d2a0c',['4c6422','5f7a2b','77893a','8f9446','546c26'],2.2,3.6,18,40,1);add('grass',c*(.95+.6*n)[...,None],h,5,.95)
# 5 snow
n=fbm(4,4,8,51,.5);add('snow',ramp(.6+.5*n,'c9d6e6','e6edf5','fbfdff'),n,2.5,.6)
# 6 gravel path
n=fbm(5,5,6,63,.6);b=ramp(.45+.6*n+.35*fbm(80,80,2,64),'4a4036','6e6255','8a7d6d');C1,h1,s1=pebbles(1500,61,3,8,['8d857b','a89c8c','75695d','b9ad9c','8a7460']);C2,h2,s2=pebbles(330,62,8,20,['9a9186','b5aa9a','857a6e','a8937a','c4b8a6'])
c=b*s1[...,None];m=ss(0,.02,h1)[...,None];c=c*(1-m)+C1*m;c=c*s2[...,None];m=ss(0,.02,h2)[...,None];c=c*(1-m)+C2*m;add('gravel',c*(.94+.3*fbm(40,40,3,65))[...,None],n*.15+np.maximum(h1*.35,h2*.8),7,.92)
# 7 end grain : growth rings centred in the tile
dx,dy=xx-.5,yy-.5;rr=np.hypot(dx,dy)+.012*fbm(4,4,5,71);an=np.arctan2(dy,dx);q=np.sin(rr*2*np.pi*26+1.5*fbm(3,3,3,72));cr=ss(.965,.995,np.cos(an*3+2.2*fbm(2,2,3,73)))*ss(.05,.12,rr)*ss(.42,.2,rr)
c=ramp(.62-.55*rr+.22*q+.2*fbm(24,24,4,74),'9a6232','cb9355','e6bf88','f5deb4')*(1-.65*cr)[...,None];add('rings',c,q*.3-cr*.8,4,.85)
# 8 weathered round timber (grain along v)
g=fbm(40,2,5,81,.6);g2=fbm(14,1,5,82,.6);cr=ss(.52,.75,fbm(26,1,4,83,.6,True))*ss(-.1,.25,fbm(6,3,3,84));mo=ss(.12,.45,fbm(3,3,6,85))*.55
c=ramp(.5+.7*g+.5*g2,'4e443a','7c7063','a09487','bdb3a5');c*=(1-.72*cr)[...,None];c=c*(1-mo[...,None])+mo[...,None]*c*np.array([1.18,.92,.60])
add('timber',c,g*.5+g2*.4-cr*.8,7,.9)
# 9 planks
k=4;pi=np.floor(xx*k).astype(int);ed=np.minimum((xx*k)%1,1-(xx*k)%1);r=np.random.default_rng(91).random(k)[pi];g=np.roll(fbm(48,2,5,92,.6),0,0);g=np.where(pi%2==0,g,np.roll(g,170,0));gap=ss(.0,.035,ed)
c=ramp(.42+.65*g+.35*(r-.5)+.25*fbm(8,2,4,93),'4e3a26','80603d','a88356','c9a873')*(.22+.82*gap)[...,None];add('planks',c,g*.4+gap*.8,6,.85)
# 10 steel with rust
s=fbm(12,60,4,101,.6);n=fbm(5,5,8,102,.68);pit=fbm(40,40,3,104);ru=ss(.16,.34,n);c=ramp(.55+.22*s+.45*n+.12*pit,'4c4d4f','77797b','9d9fa0','c3c4c4')
add('steel',c*(1-ru[...,None])+ru[...,None]*ramp(.5+fbm(20,20,5,103),'2e1a10','5d331c','8a5530'),s*.06+n*.45+pit*.12+ru*.12,4,(.36+.10*n)*(1-ru)+.85*ru)
# 11 fur, light, in the colour that the model gives it
c,h=strands(9000,111,'#8a8680',['e8e4dc','f6f3ee','d8d3ca','fffdf8'],1.4,2.8,26,60,.16);n=fbm(5,3,5,112,.6);add('fur',(.35+.65*c)*(.94+.30*n)[...,None],h*.5+n*.5,3,.92)
# 12 red plaid flannel
w=np.sin(xx*2*np.pi*64)*np.sin(yy*2*np.pi*64);s1=((xx*4)%1<.5).astype(float);s2=((yy*4)%1<.5).astype(float);n=fbm(4,4,7,121,.6);tw=((xx*128+yy*128)%1<.5)
m=np.clip((s1+s2)/2+.10*np.where(tw,1,-1)*(s1!=s2),0,1);ln=np.maximum((abs((xx*4)%1-.25)<.02),(abs((yy*4)%1-.25)<.02))
c=ramp(1-m,'241313','6e1c18','b5302a')*(.85+.35*n+.12*w)[...,None];c=c*(1-.35*ln[...,None])+.35*ln[...,None]*rgb('d9c7a0');add('cloth',c,w*.25+n*.6,4,.95)
# 13 pine needles
c,h=scatter(5200,131,needle,'#0c160a',['22401d','2f5427','3f6a30','587f38','2a4a26'],2.4,3.8,20,40,1);add('pine',c*(.85+.5*fbm(4,4,5,132))[...,None],h,5,.95)
# 14 handle wood (polished)
g=fbm(26,1,6,141,.62);g2=fbm(6,1,4,142);add('handle',ramp(.5+.75*g+.4*g2,'4a2c14','7d5028','a8743d','c4925a'),g*.4,4,.55)
# 15 straw / dry leaf
g=fbm(50,3,4,151,.6);add('straw',ramp(.5+.7*g,'8a6a35','c09a55','e6c98a'),g,4,.95)
# 16 broad leaves
c,h=scatter(2600,161,leaf,'#1d2c0c',['4f7424','6b8f2e','83a53b','a3b84e','5c8229','b7bd55'],11,17,22,34);add('leaves',c*(.9+.35*fbm(5,5,4,165))[...,None],h,5,.8)
# 17 forest floor : brown needles, twigs, moss
n=fbm(5,5,6,174,.6);mo=ss(.04,.30,fbm(4,4,6,175))*.8;b=ramp(.45+.6*n+.4*fbm(60,60,3,172),'2c2016','4d3823','6d5033');c,h=scatter(5200,171,needle,'#000000',['7a5733','936d42','5f4226','a8834f','6d4c2c','4c3520'],2.2,3.6,16,40);m=(h>.02);g=fbm(50,50,4,176)
c=np.where(m[...,None],c,b);c2,h2=scatter(130,177,leaf,'#000000',['a5813f','8a5a2a','b8934a','6e4a26'],8,12,15,22);c=np.where((h2>.02)[...,None],c2,c);h=np.maximum(h*.7,h2);c=c*(1-mo[...,None])+mo[...,None]*ramp(.45+.7*g+.3*n,'2b3a12','50651f','7f913c');add('forest',c,h*.6*(1-mo)+n*.5+mo*g*.5,5,.96)
# 18 wooden shingles
ro=np.floor(yy*6);X=xx*7+(ro%2)*.5+.1*np.sin(ro*5);k=np.floor(X)%7;v=(yy*6)%1;r_=np.random.default_rng(181).random((6,8));o=r_[ro.astype(int)%6,k.astype(int)];ex=np.minimum(X%1,1-X%1);g=fbm(60,5,5,182,.6);gp=ss(0,.035,ex)*ss(0,.10,v)
c=ramp(.35+.5*g+.55*(o-.3),'3b2f26','6b5a4a','94836f','b3a48f')*(.22+.78*gp)[...,None];mo=ss(.15,.4,fbm(3,3,5,183))*.5;c=c*(1-mo[...,None])+mo[...,None]*c*np.array([.8,1.1,.55]);add('shingle',c,v*.9+gp*.5+g*.25,7,.93)
# 19 sharpened steel
s=fbm(4,110,4,191,.6);add('blade',ramp(.62+.4*s+.2*fbm(5,5,4,192),'8d949b','c3c9cf','eef1f4'),s*.12,3,.34+.08*s)
# 20 to 23 work glove, in neutral colours that the model tints: mesh weave, moulded rubber, fine leather, orange rubber
def grey(t,lo=.45,hi=1.): return (lo+(hi-lo)*np.clip(t,0,1))[...,None]*np.array([1.,1.,1.02])
a=np.sin(2*np.pi*48*(xx+yy));b=np.sin(2*np.pi*48*(xx-yy));h=np.clip(a*b,0,1);n=fbm(5,5,5,351);add('gmesh',grey(.72-.45*h+.15*n),-h*.5+n*.1,5,.80)
f=fbm(100,100,2,371);n=fbm(4,4,5,372);rub=(grey(.72+.25*n+.08*f,.5),f*.05+n*.12,3,.48+.08*n);add('grubber',*rub)
e,_,o,_=cells(5200,301,.006);n=fbm(4,4,7,302,.6);add('gleather',grey(.62+.34*n+.10*(o-.5)),ss(0,.006,e)*.10+n*.45,4,.58+.12*n)
# 23 thatch: long straws that run down the roof
c,h=strands(7000,231,'#4a3818',['b8934e','cda862','a37f40','dcbc7a','8f6e38','c49c58'],1.6,3.2,60,150,.05);n=fbm(6,2,6,232,.6);add('thatch',c*(.96+.55*n)[...,None],h*.6+n*.6,5,.96)
# 24 oak bark: grey, deep crossing furrows
X=xx*9+.7*fbm(4,3,5,241);Y=yy*4+.9*fbm(5,3,4,242);fu=abs(np.sin(np.pi*(X+.5*np.sin(np.pi*2*Y))))*abs(np.sin(np.pi*(X-.5*np.sin(np.pi*2*Y+1.3))));fu=ss(.0,.62,fu);g=fbm(34,10,5,243,.65)
c=ramp(.36+.55*g+.42*fu,'26241f','55524a','7d786c','a19b8c')*(.56+.44*fu)[...,None];mo=ss(.10,.38,fbm(3,3,5,244))*.35;c=c*(1-mo[...,None])+mo[...,None]*c*np.array([.80,1.12,.62]);add('obark',c,fu*.9+g*.3,9,.95)
# 25 larch bark: red brown scales
e,_,o,_=cells(170,251,.05,.55);g=fbm(26,8,5,252,.62);p=ss(.004,.035,e);c=ramp(.48+.5*g+.30*(o-.4),'4a2a1c','85503a','a8745a','c79b80')*(.45+.55*p)[...,None];add('lbark',c,p*.6+o*.35+g*.3,7,.92)
# 26 oak wood: the same grain as fresh wood in another colour
W_=L[2];TINT={'owood':(.66,.55,.45)}
for q in TINT: L.append((q,np.clip(W_[1]*np.array(TINT[q]),0,1),W_[2],W_[3],W_[4]))
# 27 field stones laid in rows, with light mortar between them
def masonry(seed,edges=(0,.13,.24,.38,.50,.62,.76,.87,1)):
    r=np.random.default_rng(seed);X=(xx+.010*fbm(7,7,4,seed+1))%1;Y=(yy+.012*fbm(6,6,4,seed+2))%1;H=np.zeros((N,N));I=np.zeros((N,N));e=np.array(edges);k=0
    for a,b in zip(e[:-1],e[1:]):
        n=r.integers(5,8);W=r.uniform(.7,1.5,n);W=np.cumsum(W/W.sum());o=r.random()
        for i in range(n):
            u0=W[i-1] if i else 0;w=W[i]-u0;cx=(o+u0+w/2)%1;dx=abs((X-cx+.5)%1-.5)-w/2;dy=abs(Y-(a+b)/2)-(b-a)/2;R_=r.uniform(.022,.040);g=.007
            qx,qy=dx+g+R_,dy+g+R_;d=np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-R_;m=ss(.0025,-.0005,d);k+=1
            H=np.where(m>H*0+.001,np.maximum(H,m*(.45+.55*ss(0,-.030,d))),H);I=np.where(d<.003,k,I)
    t=np.random.default_rng(seed+7).random((200,2));return H,t[I.astype(int),0],t[I.astype(int),1]
H,o,o2=masonry(271);g=fbm(9,9,6,275,.65);g2=fbm(40,40,3,276);st=ss(.001,.20,H);c=ramp(.12+.72*o+.45*g+.15*g2,'7d7468','a09584','bdb19b','d6cbb5');w=ss(.55,.95,o2)[...,None];c=c*(1-w)+w*c*np.array([1.06,.96,.84]);c*=(.80+.24*H)[...,None]
c=c*st[...,None]+(1-st[...,None])*ramp(.5+.6*g,'8f8574','b3a893','c8bda6')*(.80);add('masonry',c,H*.9+g*.22+g2*.05,6,.93)
# 28 oak leaves
c,h=scatter(1500,281,leaf,'#141d08',['31511a','3f6322','4c7428','2a4717','5b7f30'],15,24,28,44);add('oleaf',c*(.9+.35*fbm(5,5,4,285))[...,None],h,5,.75)
# 29 lime plaster, a little uneven from the trowel
n=fbm(4,4,6,291,.55);t=fbm(14,6,4,292,.6);add('plaster',ramp(.62+.35*n+.22*t,'d9d2c4','ece6da','f8f4ea'),n*.5+t*.35,3,.95)
# 30 tilled soil: dark crumbs
n=fbm(5,5,6,303,.6);b=ramp(.42+.5*n,'24160d','3d2718','553823');C1,h1,s1=pebbles(3600,301,2,7,['5a3c26','6b4a30','4a301e','7a5638']);C2,h2,s2=pebbles(420,302,7,19,['6b4a30','7d5a3c','5a3c26','8a6644'],2.6,.8);g=fbm(40,40,3,304)
c=b*s1[...,None];m=ss(0,.02,h1)[...,None];c=c*(1-m)+C1*m;c=c*s2[...,None];m=ss(0,.02,h2)[...,None];c=c*(1-m)+C2*m*(1+.5*g)[...,None];c=c*.72+.28*rgb('4a2f1d');add('soil',c,n*.4+np.maximum(h1*.4,h2*(1+.25*g)),8,.95)
# 31 dirt road: packed gravel with small stones
n=fbm(4,4,7,311,.58);f=fbm(90,90,2,313);b=ramp(.46+.75*n+.30*f,'5c4a37','806a50','9d8768','b39c7c');cr,_,_,_=cells(60,314,.09);ck=ss(0,.012,cr)*1.;ck=1-(1-ck)*ss(.0,.2,fbm(3,3,4,315));C1,h1,s1=pebbles(620,316,2,6,['a3937a','8a7a64','b8a88e','7a6a56']);C2,h2,s2=pebbles(70,317,7,17,['a89a84','bcae96','94866f','b09878'],1.8)
c=b*(.72+.28*ck)[...,None]*(.45+.55*s1)[...,None];m=ss(0,.02,h1)[...,None];c=c*(1-m)+C1*m;c=c*s2[...,None];m=ss(0,.02,h2)[...,None];c=c*(1-m)+C2*m;add('road',c,n*.55+f*.05+ck*.10+np.maximum(h1*.25,h2*.6),6,.95)
os.makedirs(OUT,exist_ok=True)
A=np.concatenate([np.concatenate([L[r*4+q][1] for q in range(4)],1) for r in range(8)],0)
NN=np.concatenate([np.concatenate([np.dstack([L[r*4+q][2][...,:2]*.5+.5,L[r*4+q][3]]) for q in range(4)],1) for r in range(8)],0)
Image.fromarray((A*255).astype('uint8')).save(OUT+'/albedo.jpg',quality=88)
Image.fromarray((NN*255).astype('uint8')).save(OUT+'/normal.jpg',quality=90,subsampling=0)
print([l[0] for l in L])
