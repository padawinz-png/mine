"""Exports the first-person axe + gloved hand (camera space) to web/assets/tool.json.
Needs Blender's Python module: pip install bpy==5.2.6 numpy"""
import sys,os,json;H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
from art_lib import *
scene(100,45,1);T=tool_frame();I=Matrix.Identity(4);out=[]
def mat(): m=bpy.data.materials.new('m');return m
def emit(layer,V,F,scale,axis=None,local=None):
    """V in camera space; uv by box projection in 'local' coordinates"""
    L=V if local is None else local
    for f in F:
        q=L[f];n=np.cross(q[1]-q[0],q[2]-q[0]);a=np.abs(n)
        if axis=='z': k=0 if a[0]>a[1] else 1;uv=np.stack([q[:,1-k]*scale,q[:,2]*scale*.35],1)
        elif axis=='x': uv=np.stack([q[:,0]*scale,(q[:,2] if a[1]>a[2] else q[:,1])*scale],1)
        else: k=int(a.argmax());o=[i for i in range(3) if i!=k];uv=q[:,o]*scale
        for p,u in zip(V[f],uv): out.append([*[round(float(v),4) for v in p],round(float(u[0]),3),round(float(u[1]),3),layer])
def tr(V): M=np.array(T);return V@M[:3,:3].T+M[:3,3]
# axe: gently curved hickory handle with a knob, felling head, bright ground edge
z=np.linspace(-.17,.575,13);bend=.016*np.sin(z*6.2)-.02*ss(-.02,-.17,z);V,F=loft(st(bend,0*z,z),st(.0205+.007*ss(-.09,-.17,z)-.002*np.sin(z*5),.0145+.005*ss(-.09,-.17,z)),ring(8));emit(14,tr(V),F,7,'z',V)
def head(stn,layer):
    V=[];F=[]
    for x,zc,hh,th in stn: V+=[[x,-th,zc-hh],[x,-th,zc+hh],[x,th,zc+hh],[x,th,zc-hh]]
    n=len(stn)
    for i in range(n-1):
        for j in range(4): a_,b_,c_,d_=i*4+j,i*4+(j+1)%4,i*4+4+(j+1)%4,i*4+4+j;F+=[[a_,b_,c_],[a_,c_,d_]]
    F+=[[0,2,1],[0,3,2]];o=(n-1)*4;F+=[[o,o+1,o+2],[o,o+2,o+3]]
    V=np.array(V,float);F=np.array(F);c=V.mean(0)
    for f in F:   # outward facing
        q=V[f];
        if np.dot(np.cross(q[1]-q[0],q[2]-q[0]),q.mean(0)-c)<0: f[1],f[2]=f[2],f[1]
    emit(layer,tr(V),F,4,'x',V)
head([(-.075,.505,.036,.025),(-.068,.505,.042,.029),(.034,.505,.043,.029),(.085,.500,.052,.019),(.135,.492,.074,.0115),(.165,.486,.092,.0085)],10)
head([(.165,.486,.0925,.0086),(.192,.483,.101,.0045),(.206,.482,.080,.0012)],19)
# ---- work glove: leather fingers and palm, striped canvas back with a leather knuckle strip, stiff flared cuff
SUEDE,CANVAS=20,21
g=glove_balls(T)
def ball(b,vx,sm,rt,layer,sc,pick=None):
    """rounded skin around a set of balls; pick(centres, normals) may give each face its own layer"""
    o=balls_mesh('b',b,mat(),vx,sm,None,rt);bpy.context.view_layer.update();me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();me.calc_loop_triangles()
    V=np.array([v.co[:] for v in me.vertices]);F=np.array([t.vertices[:] for t in me.loop_triangles])
    if pick is None: emit(layer,V,F,sc);print(layer,len(F));return
    q=V[F];n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-9;k=pick(q.mean(1),n)
    for l in np.unique(k): emit(int(l),V,F[k==l],sc,None,g['local'](V) if l==CANVAS else None);print(l,(k==l).sum())
ball(g['hand'],.0032,2,.085,SUEDE,9,g['layer'])
V,F,k=g['cuff']
for l in np.unique(k): emit(int(l),V,F[k==l],7)
ball(g['sleeve'],.008,2,.05,12,4)
json.dump([v for r in out for v in r],open(H+'/../web/assets/tool.json','w'),separators=(',',':'));print('verts',len(out))
