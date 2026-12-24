"""The shadow wolf that stalks the player at night, with a skeleton.  python make.py
A body made of blended round shapes is turned into a mesh; fur blades, claws, teeth, ears and eyes are added; every corner is told which bones move it.
Writes web/assets/wolf.bin and wolf.json for web/src/wolf.js. y is up, it faces +z, sizes in metres."""
import numpy as np, json, os
from skimage.measure import marching_cubes
import fast_simplification as fs
A=np.array
def cone(P,a,b,r1,r2):
    a,b=A(a,float),A(b,float); d=b-a; t=np.clip(((P-a)@d)/(d@d),0,1); return np.linalg.norm(P-a-t[...,None]*d,axis=-1)-(r1+(r2-r1)*t)
def ell(P,c,r):
    r=A(r,float); q=(P-A(c,float)); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/r**2,axis=-1); return k0*(k0-1)/np.maximum(k1,1e-6)
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def build(pose):
    hd=A(pose['head'],float); pitch=pose['pitch']; yaw=pose['yaw']
    cp,sp,cy,sy=np.cos(pitch),np.sin(pitch),np.cos(yaw),np.sin(yaw); R=A([[cy,0,sy],[0,1,0],[-sy,0,cy]])@A([[1,0,0],[0,cp,-sp],[0,sp,cp]])
    KH=1.22; H=lambda x,y,z: hd+KH*(R@A([x,y,z],float))            # a place on the head, z along the muzzle
    def f(P):
        d=ell(P,(0,1.04,.28),(.225,.36,.44))
        def add(e,k): nonlocal d; d=smin(d,e,k)
        add(ell(P,(0,1.30,.30),(.13,.17,.32)),.16)                       # hump over the shoulders
        add(cone(P,(0,1.16,.05),(0,1.12,-.42),.165,.115),.14); add(ell(P,(0,1.08,-.62),(.165,.20,.27)),.16)
        for i in range(5):                                                # ribs show through
            z=.30-.13*i
            for s in(-1,1): add(cone(P,(s*.13,1.24-.02*i,z+.03),(s*(.215-.018*i),1.0,z),.022,.026),.03); add(cone(P,(s*(.215-.018*i),1.0,z),(s*.10,.78+.045*i,z+.05),.026,.018),.03)
        for i in range(9): add(ell(P,(0,1.42-.028*i-(.03 if i>5 else 0)-.0*i,.42-.14*i),(.028,.045,.045)),.05)
        n0=A((0,1.24,.50)); n1=H(0,.02,-.10); m=(n0+n1)/2+A((0,.05,0)); add(cone(P,n0,m,.20,.15),.15); add(cone(P,m,n1,.15,.115),.10)
        # head
        Q=(P-hd)@R/KH; h=ell(Q,(0,.01,0),(.115,.105,.155))
        def ha(e,k): nonlocal h; h=smin(h,e,k)
        ha(cone(Q,(0,-.005,.08),(0,-.035,.36),.080,.046),.07); ha(cone(Q,(0,.03,.10),(0,.0,.33),.036,.028),.04); ha(ell(Q,(0,-.016,.385),(.034,.028,.030)),.02)
        for s in(-1,1): ha(cone(Q,(s*.035,.075,.135),(s*.105,.095,.03),.026,.030),.035); ha(ell(Q,(s*.085,-.045,.03),(.05,.06,.09)),.05); h=np.maximum(h,-ell(Q,(s*.072,.045,.150),(.036,.022,.045)))
        op=pose['jaw']; j=cone(Q,(0,-.085,.02),(0,-.09-op,.29),.048,.026); ha(j,.035); d=smin(d,h*KH,.07)
        for L in pose['legs']:
            for (a,b,r1,r2) in zip(L['p'][:-1],L['p'][1:],L['r'][:-1],L['r'][1:]): add(cone(P,a,b,r1,r2),.05 if r1<.09 else .12)
            p=A(L['p'][-1]); add(ell(P,p+A((0,.0,.03)),(.062,.045,.085)),.03)
            for k in(-1.5,-.5,.5,1.5): add(cone(P,p+A((k*.028,.005,.05)),p+A((k*.040,-.015,.135-.012*abs(k))),.022,.019),.015)
        T=pose['tail']
        for i in range(len(T)-1): add(cone(P,T[i],T[i+1],[.062,.055,.045,.03][i],[.055,.045,.03,.012][i]),.05)
        return d
    lo,hi=A((-.46,-.03,-2.0)),A((.46,1.95,1.75)); s=.0135; ax=[np.arange(l,h,s) for l,h in zip(lo,hi)]; D=np.empty([len(a) for a in ax],np.float32)
    for i in range(0,len(ax[0]),8): D[i:i+8]=f(np.stack(np.meshgrid(ax[0][i:i+8],ax[1],ax[2],indexing='ij'),-1))
    v,t,_,_=marching_cubes(D,0,spacing=(s,)*3); v=v+lo; full=(v.astype(np.float32),t[:,::-1].astype(np.uint32))
    def nrm(P,e=.008): return (lambda g:g/np.linalg.norm(g,axis=1,keepdims=True))(np.stack([f(P+e*A(u))-f(P-e*A(u)) for u in np.eye(3)],1))
    out=b''; info={'bones':[[n,-1 if p is None else ID[p],*map(float,c)] for n,p,c in BONES],'eyes':[[round(float(q),4) for q in H(s*.074,.044,.160)-hd] for s in(-1,1)]}
    for name,count,blades in(('near',3400,3000),('far',900,1100)):
        rng=np.random.default_rng(4); far=name=='far'; v,t=fs.simplify(*full,target_count=count); V=[]; I=[]; nv=0
        def put(P,n,kind,along,shade,W,tris):
            nonlocal nv
            k=len(P); a=np.zeros(k,dtype=[('p','<i2',3),('n','i1',3),('k','u1'),('d','u1'),('s','u1'),('b','u1',4),('w','u1',4)]); n=np.broadcast_to(n,(k,3)); W=np.broadcast_to(W,(k,len(BONES)))
            top=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,top,1); w=w/w.sum(1,keepdims=True); w8=np.round(w*255).astype(int); w8[:,0]+=255-w8.sum(1)
            a['p']=np.round(np.asarray(P)*16000); a['n']=np.round(n/np.linalg.norm(n,axis=1,keepdims=True)*127); a['k']=kind; a['d']=np.round(np.asarray(along)*255); a['s']=np.round(np.asarray(shade)*255); a['b']=np.where(w8>0,top,0); a['w']=w8; V.append(a.tobytes()); I.append(np.asarray(tris,int).reshape(-1)+nv); nv+=k
        def one(b): return np.eye(len(BONES))[ID[b]]
        def weigh(P):
            """how much every bone pulls at each place: the bones whose flesh it lies in or next to share it"""
            W=np.zeros((len(P),len(BONES))); near=lambda d:(.014/(np.maximum(d,0)+.014))**4; y,z=P[:,1],P[:,2]; st=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
            for L,nm in zip(pose['legs'],LEG):
                for j,(a,b,r1,r2) in enumerate(zip(L['p'][:-1],L['p'][1:],L['r'][:-1],L['r'][1:])):
                    q=near(cone(P,a,b,r1,r2)); W[:,ID[nm+'abc'[j]]]=q*(st(1.12,.84,y) if j==0 else 1)
                p=A(L['p'][-1]); W[:,ID[nm+'d']]=near(ell(P,p+A((0,0,.06)),(.075,.05,.12)))*3*(y<.12)
            T=pose['tail']
            for i in range(4): W[:,ID[f'tail{i}']]=near(cone(P,T[i],T[i+1],.07-.012*i,.055-.012*i))*st(-.80,-.92,z)
            k=st(-.42,-.12,z); u=st(.02,.32,z); trunk=near(np.minimum(np.minimum(ell(P,(0,1.10,.28),(.24,.40,.46)),cone(P,(0,1.16,.05),(0,1.12,-.42),.18,.13)),ell(P,(0,1.08,-.62),(.18,.21,.28))))*np.where(y<.62,.02,1)
            W[:,ID['hips']]=trunk*(1-k); W[:,ID['spine']]=trunk*k*(1-u); W[:,ID['chest']]=trunk*k*u
            Q=(P-hd)@R/KH; m=(n0+n1)/2+A((0,.05,0)); f=np.clip((P-n0)@(n1-n0)/((n1-n0)@(n1-n0)),-1,2); g=(z>.40)*(y>.95)*1.; W*=(1-g*st(-.15,.35,f))[:,None]; W[:,ID['neck']]+=g*st(-.15,.35,f)*(1-st(.35,.75,f)); W[:,ID['neck2']]+=g*st(.35,.75,f)
            hq=st(-.15,-.03,Q[:,2])*(np.linalg.norm(Q,axis=1)<.62); W*=(1-hq)[:,None]; line=-.052-pose['jaw']*.35*np.clip(Q[:,2]/.29,0,1.2); jw=hq*st(.0,.07,Q[:,2])*st(.006,-.010,Q[:,1]-line); W[:,ID['jaw']]+=jw; W[:,ID['head']]+=hq-jw
            W+=1e-9; return W
        n0=A((0,1.24,.50)); n1=H(0,.02,-.10)
        N=nrm(v); c=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
        if (c*N[t[:,0]]).sum()<0: t=t[:,::-1]; c=-c
        put(v,N,0,np.zeros(len(v)),rng.random(len(v)),weigh(v),t); nb=len(t)
        # fur: bent blades which follow the body backwards. dat = (how far along the blade, kind)
        ar=np.linalg.norm(c,axis=1); M=blades; cz=v[t].mean(1); ar=ar*(1+1.3*np.exp(-((cz[:,2]-.62)/.3)**2)*(cz[:,1]>.7)); pick=rng.choice(len(t),M,p=ar/ar.sum()); u=rng.random((M,2)); u[u.sum(1)>1]=1-u[u.sum(1)>1]; o=v[t[pick,0]]+u[:,:1]*(v[t[pick,1]]-v[t[pick,0]])+u[:,1:]*(v[t[pick,2]]-v[t[pick,0]]); on=nrm(o); nf=0; OW=weigh(o)
        ha=(o-hd)@R/KH
        for p,n,q,ow in zip(o,on,ha,OW):
            x,y,z=p; onhead=np.linalg.norm(q)<.6 and q[2]>-.14 and abs(q[0])<.2 and abs(q[1])<.25
            if onhead:
                if q[2]>.125 or (abs(q[0])>.04 and q[1]>.0 and q[2]>.06): continue
                L=.045+.07*np.clip((.10-q[2])/.2,0,1)+(.07*rng.random() if q[1]<-.01 and q[2]<.08 else 0); fl=R@A((n@R[:,0]*.7,-.25 if q[1]<0 else .1,-1.)); w=.012
            elif y<.62:                                                    # legs: feathering behind, ragged
                if y<.12 or n[2]>.1 or rng.random()<.35: continue
                L=.05+.10*rng.random(); fl=A((0,-.5,-1.)); w=.013
            elif z<-.92: L=.13+.17*rng.random(); fl=A((0,-.45,-1.)); w=.02   # tail
            else:
                top=max(0,n[1]); mane=np.exp(-((z-.42)/.36)**2); L=.05+.05*rng.random()+top**2*(.10+.24*mane)*(.5+.8*rng.random())+.14*mane*rng.random()+(.12*rng.random() if n[1]<-.5 and z>-.3 else 0)
                fl=A((0,-.35+top*.55*mane+(-.8 if n[1]<-.5 else 0),-1.)); w=.016+.010*mane
            L=min(L,.27); fl=fl/np.linalg.norm(fl); d1=n*.55+fl+rng.normal(0,.16,3); d1/=np.linalg.norm(d1); d2=n*.10+fl*1.1+A((0,-.15,0))+rng.normal(0,.20,3); d2/=np.linalg.norm(d2)
            sd=np.cross(d1,n+rng.normal(0,.35,3)); sd/=np.linalg.norm(sd)+1e-9; b=p-n*.012; m=b+d1*L*.5; e=m+d2*L*.6; nn=n*.8+rng.normal(0,.22,3); nn/=np.linalg.norm(nn)
            w*=2.4 if far else 1.55; shade=rng.random()          # fewer blades than in the drawing, so each is wider
            if far: put([b-sd*w,b+sd*w,e],nn,1,[0,0,1],shade,ow,[0,1,2]); nf+=1
            else: put([b-sd*w,b+sd*w,m-sd*w*.7,m+sd*w*.7,e],nn,1,[0,0,.5,.5,1],shade,ow,[0,1,2,2,1,3,2,3,4]); nf+=3
        def spike(a,m,e,r,k,bone,sides=5):                                       # a bent, pointed cone
            a,m,e=A(a,float),A(m,float),A(e,float); w=e-a; x=np.cross(w,(0,.3,1.) if abs(w[2])<.9*np.linalg.norm(w) else (1,0,0)); x/=np.linalg.norm(x); y=np.cross(w,x); y/=np.linalg.norm(y); an=np.arange(sides+1)/sides*2*np.pi; C=np.cos(an)[:,None]*x+np.sin(an)[:,None]*y
            C=C[:sides]; k2=[(i,(i+1)%sides) for i in range(sides)]; put(np.concatenate([a+C*r,m+C*r*.65,[e]]),np.concatenate([C,C,[w/np.linalg.norm(w)]]),k,np.zeros(2*sides+1),.5,one(bone),[x for i,j in k2 for x in(i,j,sides+i,sides+i,j,sides+j,sides+i,sides+j,2*sides)])
        for L,nm in zip(pose['legs'],LEG):
            if far: break
            p=A(L['p'][-1])
            for k in(-1.5,-.5,.5,1.5): q=p+A((k*.040,-.012,.145-.012*abs(k))); spike(q,q+A((k*.004,.012,.045)),q+A((k*.008,-.028,.095)),.0125,2,nm+'d')
        op=pose['jaw']
        for s in(-1,1):
            for i in range(0 if far else 9):
                z=.355-.030*i; big=i==1; l=.075 if big else .026+.010*(i%2); xx=s*(.026+.0045*i); spike(H(xx,-.055-.003*i*0,z),H(xx*1.05,-.055-l*.5,z+.003),H(xx*.95,-.058-l,z-.012),.011 if big else .0085,3,'head',4)
            for i in range(0 if far else 8):
                z=.285-.030*i; big=i==0; l=.060 if big else .024; g=op*(z-.02)/.27; xx=s*(.018+.0040*i); spike(H(xx,-.075-g,z),H(xx*1.1,-.075-g+l*.5,z+.006),H(xx,-.072-g+l,z-.004),.010 if big else .0075,3,'jaw',4)
            # ears: long and torn, laid back
            b0,b1,b2=(s*.022,.080,.015),(s*.122,.030,.0),(s*.070,.050,-.09); tip=(s*.128,.265,-.085); t2=(s*.158,.150,-.050)
            f3=lambda *P:[H(*q) for q in P]
            for F in([b0,b1,t2],[b0,t2,tip],[b1,b2,t2],[t2,b2,tip],[b2,b0,tip]):
                q=f3(*F); n=np.cross(q[1]-q[0],q[2]-q[0]); n/=np.linalg.norm(n); ce=H(s*.085,.12,-.03); n=n if n@(sum(q)/3-ce)>0 else -n; put(q,n,4,[0]*3,.5,one('head'),[0,1,2])
            # eyes: slanted slits
            E=[(s*.048,.030,.158),(s*.066,.049,.150),(s*.096,.056,.118),(s*.088,.035,.138),(s*.066,.026,.157)]; q=[H(*e)+R@A((s*.006,.002,.012)) for e in E]
            put(q,R@A((s*.5,0,.85)),5,[0]*5,.5,one('head'),[0,1,2,0,2,3,0,3,4])
        vb=b''.join(V); vb+=b'\0'*(-len(vb)%4); ix=np.concatenate(I); assert nv<65536; ib=ix.astype('<u2').tobytes(); ib+=b'\0'*(-len(ib)%4); info[name]=[len(out),nv,len(out)+len(vb),len(ix)]; out+=vb+ib; print(name,'triangles',len(ix)//3,'corners',nv,'body',nb,'fur',nf)
    D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../web/assets/'); open(D+'wolf.bin','wb').write(out); json.dump(info,open(D+'wolf.json','w')); print(len(out)//1024,'kB')
fr=lambda s,x,sh,el,wr,pw:{'p':[(s*.14,*sh),(s*x,*el),(s*x,*wr),(s*x*.98,*pw)],'r':[.115,.062,.042,.040]}
hn=lambda s,x,hp,kn,hk,mt:{'p':[(s*.10,*hp),(s*x,*kn),(s*x*.95,*hk),(s*x*.95,*mt)],'r':[.135,.078,.036,.038]}
# it is modelled standing square; the game bends it from there
REST={'head':(0,1.30,.98),'pitch':.10,'yaw':0.0,'jaw':.085,'tail':[(0,1.10,-.82),(0,.92,-1.08),(0,.70,-1.32),(0,.56,-1.58),(0,.52,-1.82)],
 'legs':[f(s,.18,*p) for f,p in((fr,((1.13,.34),(.76,.20),(.38,.32),(.045,.36))),(hn,((1.06,-.61),(.74,-.42),(.42,-.88),(.045,-.80)))) for s in(-1,1)]}
LEG=['FR','FL','HR','HL']
BONES=[('hips',None,(0,1.08,-.62)),('spine','hips',(0,1.14,-.26)),('chest','spine',(0,1.16,.16)),('neck','chest',(0,1.22,.48)),('neck2','neck',(0,1.32,.70)),('head','neck2',REST['head']),('jaw','head',(0,1.21,1.02))]
for L,nm in zip(REST['legs'],LEG): BONES+=[(nm+'abcd'[i],('chest' if nm[0]=='F' else 'hips') if i==0 else nm+'abcd'[i-1],p) for i,p in enumerate(L['p'])]
BONES+=[(f'tail{i}','hips' if i==0 else f'tail{i-1}',REST['tail'][i]) for i in range(4)]
ID={b[0]:i for i,b in enumerate(BONES)}
if __name__=='__main__': build(REST)
