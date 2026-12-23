import bpy, numpy as np, math
from mathutils import Vector, Matrix
R=np.random.default_rng(7)
_P=np.random.default_rng(3).permutation(256); _P=np.concatenate([_P,_P,_P])
_G=np.random.default_rng(4).normal(size=(256,3)); _G/=np.linalg.norm(_G,axis=1)[:,None]
def pn(p):
    i=np.floor(p).astype(int); f=p-i; i&=255; u=f*f*f*(f*(f*6-15)+10); o=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                g=_G[_P[_P[_P[i[...,0]+a]+i[...,1]+b]+i[...,2]+c]]
                d=g[...,0]*(f[...,0]-a)+g[...,1]*(f[...,1]-b)+g[...,2]*(f[...,2]-c)
                w=(u[...,0] if a else 1-u[...,0])*(u[...,1] if b else 1-u[...,1])*(u[...,2] if c else 1-u[...,2])
                o=o+d*w
    return o*1.5
def fbm(p,o=5,ridge=False,g=.5):
    s=0;a=1;t=0
    for k in range(o):
        n=pn(p*2**k+k*17.3)
        if ridge: n=1-2*np.abs(n)
        s=s+a*n;t+=a;a*=g
    return s/t
def st(*a): return np.stack(np.broadcast_arrays(*a),-1).astype(float)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def lin(h):
    c=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)]); return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
def mesh(name,V,F,col=None,mat=None,smooth=False,extra=None,M=None):
    V=np.asarray(V,float).reshape(-1,3);F=np.asarray(F,int);k=F.shape[1]
    me=bpy.data.meshes.new(name);me.vertices.add(len(V));me.vertices.foreach_set('co',V.astype('f').ravel())
    me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.ravel().astype('i'))
    me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,F.size,k,dtype='i'))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth',np.full(len(F),smooth))
    if col is not None:
        col=np.asarray(col,float)
        if col.ndim==1: col=np.tile(col,(len(F),1))
        dom='FACE' if len(col)==len(F) else 'POINT'
        a=me.attributes.new('col','FLOAT_COLOR',dom)
        a.data.foreach_set('color',np.concatenate([col,np.ones((len(col),1))],1).astype('f').ravel())
    for n,v in (extra or {}).items():
        a=me.attributes.new(n,'FLOAT','FACE' if len(v)==len(F) else 'POINT');a.data.foreach_set('value',np.asarray(v,'f'))
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    if M is not None: ob.matrix_world=M
    return ob
def grid(n,m,tri=False):
    i=np.arange(n*m).reshape(n,m);a,b,c,d=[q.ravel() for q in(i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:])]
    if not tri: return np.stack([a,b,c,d],1)
    f=R.random(len(a))<.5
    t1=np.where(f[:,None],np.stack([a,b,c],1),np.stack([a,b,d],1));t2=np.where(f[:,None],np.stack([a,c,d],1),np.stack([b,c,d],1))
    return np.concatenate([t1,t2])
class N:
    """small node-tree helper"""
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.t.nodes.clear()
    def n(s,ty,props={},**inp):
        x=s.t.nodes.new('ShaderNode'+ty)
        for k,v in props.items(): setattr(x,k,v)
        for k,v in inp.items():
            k=k.replace('_',' ');q=x.inputs[int(k[1:])] if k[0]=='i' and k[1:].isdigit() else x.inputs[k]
            if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,q)
            else: q.default_value=v
        return x
    def math(s,op,a,b=0.,c=0.): return s.n('Math',{'operation':op},i0=a,i1=b,i2=c).outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('Mix',{'data_type':'RGBA','blend_type':mode})
        for i,v in ((0,f),(6,a),(7,b)):
            if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v[:3],1)
        return x.outputs[2]
    def out(s,sh,fog=None):
        if fog:
            col,d,mx=fog
            vd=s.n('CameraData').outputs['View Distance']
            f=s.math('MULTIPLY',s.math('SUBTRACT',1.,s.math('EXPONENT',s.math('DIVIDE',vd,-d))),mx)
            e=s.n('Emission',Color=(*col,1),Strength=1.).outputs[0]
            sh=s.n('MixShader',i0=f,i1=sh,i2=e).outputs[0]
        s.n('OutputMaterial',Surface=sh);return s.m
def attr(b,n='col'): return b.n('Attribute',{'attribute_name':n})
def frame(*c): return np.array(c,float)
def scene(W,H,samples,look='AgX',exposure=0,contrast=None):
    s=bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    r=s.render;r.engine='CYCLES';r.resolution_x=W;r.resolution_y=H;c=s.cycles;c.samples=samples;c.adaptive_threshold=.03
    c.use_denoising=True;c.max_bounces=5;c.diffuse_bounces=3;c.glossy_bounces=2;c.transmission_bounces=2
    try:c.denoiser='OPENIMAGEDENOISE'
    except Exception as e:print('dn',e)
    s.view_settings.view_transform=look;s.view_settings.exposure=exposure
    if contrast: s.view_settings.look=contrast
    cam=bpy.data.cameras.new('c');cam.sensor_width=36;cam.angle=math.radians(84);cam.clip_end=5000
    ob=bpy.data.objects.new('c',cam);bpy.context.collection.objects.link(ob)
    ob.matrix_world=Matrix.Translation((0,0,1.65))@Matrix.Rotation(math.radians(90+6),4,'X')
    s.camera=ob;bpy.context.view_layer.update();return s,ob
def sun(d,strength,color,ang=1):
    l=bpy.data.lights.new('s','SUN');l.energy=strength;l.color=color;l.angle=math.radians(ang)
    o=bpy.data.objects.new('s',l);bpy.context.collection.objects.link(o)
    o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector(d).to_track_quat('Z','Y')
def world_grad(stops,strength=1):
    w=bpy.context.scene.world or bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;t=w.node_tree;t.nodes.clear()
    g=t.nodes.new('ShaderNodeTexCoord');sp=t.nodes.new('ShaderNodeSeparateXYZ');r=t.nodes.new('ShaderNodeValToRGB');b=t.nodes.new('ShaderNodeBackground');o=t.nodes.new('ShaderNodeOutputWorld')
    t.links.new(g.outputs['Generated'],sp.inputs[0]);t.links.new(sp.outputs[2],r.inputs[0]);t.links.new(r.outputs[0],b.inputs[0]);t.links.new(b.outputs[0],o.inputs[0]);b.inputs[1].default_value=strength
    e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(p,c) in zip(e,stops): q.position=p;q.color=(*lin(c),1)
# ---- shared layout
def mountain(x,y,rough=1.,o=6):
    p=st(x,y,0*x)
    wx=x+9*fbm(p/38,3)*rough; wy=y+9*fbm(p/38+9,3)*rough
    def pk(cx,cy,H,Rr,e=1.25): return H*np.clip(1-np.hypot(wx-cx,(wy-cy))/Rr,0,1)**e
    h=np.maximum.reduce([pk(-4,112,53,96,1.25),pk(-42,125,41,70),pk(52,140,43,78),pk(-16,88,25,50),pk(27,84,18,44)])
    q=st(wx,wy,0*x)
    h=h*(.80+.28*rough*fbm(q/26+3,o,True))+rough*ss(0,14,h)*3.0*fbm(q/9,o)
    return h+.35*fbm(p/7,3)
def crest(x): return 1.95+.30*np.sin(x*1.1+2.6)-.13*x+.35*ss(-1.5,-5,x)
PIT=np.array([-.42,2.35,1.62])
def wall(n,m,amp,oc,rng=None,jit=0,x0=-7,x1=7):
    """rock outcrop: strip from ground, up the face, over the top"""
    u=np.linspace(x0,x1,n)[:,None]*np.ones(m);v=np.ones(n)[:,None]*np.linspace(0,1,m)
    if jit:
        j=R.uniform(-jit,jit,(2,n,m));u=u+j[0]*(x1-x0)/n;v=np.clip(v+j[1]/m*(v>0)*(v<1),0,1)
    c=crest(u);f=np.clip(v/.62,0,1);b=np.clip((v-.62)/.38,0,1)
    th=ss(0,1,f)
    y=2.15+.07*u*u+.55*f**2.2+4.5*b; z=-.3+(c+.3)*np.sin(f*np.pi/2)**.85-.9*b**1.5
    p=st(u,y,z)
    d=amp*fbm(p*.9,oc)
    return p,d
def pitmask(p):
    q=(p-PIT)*np.array([1,.55,1.12]);r=np.linalg.norm(q,axis=-1)+.16*fbm(p*2.6+5,3)
    return r
# ---- pickaxe placed in camera space
def tool_frame():
    a=Vector((-.30,.86,-.36)).normalized()           # handle, toward head
    h=Vector((-.80,-.10,-.62));h=(h-a*h.dot(a)).normalized()  # head point
    s=a.cross(h)
    M=Matrix((h,s,a)).transposed().to_4x4();M.translation=Vector((.33,-.215,-.72));return M
def loft(pts,sizes,sec,close=True):
    """pts (n,3) in x/z plane, sizes (n,2), sec (k,2) cross section"""
    pts=np.array(pts,float);n=len(pts);k=len(sec);T=np.gradient(pts,axis=0);T/=np.linalg.norm(T,axis=1)[:,None]
    B=np.array([0,1.,0]);Nn=np.cross(B,T)
    V=pts[:,None]+Nn[:,None]*(sec[None,:,:1]*np.array(sizes)[:,None,:1])+B*(sec[None,:,1:]*np.array(sizes)[:,None,1:])
    F=[]
    for i in range(n-1):
        for j in range(k): F.append([i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j])
    V=V.reshape(-1,3)
    if close:
        a=len(V);V=np.concatenate([V,pts[:1],pts[-1:]])
        for j in range(k): F.append([(j+1)%k,j,a,a]);F.append([(n-1)*k+j,(n-1)*k+(j+1)%k,a+1,a+1])
    F=np.array(F);tri=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]);tri=tri[(tri[:,0]!=tri[:,2])&(tri[:,1]!=tri[:,2])]
    return V,tri
def ring(k,ph=0): t=np.arange(k)*2*np.pi/k+ph;return np.stack([np.cos(t),np.sin(t)],1)
def head_curve(n,L=.31,drop=.085):
    t=np.linspace(-1,1,n);return t,np.stack([t*L,0*t,.52-drop*np.abs(t)**1.9],1)
def capsule_chain(P,r):
    """spheres along polyline -> list of (V,F)"""
    out=[]
    P=np.array(P,float);r=np.broadcast_to(r,len(P))
    for i in range(len(P)-1):
        m=max(2,int(np.linalg.norm(P[i+1]-P[i])/(.35*min(r[i],r[i+1])))+1)
        for t in np.linspace(0,1,m): out.append((P[i]*(1-t)+P[i+1]*t,r[i]*(1-t)+r[i+1]*t))
    return out
def glove_balls(M):
    """a gloved right fist around the handle (camera space), see export_tool.py"""
    a=np.array(M.col[2][:3]);o=np.array(M.translation);r=np.array([1.,0,0]);r=r-a*a.dot(r);r/=np.linalg.norm(r);f=np.cross(a,r)
    if f[2]>0:f=-f
    P=lambda ang,rad,z:o+rad*(np.cos(np.radians(ang))*r+np.sin(np.radians(ang))*f)+a*z
    hand=[];Z=[.0465-.0295*i for i in range(4)]
    for i,z in enumerate(Z):       # four fingers with a fat knuckle at each bend
        fr=[.0148,.0155,.0150,.0136][i];A=np.arange(4,262,16);hand+=capsule_chain([P(t,.0355-.0022*(t>200),z-.0015*i) for t in A],[fr*(1+.13*np.exp(-((t-60)/16.)**2)+.13*np.exp(-((t-150)/18.)**2)) for t in A])
        hand+=[(P(2,.045,z),fr*1.18)]
    hand+=capsule_chain([P(-24,.052,.032),P(-28,.056,-.030)],.0245)+capsule_chain([P(-4,.047,.036),P(-4,.047,-.036)],.0195)
    hand+=capsule_chain([P(-45,.055,.004),P(-62,.050,.042),P(-98,.044,.068),P(-142,.042,.073)],[.025,.0205,.0178,.0162])
    w0=P(-35,.075,-.01);el=np.array([.46,-.62,-.18]);d=(el-w0)/np.linalg.norm(el-w0);L=np.linalg.norm(el-w0)
    hand+=capsule_chain([P(-26,.056,0),w0,w0+d*.075],[.033,.0335,.036])
    axis=lambda p:o+np.outer((p-o)@a,a)
    def layer(c,n):
        q=c-axis(c);rad=np.linalg.norm(q,axis=1);ang=np.degrees(np.arctan2(q@f,q@r));out=(n*(q/rad[:,None])).sum(1)
        s=(c-w0)@d;k=np.full(len(c),20)
        thumb=((c-o)@a>.050)|(ang<-62)
        back=(~thumb)&(out>.05)&(ang<-9)&(ang>-62)&((c-o)@a>-.050);near=np.linalg.norm(c-w0-np.outer(s,d),axis=1)<.043;k[back|((s>.02)&near)]=21
        return k
    u=np.cross(d,[0,0,1.]);u/=np.linalg.norm(u);v=np.cross(d,u);local=lambda p:np.stack([(p-w0)@v,(p-w0)@d,(p-w0)@u],1)
    ph=np.linspace(0,2*np.pi,14,endpoint=False);R=lambda s,rr:w0+d*s+rr*(np.cos(ph)[:,None]*u+np.sin(ph)[:,None]*v)
    rings=[(.050,.0375),(.060,.0425),(.066,.0425),(.115,.0545),(.150,.0640),(.152,.0672),(.166,.0700),(.167,.0640),(.110,.0480)];ly=[22,22,20,20,20,21,23,23]   # strap, leather, hem, lining
    V=np.concatenate([R(*q) for q in rings]);F=[];K=[]
    for i in range(len(rings)-1):
        for j in range(14):
            A_,B_,C_,D_=i*14+j,i*14+(j+1)%14,(i+1)*14+(j+1)%14,(i+1)*14+j
            F+=[[A_,B_,C_],[A_,C_,D_]];K+=[ly[i]]*2
    F=np.array(F);t=V[F[0]];n=np.cross(t[1]-t[0],t[2]-t[0])
    if n@(t.mean(0)-w0-d*.055)<0:F=F[:,::-1]
    return {'hand':hand,'layer':layer,'local':local,'cuff':(V,F,np.array(K)),'sleeve':capsule_chain([w0+d*.10,w0+d*.32,el],[.040,.052,.064])}
def balls_mesh(name,balls,mat,vox=.004,smooth=6,cam=None,flat=None,col=None):
    import bmesh
    bm=bmesh.new()
    for p,r in balls: bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r,matrix=Matrix.Translation(p))
    me=bpy.data.meshes.new(name);bm.to_mesh(me);ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
    m=ob.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=vox;m.use_smooth_shade=not flat
    m=ob.modifiers.new('s','SMOOTH');m.iterations=smooth;m.factor=.5
    if flat: m=ob.modifiers.new('d','DECIMATE');m.ratio=flat
    me.materials.append(mat)
    if cam: ob.matrix_world=cam.matrix_world
    return ob
_ico=None
def ico(sub=1):
    import bmesh
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1);bm.verts.ensure_lookup_table()
    V=np.array([v.co[:] for v in bm.verts]);F=np.array([[v.index for v in f.verts] for f in bm.faces]);return V,F
def rot(rng):
    q=rng.normal(size=4);q/=np.linalg.norm(q);w,x,y,z=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def join(parts):
    V=[];F=[];C=[];o=0
    for v,f,c in parts:
        V.append(v);F.append(f+o);C.append(np.tile(c,(len(f),1)) if np.ndim(c)==1 else c);o+=len(v)
    return np.concatenate(V),np.concatenate(F),np.concatenate(C)
