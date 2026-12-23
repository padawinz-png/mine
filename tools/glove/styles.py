"""The ten glove studies; the game uses s2, the black mechanic glove."""
from hand import *
from scipy.ndimage import map_coordinates
v=.0015;P,sh,lo=grid(LO,HI,v)
def noise(P,f,seed):
    r=np.random.default_rng(seed).random((24,24,24));return map_coordinates(r,(P*f%24).T,order=1,mode='wrap')*2-1
def part(o,d,col,layer,scale=9,**k): o.add(*mesh(d,sh,lo,v),col,layer,scale,**k)
def piece(h,th,reg,k=.0012): return smax(h.d-th,reg,k)       # a layer th thick lying on the hand inside a region
def at(h,V,q):                                    # sample a grid field at points
    return map_coordinates(q.reshape(sh),((V-np.array(lo))/v).T,order=1,mode='nearest')
def onto(h,pts,off=0.):
    """drops points onto the surface of the hand"""
    p=np.array(pts,float);D=h.d
    for _ in range(12):
        e=.002;g=np.stack([(at(h,p+np.eye(3)[i]*e,D)-at(h,p-np.eye(3)[i]*e,D))/(2*e) for i in range(3)],1);g/=np.linalg.norm(g,axis=1)[:,None]+1e-9;p=p-g*(at(h,p,D)-off)[:,None]*.8
    return p,g
def tube(o,pts,r,col,layer=31,seg=8,scale=9,closed=False):
    p=np.array(pts,float);t=np.gradient(p,axis=0) if not closed else np.roll(p,-1,0)-np.roll(p,1,0);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9;u=np.cross(t,[.3,.2,.9]);u/=np.linalg.norm(u,axis=1)[:,None]+1e-9;w=np.cross(t,u)
    a=np.linspace(0,2*np.pi,seg,endpoint=False);V=np.concatenate([p+r*(np.cos(x)*u+np.sin(x)*w) for x in a]);N=np.concatenate([np.cos(x)*u+np.sin(x)*w for x in a]);n=len(p);Fc=[]
    for j in range(seg):
        for i in range(n if closed else n-1): A,B_,C,D=j*n+i,j*n+(i+1)%n,((j+1)%seg)*n+(i+1)%n,((j+1)%seg)*n+i;Fc+=[[A,B_,C],[A,C,D]]
    Fc=np.array(Fc);e=np.cross(V[Fc[:,1]]-V[Fc[:,0]],V[Fc[:,2]]-V[Fc[:,0]]);bad=(e*N[Fc].mean(1)).sum(1)<0;Fc[bad]=Fc[bad][:,::-1];o.add(V,Fc,N,col,layer,scale)
def stitch(o,h,path,col,off=.0004,gap=.0042,ln=.0026,r=.00055):
    p,_=onto(h,resample(path,.0010),off);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
    for s in np.arange(0,L[-1]-ln,gap): u=np.linspace(s,s+ln,3);tube(o,np.stack([np.interp(u,L,p[:,i]) for i in range(3)],1),r,col,31,5)
def resample(p,d):
    p=np.array(p,float);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];u=np.linspace(0,L[-1],max(3,int(L[-1]/d)));return np.stack([np.interp(u,L,p[:,i]) for i in range(3)],1)
def back(i,a,b,side=0.,n=12):                      # a line along the back of the hand, a..b metres from knuckle i towards the wrist
    e=WR+WD*(.021-.014*i);J=FING[i][0];q=nz(e-J);return [J+q*s+BK*.03+np.array([0,0,1.])*side for s in np.linspace(a,b,n)]
def fingerline(i,t0,t1,n=14):                      # along the outside of a finger
    J=FING[i];out=[]
    for t in np.linspace(t0,t1,n): k=min(2,int(t));p=J[k]+(J[k+1]-J[k])*(t-k);c=np.array([0,0,p[2]]);out.append(p+nz(p-c)*.022)
    return out
def ringline(s,rad=.031,n=60): a=np.linspace(0,2*np.pi,n);return WR+F*s+rad*(np.cos(a)[:,None]*WD+np.sin(a)[:,None]*TD)
def cuffloft(o,prof,col,layer,scale=9,n=None,fold=None,uv='cyl',seg=48,ell=(1.14,.92)): V,Fc,N=loft(smooth_prof(prof,n) if n else prof,seg,fold,ell);o.add(V,Fc,N,col,layer,scale,uv)
def wrinkle(h,amp=.0007):                          # creases where fingers and thumb bend
    w=0
    for c,s in ((.98,.16),(1.98,.16)): w=w+np.exp(-((h.fp-c)/s)**2)*np.sin((h.fp-c)*62)
    f=np.where(h.fing<np.minimum(h.palm,h.thumb)+.002,1,0);return amp*w*f
def s1():   # tan leather ranch glove
    h=Hand(P,.0018);o=Out();h.d=h.d+wrinkle(h)+.0007*noise(P,90,1);C=(.80,.40,.13);D=(.34,.15,.05)
    part(o,smax(h.d,h.s-.050,.002),C,24,10)
    for i,(a,b) in enumerate([(.010,.052)]*3): stitch(o,h,back(i,a,b,-.012),(1.5,1.25,.8))
    stitch(o,h,ringline(.016)[4:-4],(1.5,1.25,.8))
    cuffloft(o,[(.034,.0275),(.040,.0292),(.066,.0365),(.078,.0405),(.0795,.0425),(.083,.0425),(.0845,.0405),(.080,.0380),(.060,.033)],C,24,10,60,lambda a,ph:.0008*np.sin(ph*9)*(a<.06))
    cuffloft(o,[(.076,.0400),(.0765,.0424),(.0800,.0438),(.0845,.0430),(.0855,.0405)],D,24,10,16);sleeve(o,.070,.0335,.052);return o
def s2():   # black mechanic glove
    h=Hand(P,.0010);o=Out();K=(.075,.08,.09);G=(.20,.21,.23);Y=(1.35,.30,.03)
    part(o,smax(h.d,h.s-.046,.002),K,29,9)
    part(o,piece(h,.0011,2.15-h.fp-0*h.d if False else np.where(h.fing<h.palm,(2.10-h.fp)*.03,.02)),G,31,9)                                   # finger tips
    part(o,piece(h,.0011,np.where(h.thumb<h.palm+.001,(2.05-h.tp)*.03,.02)),G,31,9)
    bk=np.maximum(-h.bk+.004,np.maximum(h.md-.052,.012-h.md));part(o,piece(h,.0009,bk),(.30,.31,.33),24,9)                    # back panel
    for i in range(4):                                     # knuckle guards
        J=FING[i][0]+BK*(RF[i]*1.0);d=np.linalg.norm((P-J)@np.stack([BK*1.5,MD*.72,np.cross(BK,MD)*1.0],1),axis=1)-.0112;part(o,smax(d,h.d-.0042,.002),G,31,9)
        q,_=cone(P,FING[i][0]+(FING[i][1]-FING[i][0])*.32+nz(FING[i][0]*[1,1,0])*.0125,FING[i][0]+(FING[i][1]-FING[i][0])*.74+nz(FING[i][1]*[1,1,0]+FING[i][0]*[1,1,0])*.0125,.0052,.0046);part(o,smax(q,h.d-.0026,.0015),Y,31,9)
    cuffloft(o,[(.018,.0215),(.020,.0262),(.042,.0268),(.046,.0262),(.047,.022)],K,29,9,24);
    cuffloft(o,[(.0225,.0262),(.0232,.0282),(.0378,.0286),(.0386,.0262)],(.30,.31,.33),29,9,14);cuffloft(o,[(.027,.0283),(.0275,.0291),(.0335,.0292),(.034,.0283)],Y,31,9,8);sleeve(o,.040,.0325,.052);return o
def s3():   # knit glove dipped in rubber
    h=Hand(P,.0012);o=Out();W=(.92,.92,.88);R=(1.05,.20,.02)
    part(o,smax(h.d,h.s-.030,.002),W,26,11)
    wav=.05*noise(P,70,4);f=np.where(h.fing<h.palm,(.62+wav*2-h.fp)*.035,(h.bk+.010+.004*noise(P,60,5)));f=np.where(h.thumb<np.minimum(h.palm-0.,h.fing),(1.05+wav*2-h.tp)*.04,f);f=np.maximum(f,h.s+.018+.003*noise(P,60,6))
    h2=h.d-.0014+.0003*noise(P,260,7);part(o,smax(h2,f,.0016),R,31,9)
    cuffloft(o,[(.010,.020),(.014,.0258),(.050,.0275),(.074,.0315),(.077,.0310),(.077,.027)],W,25,9,40)
    cuffloft(o,[(.0725,.0305),(.0728,.0326),(.0775,.0330),(.0785,.0310)],(1.1,.75,.08),25,9,10);sleeve(o,.066,.0275,.052);return o
def s4():   # long welding gauntlet
    h=Hand(P,.0036,0);o=Out();h.d=h.d+wrinkle(h,.0009)+.0010*noise(P,70,2);C=(.62,.17,.055);D=(.20,.065,.03);T=(1.5,1.2,.5)
    part(o,smax(h.d,h.s-.040,.002),C,28,8)
    for i in range(3): p,_=onto(h,resample([(np.array(a)+np.array(b))/2 for a,b in zip(back(i,.004,.058),back(i+1,.004,.058))],.002),.0002);tube(o,p,.0017,D,28)
    p,_=onto(h,resample(ringline(.010),.002),.0004);tube(o,p,.0020,D,28)
    pr=[(.004,.024),(.010,.0290),(.05,.0365),(.10,.0480),(.165,.0600),(.168,.0600),(.168,.0565),(.12,.049)]
    cuffloft(o,pr,C,28,8,60,lambda a,ph:.0014*np.sin(ph*3+a*40)*min(1,a*12));cuffloft(o,[(.158,.0585),(.1585,.0612),(.1685,.0632),(.1705,.0605),(.169,.056)],D,28,8,16)
    a=np.linspace(.02,.158,60);r=np.interp(a,[.010,.05,.10,.165],[.0290,.0365,.0480,.0600]);tube(o,[WR+F*x+(TD*.72*.92-WD*.69*1.14)*(y+.0006) for x,y in zip(a,r)],.0020,D,28);sleeve(o,.13,.043,.054);return o
SK=(.86,.72,.64)
def nails(o,h0):
    for i in range(4):
        J=FING[i];ax=nz(J[3]-J[2]);c=J[3]+ax*.001;ou=nz(c*[1,1,0]-ax*(c@ax)*0);ou=nz(ou-ax*(ou@ax));zz=np.cross(ax,ou);q=(P-(c+ou*RF[i]*.80))@np.stack([ax/.0068,ou/.0060,zz/.0060],1)
        d=(np.linalg.norm(q,axis=1)-1)*.006;part(o,smax(d,h0.d-.0005,.0006),(1.25,1.08,1.02),27,2)
def s5():   # fingerless leather over a bare hand
    h0=Hand(P,-.0004);h=Hand(P,.0014);o=Out();C=(.27,.125,.055);D=(.10,.045,.02)
    part(o,h0.d+wrinkle(h0,.0005),SK,27,8);nails(o,h0);h.d=h.d+.0006*noise(P,90,1)
    cut=np.where(h.fing<h.palm,(h.fp-.80)*.04,np.where(h.thumb<h.palm,(h.tp-1.35)*.035,-.02));part(o,smax(smax(h.d,cut,.001),h.s-.040,.002),C,24,10)
    part(o,smax(h.d-.0008,np.abs(cut+.0025)-.0022,.0008),D,24,10)
    for i in range(3): stitch(o,h,back(i,.012,.054,-.012),(1.3,1.05,.7))
    bk=np.maximum(-h.bk+.003,np.abs(h.md-.004)-.009);part(o,piece(h,.0012,bk),D,24,10)
    cuffloft(o,[(.014,.0215),(.016,.0265),(.045,.0280),(.048,.0275),(.048,.023)],C,24,10,24);cuffloft(o,[(.022,.0268),(.0226,.0290),(.0364,.0294),(.037,.0270)],D,24,10,14)
    b=WR+F*.0295+TD*.0275;d=np.stack([np.abs((P-b)@WD)-.0085,np.abs((P-b)@F)-.0098,np.abs((P-b)@TD)-.0030],1);bx=np.linalg.norm(np.maximum(d,0),axis=1)+np.minimum(d.max(1),0)-.0008
    e=np.maximum(np.abs((P-b)@WD)-.0055,np.abs((P-b)@F)-.0068);part(o,smax(bx,-e,.0006),(1.1,.85,.40),31,6);sleeve(o,.052,.0320,.052);return o
def s6():   # bare hand, rolled sleeve
    h0=Hand(P,0);o=Out();ten=0
    for i in range(4): q,_=cone(P,FING[i][0]+BK*.0115,WR+WD*(.012-.008*i)+BK*.012,.0034,.0024);h0.d=smin(h0.d,q,.007)
    part(o,smax(h0.d+wrinkle(h0,.0006),h0.s-.084,.001),SK,27,8);nails(o,h0)
    cuffloft(o,[(.060,.0195),(.074,.0207),(.082,.0213),(.10,.0245),(.15,.031),(.20,.035)],SK,27,8,40,None,'box',48,(1.44,1.0))
    for a,r in ((.080,.0365),(.086,.0405)): cuffloft(o,[(a-.004,r-.010),(a-.002,r-.002),(a+.002,r+.0012),(a+.02,r+.003),(a+.036,r+.001),(a+.038,r-.004)],(1.12,1.1,1.1) if a<.083 else (1,1,1),12,4.6,24,lambda s,ph:.0011*np.sin(ph*5+s*60))
    sleeve(o,.112,.0385,.055);return o
def s7():   # chainsaw safety glove
    h=Hand(P,.0022);o=Out();Y=(1.15,.80,.01);K=(.06,.06,.065)
    part(o,smax(h.d+wrinkle(h,.0005),h.s-.040,.002),Y,29,9)
    f=np.where(h.fing<h.palm,(1.62-h.fp)*.035,.02);f=np.where(h.thumb<np.minimum(h.palm,h.fing),(1.75-h.tp)*.035,f);part(o,piece(h,.0010,f),K,28,9)
    pal=np.maximum(h.bk+.016,-.02);part(o,piece(h,.0008,np.where(h.fing<h.palm,.02,pal)),K,28,9)
    for k in range(5):                                     # padded ribs across the back
        c=.006+.0115*k;d=np.maximum(np.abs(h.md-c)-.0042,-h.bk+.006);part(o,smax(h.d-.0040,d,.0050),K,31,8)
    for i in range(4):
        for t in (.40,.72): J=FING[i];d=np.maximum(np.abs((P-(J[0]+(J[1]-J[0])*t))@nz(J[1]-J[0]))-.0044,np.where((h.fi==i)&(h.fp<1.05)&(h.fing<h.palm+.004),-.02,.02));part(o,smax(h.d-.0024,d,.0030),K,31,8)
    cuffloft(o,[(.012,.022),(.016,.0285),(.06,.0335),(.098,.0420),(.101,.0420),(.101,.038),(.08,.035)],Y,29,9,40);cuffloft(o,[(.052,.0325),(.0522,.0338),(.0700,.0375),(.0704,.0360)],(1.35,1.35,1.4),31,9,12)
    cuffloft(o,[(.018,.0285),(.0185,.0306),(.031,.0318),(.0315,.0300)],K,29,9,12);cuffloft(o,[(.095,.0410),(.0952,.0432),(.1020,.0445),(.1032,.0420)],K,29,9,10);sleeve(o,.088,.0355,.052);return o
def s8():   # sheepskin mitten
    h=Hand(P,.0042,.0012,.026);o=Out();h.d=h.d+.0014*noise(P,55,3);C=(.50,.24,.10);L=(1.12,1.04,.88)
    part(o,smax(h.d,h.s-.034,.003),C,28,8)
    p,_=onto(h,resample([(np.array(a)+np.array(b))/2 for a,b in zip(back(1,-.004,.056),back(2,-.004,.056))],.002),.0);stitch(o,h,p,(1.5,1.3,.9),.0006,.0062,.0040,.0008);p=ringline(.004);stitch(o,h,p,(1.5,1.3,.9),.0006,.0062,.0040,.0008)
    ax=WR+F*.040;r=P-ax;s=r@F;q=np.stack([(r@WD)/1.10,(r@TD)/.94],1);d=np.hypot(np.linalg.norm(q,axis=1)-.0290,s*.50)-.0115;d=d-.0036*noise(P,130,8)-.0022*noise(P,290,9);part(o,d*.7,L,30,10);sleeve(o,.045,.0305,.053);return o
def decim(d,ratio):
    import bpy
    V,Fc,N=mesh(d,sh,lo,v);me=bpy.data.meshes.new('m');me.from_pydata(V.tolist(),[],Fc.tolist());ob=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(ob)
    m=ob.modifiers.new('d','DECIMATE');m.ratio=ratio;bpy.context.view_layer.update();e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();V=np.array([q.co[:] for q in e.vertices]);T=np.array([t.vertices[:] for t in e.loop_triangles]);return V,T,np.zeros_like(V)
def s9():   # faceted low poly leather
    h=Hand(P,.0020);o=Out();C=(.55,.26,.10);D=(.20,.085,.035)
    V,T,N=decim(smax(h.d,h.s-.030,.002),.011);o.add(V,T,N,C,24,6,flat=True)
    bk=np.maximum(-h.bk+.004,np.abs(h.md-.030)-.024);V,T,N=decim(piece(h,.0024,bk),.012);o.add(V,T,N,D,24,6,flat=True)
    def fl(pr,col,lay=24,sc=6,ell=(1.14,.92)): V,T,N=loft(pr,9,None,ell);o.add(V,T,N,col,lay,sc,'cyl',flat=True)
    fl([(.002,.024),(.006,.0318),(.032,.0328),(.035,.028)],D);fl([(.029,.0275),(.030,.0300),(.082,.0430),(.094,.0450),(.095,.040),(.07,.036)],C);fl([(.060,.031),(.064,.036),(.16,.050),(.42,.055)],(1,1,1),12,4.6);return o
def s10():  # chunky cream canvas work glove
    h=Hand(P,.0040,.0026,0);o=Out();h.d=h.d+wrinkle(h,.0009)+.0012*noise(P,60,12);C=(1.12,1.06,.90);R=(.80,.05,.04);G=(.72,.40,.12)
    part(o,smax(h.d,h.s-.034,.002),C,28,8)
    f=np.where(h.fing<h.palm+.001,(.86-h.fp)*.04,.02);f=np.where(h.thumb<np.minimum(h.palm+.001,h.fing),(1.2-h.tp)*.04,f);part(o,piece(h,.0012,f),G,24,9)
    kb=np.maximum(-h.bk+.004,np.abs(h.md+.001)-.0095);part(o,piece(h,.0014,kb),G,24,9)
    p=ringline(.004);stitch(o,h,p,(.9,.16,.10),.0006,.0050,.0032,.0007)
    cuffloft(o,[(.010,.024),(.014,.0300),(.050,.0330),(.080,.0375),(.083,.0370),(.083,.033)],R,25,8,40);cuffloft(o,[(.076,.0365),(.0762,.0388),(.0838,.0398),(.0850,.0372)],C,25,8,10);sleeve(o,.072,.0335,.053);return o
if __name__=='__main__':
    for i in (map(int,sys.argv[1].split(',')) if len(sys.argv)>1 else range(1,11)): globals()[f's{i}']().save(f'h{i}.bin')
