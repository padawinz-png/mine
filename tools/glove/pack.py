"""Writes the game's glove: python pack.py ../../web/assets/grip.bin .75   and   POSE=open python pack.py ../../web/assets/open.bin .75
Per corner, 16 bytes: position int16 / 25000 m, uv int16 / 2048, normal int8, layer uint8, tint uint16 / 8192. Needs numpy, scipy, scikit-image, bpy."""
import sys,numpy as np,bpy
from scipy.spatial import cKDTree
import styles;from hand import *
LAY={29:20,31:21,24:22,12:12}
BUDGET=float(sys.argv[2])
def dec(V,Fc,N,n):
    me=bpy.data.meshes.new('m');me.from_pydata(V.tolist(),[],Fc.tolist());ob=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(ob);m=ob.modifiers.new('d','DECIMATE');m.ratio=n/len(Fc);bpy.context.view_layer.update()
    e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();v=np.array([q.co[:] for q in e.vertices]);t=np.array([q.vertices[:] for q in e.loop_triangles]);k=cKDTree(V).query(v)[1];return v,t,N[k]
rows=[];oadd=Out.add;k=[0]
def add(s,V,Fc,N,col,layer,scale=9,uv='box',flat=False,tint=1.,dark=None):
    if not len(Fc): return
    if len(Fc)>7000: V,Fc,N=dec(V,Fc,N,max(140,int(len(Fc)*(.052 if len(Fc)>60000 else .030)*BUDGET)))
    elif len(Fc)>600 and layer!=12: V,Fc,N=dec(V,Fc,N,max(70,int(len(Fc)*.06*BUDGET)))
    oadd(s,V,Fc,N,col,layer,scale,uv,flat,tint,dark)
Out.add=add
lo0=styles.loft
styles.loft=lambda prof,seg=40,fold=None,ell=(1.16,.92),c0=None:lo0([*prof[:2],*prof[2:-1:2],prof[-1]] if len(prof)>16 else prof,18,fold,ell)
import hand;hand.loft=styles.loft
o=styles.s2();b=b'';n=0
for q in o.parts:
    p=(q['p']-O)@B.T;nn=q['n']@B.T;c=q['col'];lum=float(np.dot(c,[.3,.5,.2]));lay=23 if c[0]>2.5*c[2] and q['layer']==31 else LAY[q['layer']];t=1. if lay in(12,23) else lum
    u=q['u'].reshape(-1,3,2);u=(u-np.floor(u.min(1,keepdims=True))).reshape(-1,2)
    a=np.zeros(len(p),dtype=[('p','<i2',3),('u','<i2',2),('n','i1',3),('l','u1'),('t','<u2')]);a['p']=np.round(p*25000);a['u']=np.round(u*2048).clip(-32768,32767);a['n']=np.round(nn*127);a['l']=lay;a['t']=np.round(q['t']*t*8192).clip(0,65535);b+=a.tobytes();n+=len(p)
open(sys.argv[1],'wb').write(b);print(sys.argv[1],n//3,'tris',len(b),'maxp',max(np.abs((q['p']-O)@B.T).max() for q in o.parts))
