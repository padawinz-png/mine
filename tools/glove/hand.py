"""A right hand modelled as a distance field, in two poses: a fist round a handle, and (POSE=open) a palm lying on a log.
x = away from the handle on the right, y = forward, z = along the handle."""
import numpy as np, sys, json, struct
from skimage.measure import marching_cubes
O=np.array([.33,-.215,-.72]);B=np.array([[.951930557,.282556507,-.118279477],[0,-.386138130,-.922441017],[-.306313902,.878099799,-.367576689]])
nz=lambda v:np.asarray(v,float)/np.linalg.norm(v)
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def cone(P,a,b,ra,rb):
    a=np.asarray(a,float);b=np.asarray(b,float);d=b-a;t=np.clip(((P-a)@d)/(d@d),0,1);return np.linalg.norm(P-a-t[:,None]*d,axis=1)-(ra+(rb-ra)*t),t
cy=lambda ang,rad,z:np.array([rad*np.cos(np.radians(ang)),rad*np.sin(np.radians(ang)),z])
_c,_s=np.cos(np.radians(-42)),np.sin(np.radians(-42));RZ=np.array([[_c,-_s,0],[_s,_c,0],[0,0,1.]])      # turns the whole fist round the handle
F=nz([.34,-.66,-.67])                              # wrist to elbow
MD=nz(RZ@[.24,-.88,-.40])                          # knuckles to wrist
Z=[.0300,.0060,-.0180,-.0410];RF=[.0118,.0122,.0117,.0105]
FING=[]
for i in range(4):
    s=[.97,1.03,1.0,.90][i];z=Z[i];q=.5+.5*s
    FING.append([RZ@cy(-20,.0520,z),RZ@cy(54,.0505*q,z-.001),RZ@cy(126,.0410*q,z-.002),RZ@cy(200,.0340,z-.0035)])
WR=RZ@np.array([.062,-.092,-.036])
WD=nz(np.array([0,0,1.])-F*F[2]);TD=np.cross(WD,F);TD*=np.sign(TD[0])     # across the wrist, and out of the back of the hand
TH=[RZ@np.array(q) for q in ([.050,-.074,-.002],[.026,-.050,.030],[-.008,-.039,.047],[-.034,-.017,.050])]
BK=nz(np.cross(MD,[0,0,1.]));BK*=np.sign(BK[0])                          # normal of the back of the hand
import os
if os.environ.get('POSE')=='open':
    FING=[[cy(a*k,q,z*(1+.10*n)) for n,(a,q) in enumerate([(0,.1795),(15.5,.1775),(26,.1745),(34.5,.1715)])] for z,k in zip([.034,.0105,-.0135,-.0365],[.96,1.03,1.,.88])]
    MD=nz([.02,-1,-.10]);BK=nz(np.cross(MD,[0,0,1.]));BK*=np.sign(BK[0]);WR=np.array([.171,-.093,-.012]);F=nz([-.10,-.97,-.22])
    WD=nz(np.array([0,0,1.])-F*F[2]);TD=np.cross(WD,F);TD*=np.sign(TD[0]);TH=[np.array(q) for q in ([.174,-.070,.012],[.177,-.040,.043],[.1785,-.010,.060],[.1760,.018,.068])]
    LO_HI=((.120,-.215,-.095),(.225,.135,.115))
class Hand:
    """distance field of a right hand round the handle; g = glove thickness, fat = extra finger width, mit = merge fingers"""
    def __init__(s,P,g=0,fat=0,mit=0,bare=False):
        s.P=P;fs=[];s.fp=np.zeros(len(P));best=np.full(len(P),9.);s.fi=np.zeros(len(P),int)
        for i,J in enumerate(FING):
            r=RF[i]+g+fat;d=None
            for k,(ra,rb) in enumerate([(1.12,1.0),(1.03,.95),(.95,.80)]):
                q,t=cone(P,J[k],J[k+1],r*ra,r*rb);m=q<best;best=np.where(m,q,best);s.fp=np.where(m,k+t,s.fp);s.fi=np.where(m,i,s.fi);d=q if d is None else smin(d,q,.005)
            for k in (1,2): d=smin(d,np.linalg.norm(P-J[k]*1.012,axis=1)-r*[0,1.05,.97][k],.004)
            fs.append(d)
        f=fs[0]
        for d in fs[1:]: f=smin(f,d,.0022 if not mit else mit)
        s.fing=f;m=None
        for i,J in enumerate(FING):
            e=WR+WD*(.021-.014*i);q,_=cone(P,J[0],e,RF[i]*1.10+g,.0150+g);m=q if m is None else smin(m,q,.012)
            q,_=cone(P,J[0]-BK*.013,e-BK*.010,.0125+g,.0165+g);m=smin(m,q,.012)
        for i,J in enumerate(FING): m=smin(m,np.linalg.norm(P-J[0]-BK*.0015,axis=1)-(RF[i]*1.13+g),.006)
        s.meta=m;r=.0125+g+fat*.8
        t=None
        for k,(ra,rb) in enumerate([(1.62,1.32),(1.22,1.05),(1.06,.84)]):
            q,u=cone(P,TH[k],TH[k+1],r*ra,r*rb);t=q if t is None else smin(t,q,.006)
            if k==0: s.tp=u;tb=q
            else: s.tp=np.where(q<tb,k+u,s.tp);tb=np.minimum(tb,q)
        s.thumb=t
        w=None
        for c in (-1,1): q,_=cone(P,WR+WD*.010*c-F*.004,WR+WD*.010*c+F*.09,.0195+g,.0215+g);w=q if w is None else smin(w,q,.02)
        s.wrist=w;h=smin(smin(m,w,.022),t,.013);s.palm=h;s.d=smin(h,f,.007 if not mit else .012)
        s.s=(P-WR)@F                                  # distance along the forearm
        s.md=(P-FING[1][0])@MD                          # distance from the knuckles towards the wrist
        s.bk=(P-FING[1][0])@BK
def grid(lo,hi,v):
    ax=[np.arange(lo[i],hi[i]+v,v) for i in range(3)];G=np.stack(np.meshgrid(*ax,indexing='ij'),-1);return G.reshape(-1,3),G.shape[:3],np.array(lo)
LO,HI=globals().get('LO_HI') or ((-.085,-.205,-.150),(.135,.078,.092))
def mesh(d,shape,lo,v):
    d=d.reshape(shape)
    if d.min()>0 or d.max()<0: return np.zeros((0,3)),np.zeros((0,3),int),np.zeros((0,3))
    V,Fc,N,_=marching_cubes(d.astype('f4'),0,spacing=(v,)*3,gradient_direction='ascent');V=V+lo
    g=np.stack(np.gradient(d,v),-1);q=(V-lo)/v;i=np.clip(q.astype(int),0,np.array(shape)-2);t=q-i;n=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): n=n+g[i[:,0]+a,i[:,1]+b,i[:,2]+c]*((t[:,0] if a else 1-t[:,0])*(t[:,1] if b else 1-t[:,1])*(t[:,2] if c else 1-t[:,2]))[:,None]
    n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    e=np.cross(V[Fc[:,1]]-V[Fc[:,0]],V[Fc[:,2]]-V[Fc[:,0]]);bad=(e*n[Fc].mean(1)).sum(1)<0;Fc=Fc.copy();Fc[bad]=Fc[bad][:,::-1];return V,Fc,n
class Out:
    def __init__(s): s.parts=[]
    def add(s,V,Fc,N,col,layer,scale=9,uv='box',flat=False,tint=1.,dark=None):
        if not len(Fc): return
        q=V[Fc];fn=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);fn/=np.linalg.norm(fn,axis=1)[:,None]+1e-12
        n=np.repeat(fn[:,None],3,1) if flat else N[Fc]
        if uv=='box':
            A=np.stack([BK,MD,np.cross(BK,MD)],1);L=q@A;k=np.abs(fn@A).argmax(1);T=np.zeros(q.shape[:2]+(2,))
            for a in range(3):
                o=[i for i in range(3) if i!=a];T[k==a]=L[k==a][:,:,o]*scale
        elif uv=='cyl':       # around and along the forearm
            r=q-WR;an=np.arctan2(r@TD,r@WD);an=np.where(np.abs(an-an[:,:1])>np.pi,an-np.sign(an-an[:,:1])*2*np.pi,an);T=np.stack([an/(2*np.pi)*max(1,round(scale*.22)),(r@F)*scale],-1)
        p=q@B+O;n=n@B
        t=np.full(q.shape[:2],tint) if dark is None else dark[Fc]*tint
        s.parts.append(dict(p=p.reshape(-1,3),n=n.reshape(-1,3),u=T.reshape(-1,2),t=t.reshape(-1),col=col,layer=layer))
    def save(s,f):
        h=[];b=b''
        for q in s.parts: h.append(dict(n=len(q['p']),col=q['col'],layer=q['layer']));b+=np.concatenate([q['p'],q['n'],q['u'],q['t'][:,None]],1).astype('<f4').tobytes()
        j=json.dumps(h).encode();j+=b' '*(-len(j)%4);open(f,'wb').write(struct.pack('<I',len(j))+j+b);print(f,sum(q['n'] for q in h)//3,'tris',len(h),'parts')
def loft(prof,seg=40,fold=None,ell=(1.16,.92),c0=WR):
    """surface round the forearm from (s, radius) pairs; returns V,F,N"""
    ph=np.linspace(0,2*np.pi,seg,endpoint=False);V=[]
    for i,(a,r) in enumerate(prof):
        rr=r*np.ones(seg)
        if fold is not None: rr=rr+fold(a,ph)
        V.append(c0+F*a+(rr*np.cos(ph)*ell[0])[:,None]*WD+(rr*np.sin(ph)*ell[1])[:,None]*TD)
    n=len(prof);V=np.concatenate(V);Fc=[]
    for i in range(n-1):
        for j in range(seg): a,b,c,d=i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j;Fc+=[[a,b,c],[a,c,d]]
    Fc=np.array(Fc);e=np.cross(V[Fc[:,1]]-V[Fc[:,0]],V[Fc[:,2]]-V[Fc[:,0]])
    m=V[Fc].mean(1);ax=c0+np.outer((m-c0)@F,F)
    if ((m-ax)*e).sum()<0: Fc=Fc[:,::-1];e=-e
    N=np.zeros_like(V)
    for k in range(3): np.add.at(N,Fc[:,k],e)
    N/=np.linalg.norm(N,axis=1)[:,None]+1e-12;return V,Fc,N
def smooth_prof(P,n=30):
    P=np.array(P,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T)+1e-6)];u=np.linspace(0,t[-1],n);return np.stack([np.interp(u,t,P[:,0]),np.interp(u,t,P[:,1])],1)
def sleeve(o,s0,r0=.034,r1=.052,col=(1,1,1),layer=12,end=.42):
    s=np.linspace(s0,end,46);r=r0+(r1-r0)*np.clip((s-s0)/.22,0,1)**.8
    fold=lambda a,ph:.0022*np.sin(a*95+1.6*np.sin(ph+a*9))*min(1,(a-s0)*30)+.0012*np.sin(a*170+2*np.cos(ph*2))*min(1,(a-s0)*30)
    V,Fc,N=loft([(s0+.004,r0-.006),(s0,r0-.002)]+list(zip(s,r)),48,fold);o.add(V,Fc,N,col,layer,4.6,'cyl')
