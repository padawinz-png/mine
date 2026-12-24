"""Shapes: distance fields for body and clothes, swept tubes for hair. Metres, Z up, she faces -Y."""
import numpy as np
from skimage.measure import marching_cubes
from scipy.interpolate import PchipInterpolator as PI, CubicSpline as CS
A=lambda *v:np.array(v,float);nz=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def smin(a,b,k): h=np.maximum(k-abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def cone(P,a,b,ra,rb): d=b-a;t=np.clip((P-a)@d/(d@d),0,1);return np.linalg.norm(P-a-t[:,None]*d,axis=1)-(ra+(rb-ra)*t)
def ell(P,c,r): q=(P-A(*c))/A(*r);k=np.linalg.norm(q,axis=1);g=np.linalg.norm(q/A(*r),axis=1);return k*(k-1)/(g+1e-9)
def mesh(f,lo,hi,v):
    ax=[np.arange(lo[i],hi[i]+v,v) for i in range(3)];G=np.stack(np.meshgrid(*ax,indexing='ij'),-1);d=f(G.reshape(-1,3)).reshape(G.shape[:3])
    V,F,_,_=marching_cubes(d.astype('f4'),0,spacing=(v,)*3);V=V+A(*lo)
    q=V[F];n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);c=q.mean(1);e=.4*v;s=(f(c+nz(n)*e)-f(c-nz(n)*e)).sum()
    return V,(F if s>0 else F[:,::-1])
def cyl(V,F,a,b,scale,ref=A(0,1,0),r=None):
    """cylindrical uv round the line a-b, unwrapped per face"""
    d=nz(b-a);x=nz(np.cross(ref,d));y=np.cross(d,x);q=V-a;an=np.arctan2(q@x,q@y)/(2*np.pi);r=r or np.median(np.hypot(q@x,q@y));n=max(1,round(2*np.pi*r/scale))
    u=an[F];u=np.where(u-u[:,:1]>.5,u-1,np.where(u-u[:,:1]<-.5,u+1,u));return np.stack([u*n,(q@d)[F]/scale],-1)
# ---------- head
def skull(P): return ell(P,(0,.008,1.492),(.136,.140,.137))
def head(P):
    d=smin(skull(P),ell(P,(0,-.026,1.415),(.098,.099,.082)),.07)
    for s in(-1,1): d=smin(d,ell(P,(s*.061,-.070,1.414),(.042,.044,.036)),.045)         # cheeks
    d=smin(d,ell(P,(0,-.098,1.352),(.030,.026,.020)),.045)                               # chin
    for s in(-1,1): d=smax(d,-ell(P,(s*.056,-.158,1.468),(.040,.026,.034)),.03)            # soft eye sockets
    for s in(-1,1): d=smin(d,ell(P,(s*.054,-.090,1.460),(.036,.036,.036)),.012)
    d=smin(d,cone(P,A(0,-.120,1.452),A(0,-.139,1.4265),.007,.0105),.022)                  # button nose
    for s in(-1,1): d=smin(d,ell(P,(s*.0095,-.131,1.4225),(.0075,.009,.0065)),.008)
    d=smin(d,ell(P,(0,-.119,1.384),(.024,.012,.011)),.02)
    d=smin(d,cone(P,A(0,.025,1.38),A(0,.018,1.24),.046,.050),.04)
    for s in(-1,1): d=smin(d,smax(ell(P,(s*.139,.010,1.450),(.014,.024,.034)),-ell(P,(s*.153,-.002,1.452),(.010,.013,.022)),.006),.012)
    return d
def hp(az,z,off=0.,f=head):
    """point on the head at azimuth az (degrees, 0 = front, + = her left) and height z"""
    a=np.radians(az);D=A(np.sin(a),-np.cos(a),0);o=A(0,0,z);t=np.linspace(0,.25,500);d=f(o+t[:,None]*D)-off;i=np.where(d<0)[0]
    return o+D*(t[i[-1]] if len(i) else .02)
# ---------- torso
ZT=[.80,.92,1.0,1.10,1.17,1.225,1.262,1.30,1.34]
Ta=PI(ZT,[.13,.118,.108,.119,.127,.122,.085,.050,.046]);Tb=PI(ZT,[.09,.086,.080,.092,.098,.084,.066,.050,.046]);Ty=PI(ZT,[0,0,0,-.008,-.010,0,.010,.016,.02])
def torso(P,o=0.): z=np.clip(P[:,2],.80,1.34);a,b=Ta(z)+o,Tb(z)+o;return (np.hypot(P[:,0]/a,(P[:,1]-Ty(z))/b)-1)*np.minimum(a,b)*.92
# she is modelled standing straight with her arms OUT degrees from her sides and the elbows bent by BEND; web/src/npc.js bends her from there
OUT,BEND=np.radians(44),np.radians(10);LU,LF=.205,.201;SH=[A(-.112,.004,1.218),A(.112,.004,1.218)]
UD=[A(s*np.sin(OUT),0,-np.cos(OUT)) for s in(-1,1)];FD=[A(s*np.sin(OUT)*np.cos(BEND),-np.sin(BEND),-np.cos(OUT)*np.cos(BEND)) for s in(-1,1)]
EL=[SH[i]+LU*UD[i] for i in(0,1)];WR=[EL[i]+LF*FD[i] for i in(0,1)]
def arm(P,i): return smin(cone(P,SH[i],EL[i],.050,.046),cone(P,EL[i],WR[i]+(EL[i]-WR[i])*.24,.047,.037),.025)
def fold(P,k,a): return a*np.sin(P@A(*k)+1.7*np.sin(P@A(23,31,17)))
def sweater(P): return smax(torso(P),.9-P[:,2],.01)+0
def sleeve(P,i): return arm(P,i)+fold(P,(60,20,95),.0016)
def cuff(P,i): a,b=WR[i],EL[i];d=nz(b-a);return smin(cone(P,a+d*.004,a+d*.040,.0345,.0375),cone(P,a+d*.014,a+d*.034,.0375,.0395),.01)
def collar(P): q=P-A(0,.014,1.292);q=q-q[:,1:2]*A(0,0,.22);return np.hypot(np.hypot(q[:,0]/1.0,q[:,1])-.053,q[:,2]*.75)-.016
# ---------- dungarees
Pa=PI([.70,.80,.86,.93,1.0,1.03],[.140,.158,.157,.138,.119,.118]);Pb=PI([.70,.80,.86,.93,1.0,1.03],[.076,.094,.106,.101,.092,.091])
HP=[A(-.078,0,.80),A(.078,0,.80)];KN=[A(-.094,-.014,.46),A(.094,-.014,.46)];AN=[A(-.106,.008,.13),A(.106,.008,.13)]
def legf(P,i):
    z=P[:,2];x=P[:,0]-(KN[i][0]);r=0
    for z0,a,k in((.475,.0050,.5),(.435,.0042,-.6),(.255,.0050,.45),(.222,.0055,-.4),(.70,.0035,.9),(.33,.003,-.8)): r=r-a*np.exp(-((z-z0-k*x*(1 if i else -1)-.25*P[:,1]*k)/.013)**2)
    return r
def pants(P):
    z=np.clip(P[:,2],.70,1.03);a,b=Pa(z),Pb(z);d=smax(smax((np.hypot(P[:,0]/a,P[:,1]/b)-1)*b*.92,P[:,2]-1.018,.008),.755-P[:,2],.06);L=[]
    for i in(0,1): L.append(smin(cone(P,HP[i],KN[i],.083,.066),cone(P,KN[i],AN[i]+A(0,0,.04),.066,.064),.03)+legf(P,i))
    return smin(d,np.minimum(*L),.03)
def shell(P,o,reg,k=.006): return smax(torso(P,o),reg,k)
def bib(P):
    x,y,z=np.abs(P[:,0]),P[:,1],P[:,2];fr=np.maximum.reduce([y+.02,x-(.105-.30*np.clip(z-1.0,0,1)),z-1.165,.99-z]);bk=np.maximum.reduce([.02-y,x-(.118-.85*np.clip(z-1.0,0,1)),z-1.09,.99-z]);return shell(P,.013,np.minimum(fr,bk))
def straps(P):
    x,y,z=np.abs(P[:,0]),P[:,1],P[:,2];xc=np.where(y<.0,.060+.10*np.clip(z-1.15,0,.1),.070-.32*np.clip(1.235-z,0,.2));return shell(P,.0175,np.maximum(np.abs(x-xc)-.0145,1.075-z)*.9,.005)
def pocket(P): x,y,z=np.abs(P[:,0]),P[:,1],P[:,2];return shell(P,.0185,np.maximum.reduce([y+.02,x-.043,z-1.128,1.052-z+np.clip(x-.02,0,1)*.5]),.004)
def band(P): z=P[:,2];a,b=Pa(z.clip(.9,1.03))+.005,Pb(z.clip(.9,1.03))+.005;return smax((np.hypot(P[:,0]/a,P[:,1]/b)-1)*b*.92,abs(z-1.0)-.017,.008)
def turnup(P,i): d=nz(KN[i]-AN[i]);a=AN[i]+A(0,0,.012);return smax(cone(P,a-d*.1,a+d*.2,.0715,.0745),abs((P-a)@d-.022)-.024,.012)
def kerchief(P):
    x,y,z=np.abs(P[:,0]),P[:,1],P[:,2];tri=np.maximum(y+.0,(x*1.0-(z-1.178)*1.0)*.7);a=shell(P,.023+.003*np.sin(P[:,0]*110+1),np.maximum(tri,z-1.285),.006)
    q=P-A(0,.010,1.276);q=q-q[:,1:2]*A(0,0,.32);return smin(a,np.hypot(np.hypot(q[:,0]*.93,q[:,1])-.066,q[:,2]*.8)-.0155-.0025*np.sin(np.arctan2(q[:,0],q[:,1])*9+q[:,2]*130),.012)
# ---------- boots
TO=[-.16,.16]
def bl(P,i): c,s=np.cos(TO[i]),np.sin(TO[i]);q=P-A(AN[i][0],AN[i][1],0);return np.stack([q[:,0]*c+q[:,1]*s,-q[:,0]*s+q[:,1]*c,q[:,2]],1)
def boot(P,i):
    q=bl(P,i);d=cone(q,A(0,.010,.19),A(0,.012,.075),.052,.050);d=smin(d,cone(q,A(0,.012,.055),A(0,-.105,.050),.046,.049),.05);d=smin(d,ell(q,(0,-.115,.058),(.053,.062,.046)),.03);return smax(d,.022-q[:,2],.006)
def sole(P,i): q=bl(P,i);w=.050+.008*np.clip((-q[:,1]-.02)/.09,0,1);w=np.where(q[:,1]>-.02,.048,w);t=np.clip(q[:,1],-.120,.018);d=np.hypot(q[:,0],q[:,1]-t)-w;h=np.where((q[:,1]>-.065)&(q[:,1]<-.03),.008,0);return smax(d,abs(q[:,2]-.0155-h/2)-(.0155-h/2),.005)
# ---------- hands. local frame: x thumb side, y fingers, z back of the hand
def hand(P,o,Y,B,side,curl,spread):
    Y=nz(Y);B=nz(B-Y*(B@Y));Xa=np.cross(Y,B)*side;q=np.stack([(P-o)@Xa,(P-o)@Y,(P-o)@B],1)
    d=cone(q,A(0,-.03,0),A(0,.012,0),.0235,.0235)
    for k,x in enumerate((.020,.007,-.007,-.019)): d=smin(d,cone(q,A(x*.6,.012,0),A(x*1.1,.060,.001),.0165,.0135),.014)
    ds=None
    for k,(x,l) in enumerate(((.0245,.054),(.0083,.060),(-.0083,.056),(-.0240,.045))):
        p=A(x,.062-.004*(k==3)-.002*(k==0),.001);an=spread*(x/.0235);c=0
        for j,(L,r0,r1) in enumerate(((.46,.0100,.0094),(.31,.0094,.0088),(.23,.0088,.0074))):
            c+=curl*(1,1.1,.8)[j];e=p+l*1.25*L*A(np.sin(an)*np.cos(c),np.cos(an)*np.cos(c),-np.sin(c));t=cone(q,p,e,r0,r1);d2=t if j==0 else smin(d2,t,.003);p=e
        ds=d2 if ds is None else smin(ds,d2,.0012)
    d=smin(d,ds,.008);t=[A(.012,.010,-.004),A(.036,.030,-.010),A(.056,.050,-.010),A(.070,.070,-.007)] if curl<.3 else [A(.013,.014,-.006),A(.034,.034,-.010),A(.046,.052,-.013),A(.052,.068,-.015)]
    th=smin(smin(cone(q,t[0],t[1],.0165,.0125),cone(q,t[1],t[2],.0125,.0112),.006),cone(q,t[2],t[3],.0112,.0092),.004);return smin(d,th,.012)
HB=[A(s*np.cos(OUT),0,np.sin(OUT)) for s in(-1,1)]          # back of the hand
hR=lambda P:hand(P,WR[0]+FD[0]*.012,FD[0],HB[0],-1,.07,.13)
hL=lambda P:hand(P,WR[1]+FD[1]*.012,FD[1],HB[1],1,.07,.13)
# ---------- hat
TI=lambda P:P[:,2]+.20*P[:,1]+.05*P[:,0]                    # tilt: lower at the back
def hat(P): return smax(smin(ell(P,(0,.012,1.500),(.152,.156,.152)),ell(P,(.006,.040,1.590),(.098,.100,.092)),.07)+.0016*np.sin(np.arctan2(P[:,0],P[:,1])*9+P[:,2]*20),1.545-TI(P),.008)
def brim(P): d=ell(P,(0,.012,1.500),(.167,.171,.170));return smax(d,abs(TI(P)-1.557)-.026,.022)
# ---------- swept tubes
def tube(path,w,th,out=None,n=48,m=20,lobes=0,amp=0.,tw=0,scale=.10):
    path=np.asarray(path,float);t=np.linspace(0,1,len(path));T=np.linspace(0,1,n);C=CS(t,path)(T) if len(path)<n else path
    n=len(C);T=np.linspace(0,1,n);w=np.interp(T,np.linspace(0,1,len(w)),w) if len(w)<9 else w;w=np.asarray(w);th=np.interp(T,np.linspace(0,1,len(th)),th)
    d=nz(np.gradient(C,axis=0));O=nz(C-A(0,.01,1.47)) if out is None else np.broadcast_to(out,C.shape);O=nz(O-d*(O*d).sum(1)[:,None]);Sx=np.cross(d,O);a=np.linspace(0,2*np.pi,m+1);r=1+amp*np.cos(lobes*a)
    V=C[:,None]+Sx[:,None]*(np.cos(a)*r)[None,:,None]*w[:,None,None]+O[:,None]*(np.sin(a)*r)[None,:,None]*th[:,None,None]
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]/scale;UV=np.stack(np.broadcast_arrays(a[None]/(2*np.pi)*max(1,round(6*w.max()/scale)),s[:,None]),-1)
    I=np.arange(n*(m+1)).reshape(n,m+1);q=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4);F=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
    return V.reshape(-1,3),F,UV.reshape(-1,2)[F]
def join(L): 
    o=0;V=[];F=[];U=[]
    for v,f,u in L: V.append(v);F.append(f+o);U.append(u);o+=len(v)
    return np.concatenate(V),np.concatenate(F),np.concatenate(U)
