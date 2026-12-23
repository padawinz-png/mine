"""Exports the first-person pickaxe + gloved hand (camera space) to web/assets/tool.json.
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
z=np.linspace(-.16,.58,7);V,F=loft(st(0*z+.006*np.sin(z*9),0*z,z),st(.0195+.003*np.cos(z*8),.017+0*z),ring(8));emit(14,tr(V),F,7,'z',V)
t,c=head_curve(11);V,F=loft(c,st(.010+.034*(1-np.abs(t)**1.3),.007+.022*(1-np.abs(t)**1.2)),ring(6));emit(10,tr(V),F,3,'x',V)
zz=np.array([.465,.48,.56,.575]);V,F=loft(st(0*zz,0*zz,zz),st([.030,.040,.040,.030],[.026,.034,.034,.026]),ring(8,.39));emit(10,tr(V),F,5,'x',V)
zz=np.array([-.17,-.165,-.12,-.115]);V,F=loft(st(0*zz,0*zz,zz),st([.018,.026,.026,.018],[.018,.026,.026,.018]),ring(7));emit(10,tr(V),F,5,'x',V)
hb=hand_balls(T)
def ball(b,vx,sm,rt,layer,sc):
    o=balls_mesh('b',b,mat(),vx,sm,None,rt);bpy.context.view_layer.update();me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();me.calc_loop_triangles()
    V=np.array([v.co[:] for v in me.vertices]);F=np.array([t.vertices[:] for t in me.loop_triangles]);emit(layer,V,F,sc);print(layer,len(F))
ball(hb['glove'],.0042,3,.05,11,8);ball(capsule_chain(hb['cuff'],.047),.006,2,.06,11,7);ball(hb['sleeve'],.008,2,.05,12,4)
json.dump([v for r in out for v in r],open(H+'/../web/assets/tool.json','w'),separators=(',',':'));print('verts',len(out))
