"""All parts of the woman at the sawmill, before make.py thins them out: O[name] = (material, corners, triangles, texture coordinates)."""
import numpy as np
from body import *
O={}
_t=tube
def tube(path,w,th,out=None,n=48,m=20,lobes=0,amp=0.,**k):
    if n>=100: q=np.linspace(0,n-1,46).round().astype(int);path=np.asarray(path)[q];w=np.asarray(w)[q];return _t(path,w,th,out,n=46,m=6,**k)
    return _t(path,w,th,out,n=max(5,round(n*.2)),m=max(5,min(8,round(m*.36))),**k)
def add(n,mat,V,F,U,dec=1.): O[n]=(mat,V,F,U)
def sd(n,mat,f,lo,hi,v,a,b,scale,dec=.5,ref=A(0,1,0)):
    v*=1 if n[:4]=='hand' else 2.6 if n in('hat','torso') else 2.1
    V,F=mesh(f,lo,hi,v);add(n,mat,V,F,cyl(V,F,A(*a),A(*b),scale,ref),dec)
Zx=((0,0,0),(0,0,1))
V,F=mesh(head,(-.17,-.17,1.22),(.17,.17,1.64),.0030);p=V[F];add('head','face',V,F,np.stack([(p[...,0]+.16)/.32,(p[...,2]-1.31)/.32],-1),.7)
sd('torso','sweater',sweater,(-.15,-.13,.88),(.15,.13,1.34),.005,*Zx,.095,.6)
for i in(0,1):
    a,b,c=SH[i],EL[i],WR[i];lo=np.minimum(np.minimum(a,b),c)-.07;hi=np.maximum(np.maximum(a,b),c)+.07
    V,F=mesh(lambda P:sleeve(P,i),lo,hi,.005);m=V[F].mean(1);d1=cone(m,a,b,0,0);d2=cone(m,b,c,0,0);U1=cyl(V,F,a,b,.095);U2=cyl(V,F,b,c,.095);add(f'sl{i}','sweater',V,F,np.where((d1<d2)[:,None,None],U1,U2),.6)
    sd(f'cuff{i}','rib',lambda P:cuff(P,i),c-.07,c+.07,.0035,c,b,.05)
    j=AN[i];sd(f'turn{i}','denimlight',lambda P:turnup(P,i),j-A(.1,.1,.06),j+A(.1,.1,.1),.004,j,KN[i],.12)
    lo,hi=(j[0]-.13,-.24,-.01),(j[0]+.13,.12,.26);sd(f'boot{i}','leather',lambda P:boot(P,i),lo,hi,.004,(j[0],0,0),(j[0],0,1),.16);sd(f'sole{i}','sole',lambda P:sole(P,i),lo,hi,.0035,(j[0],0,0),(j[0],0,1),.16)
    L=[];c_,s_=np.cos(TO[i]),np.sin(TO[i])                        # laces
    for k in range(5):
        y0=-.028-.012*max(0,2-k)*1.6;z0=.092+.0195*k
        pts=[]
        for x in np.linspace(-.024,.024,9):
            t=np.linspace(-.24,.02,400);q=np.stack([0*t+x,t,0*t+z0-.25*(t+.04)*(k<2)],1);W=np.stack([q[:,0]*c_-q[:,1]*s_+j[0],q[:,0]*s_+q[:,1]*c_+j[1],q[:,2]],1);d=boot(W,i);w=np.where(d<0)[0];pts.append(W[w[0]] if len(w) else W[-1])
        L.append(tube(pts,[.0032]*2,[.0032]*2,out=A(0,-1,.3),n=20,m=8))
    add(f'lace{i}','cream',*join(L))
sd('collar','rib',collar,(-.09,-.08,1.25),(.09,.10,1.34),.0035,*Zx,.05)
V,F=mesh(pants,(-.24,-.14,.11),(.26,.14,1.04),.006);add('pants','denim',V,F,cyl(V,F,*[A(*q) for q in Zx],.12,r=.115),.6)
bb=((-.16,-.15,.97),(.16,.14,1.30));sd('bib','denim',bib,*bb,.004,*Zx,.12);sd('straps','denimlight',straps,*bb,.004,*Zx,.12);sd('pocket','denimlight',pocket,*bb,.0035,*Zx,.12);sd('band','denimlight',band,*bb,.004,*Zx,.12)
V,F=mesh(kerchief,(-.13,-.15,1.15),(.13,.12,1.33),.0035);p=V[F];add('kerchief','plaid',V,F,np.stack([(p[...,0]+p[...,2])/.10,(p[...,2]-p[...,0])/.10],-1),.6)
for n,f,c in(('handR',hR,WR[0]),('handL',hL,WR[1])): sd(n,'skin',f,c-.17,c+.19,.0026,c,c+A(0,0,1),.1,.5)
sd('hat','cream_knit',hat,(-.19,-.17,1.5),(.19,.22,1.70),.005,(0,.012,0),(0,.012,1),.115,.6);sd('brim','cream_rib',brim,(-.19,-.19,1.49),(.19,.21,1.63),.004,(0,.012,0),(0,.012,1),.085,.6)
# pompom
c=A(.008,.050,1.712);L=[]
V,F=mesh(lambda P:ell(P,c,(.046,.046,.043))+.004*np.sin(P[:,0]*170)*np.sin(P[:,1]*170+1)*np.sin(P[:,2]*170+2),c-.06,c+.06,.004);add('pom','pom',V,F,cyl(V,F,c,c+A(0,0,1),.03))
# hair: back of the head
def back(P): return smax(smin(ell(P,(0,.026,1.480),(.146,.136,.135)),ell(P,(0,.070,1.385),(.098,.062,.055)),.05)+.0022*np.sin(P[:,0]*150),-(P[:,1]-.008-.35*np.clip(P[:,2]-1.47,0,1)*-1),.012)
sd('back','hair',back,(-.17,-.03,1.31),(.17,.19,1.62),.004,(0,.03,0),(0,.03,1),.10,.6)
# fringe: locks from the hat rim, parted over her left eye
L=[];lk=lambda pts,w,off:L.append(tube([hp(a,z,o) for (a,z),o in zip(pts,off)],w,[.006,.0085,.0075,.0015],n=40,m=26,lobes=5,amp=.07))
of=[.004,.012,.011,.006]
lk([(16,1.565),(2,1.545),(-20,1.522),(-40,1.492)],[.016,.021,.017,.001],of)
lk([(12,1.565),(-10,1.548),(-34,1.522),(-54,1.482)],[.016,.023,.019,.001],[.007,.016,.015,.008])
lk([(-14,1.565),(-34,1.542),(-54,1.500),(-65,1.445)],[.018,.024,.019,.001],[.005,.015,.015,.009])
lk([(20,1.565),(31,1.545),(46,1.518),(57,1.482)],[.013,.019,.016,.001],[.006,.013,.013,.007])
lk([(26,1.565),(44,1.542),(59,1.500),(66,1.440)],[.015,.022,.018,.001],[.004,.015,.015,.009])
for s in(-1,1):
    lk([(s*62,1.56),(s*73,1.50),(s*77,1.43),(s*70,1.372)],[.018,.022,.016,.001],[.006,.014,.013,.010]);lk([(s*82,1.56),(s*90,1.50),(s*98,1.44),(s*108,1.40)],[.024,.029,.026,.018],[.004,.012,.013,.012])
# braids
add('locks','hair',*join(L))
for s in(-1,1):
    L=[]
    P=CS(np.linspace(0,1,6),[(s*.108,.045,1.425),(s*.128,.018,1.368),(s*.136,-.040,1.312),(s*.122,-.098,1.250),(s*.110,-.128,1.180),(s*.106,-.138,1.105)]);n=170;T=np.linspace(0,1,n);C=P(T);d=nz(np.gradient(C,axis=0))
    outv=nz(CS([0,.4,1],[(s*1,.2,.1),(s*.5,-.8,.5),(s*.15,-1,.1)])(T));outv=nz(outv-d*(outv*d).sum(1)[:,None]);X=np.cross(d,outv);R_=np.interp(T,[0,.15,.6,1],[.0165,.0190,.0165,.0110])
    for k in range(3):
        ph=T*2*np.pi*3.6+k*2*np.pi/3;pt=C+X*(np.sin(ph)*R_*.92)[:,None]+outv*(np.sin(2*ph)*R_*.50)[:,None]
        L.append(tube(pt,R_*.86,R_[::20]*.74,out=None,n=n,m=18,lobes=6,amp=.06))
    e=C[-1];D=d[-1]
    add(f'tie{s}','red',*tube([e-D*.006,e,e+D*.006,e+D*.012],[.0150,.0185,.0185,.0150],[.0150,.0185,.0185,.0150],out=A(0,-1,0),n=16,m=20))
    for k in range(0,9,2): 
        a=k*2.4;o=A(np.cos(a),np.sin(a)*.8,0)*.0085*(k/9)**.5*1.6;L.append(tube([e+D*.004+o*.6,e+D*.026+o*1.5,e+D*.050+o*1.2,e+D*(.070+.006*np.sin(k))+o*.3],[.006,.0085,.006,.0006],[.006,.0085,.006,.0006],out=A(0,-1,0),n=20,m=12))
    add(f'braid{s}','hair',*join(L))
# brass buttons, pencil, ruler
def disc(c,nrm,r,h,m=24):
    nrm=nz(nrm);return tube([c-nrm*h,c,c+nrm*h*.7,c+nrm*h],[r,r,r*.85,r*.02],[r,r,r*.85,r*.02],out=nz(np.cross(nrm,A(.3,.2,1))),n=14,m=m)
def front(x,z,off):
    t=np.linspace(-.2,0,800);q=np.stack([0*t+x,t,0*t+z],1);return q[np.where(torso(q,off)<0)[0][0]]
L=[disc(front(s*.0610,1.150,.0175),A(s*.35,-1,.1),.0105,.004) for s in(-1,1)]+[disc(A(s*.1235,-.035,z),A(s*1,-.55,0),.0075,.004) for s in(-1,1) for z in(1.0,)]
add('brass','brass',*join(L))
pt=front(.020,1.105,.0155);tp=front(.024,1.167,.021);add('pencil','pencil',*tube([pt,tp],[.0042]*2,[.0042]*2,out=A(0,-1,0),n=12,m=7))
q=tp;add('eraser','pink',*tube([q,q+A(.0008,.0003,.009),q+A(.0008,.0003,.0095)],[.0044,.0044,.0005],[.0044,.0044,.0005],out=A(0,-1,0),n=8,m=10))
pt=front(-.015,1.10,.0155);tp=front(-.018,1.158,.020);add('ruler','wood',*tube([pt,tp,tp+A(0,0,.0006)],[.0115,.0115,.001],[.0028,.0028,.001],out=A(0,-1,.05),n=12,m=16))
