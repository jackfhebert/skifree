from human import *
from scipy.spatial.transform import Rotation as Rt
BN=[b['name'] for b in BM['bones']]; PA={b['name']:b['parent'] for b in BM['bones']}
_w=B['wVal'];_b=B['wBone'];_o=B['wOff'].astype(int); NV=19158
import scipy.sparse as sp
WM=sp.csr_matrix((_w,_b.astype(int),_o),shape=(NV,len(BN))); WM=sp.diags(1/np.maximum(1e-9,np.asarray(WM.sum(1)).ravel()))@WM
def game(P): return np.stack([-P[...,0],P[...,1],-P[...,2]],-1)/10
def aim(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);s=np.linalg.norm(c);
    return np.eye(3) if s<1e-9 else Rt.from_rotvec(c/s*np.arctan2(s,a@b)).as_matrix()
class Fig:
    def __init__(s,sex,**k):
        P,J,m=person(sex,**k); assert not m,m
        s.sex=sex; P=game(P); s.J={k:game(v) for k,v in J.items()}; lo=P[:13380,1].min(); P[:,1]-=lo
        for k in s.J: s.J[k]=s.J[k]-[0,lo,0]
        s.P=P
        order=[];todo=list(BN)
        while todo:
            for b in list(todo):
                if PA[b] is None or PA[b] in order: order.append(b); todo.remove(b)
        s.order=order
    def head(s,b): return s.J[b+'____head']
    def tail(s,b): return s.J[b+'____tail']
    def pose(s,t=1.,stance=None):
        """t 0..1 blends from the rest pose to the ski stance; returns bone matrices"""
        st=stance or STANCE; G={}
        def R(name,rest):   # local rotation given in world axes after the parent's turn
            return st.get(name)
        for b in s.order:
            p=PA[b]; M=G[p] if p else np.eye(4); h=s.head(b); r=np.eye(3)
            if b in st['aim']:
                child,d=st['aim'][b]; d=np.array(d,float)
                if b.endswith('.R'): d=d*[-1,1,1]
                cur=M[:3,:3]@(s.head(child+b[-2:])-h); full=aim(cur,d)
                if b.startswith('lowerarm01'): full=Rt.from_rotvec(d/np.linalg.norm(d)*np.radians(st['twist'])*(1 if b.endswith('.L') else -1)).as_matrix()@full
                r=Rt.from_rotvec(Rt.from_matrix(full).as_rotvec()*t).as_matrix()
            elif b in st['bend']: r=Rt.from_euler('x',st['bend'][b]*t,degrees=True).as_matrix()
            elif re.match(r'finger[1-5]-[123]',b):
                side=b[-2:]; ax=s.head('finger2-1'+side)-s.head('finger5-1'+side); ax=M[:3,:3]@ax; ax/=np.linalg.norm(ax); sg=st['sg']*(1 if side=='.L' else -1); k=st['curl'][int(b[8])-1]
                if b[6]=='1':   # the thumb closes over the grip
                    d=M[:3,:3]@(s.head('wrist'+side)-s.head('finger3-1'+side)); d/=np.linalg.norm(d); ax=ax*.35+d*-.9*(1 if side=='.L' else -1)*sg*(1 if side=='.L' else -1); ax/=np.linalg.norm(ax); k=st['thumb'][int(b[8])-1]
                r=Rt.from_rotvec(ax*np.radians(k*t)*sg).as_matrix()
            hp=(M@np.append(h,1))[:3]; X=np.eye(4); X[:3,:3]=r; X[:3,3]=hp-r@hp; G[b]=X@M
        s.G=G; return np.stack([G[b] for b in BN])
    def skin(s,G,P=None,Wt=None):
        P=s.P if P is None else P; Wt=WM if Wt is None else Wt; H=np.c_[P,np.ones(len(P))]; M=(Wt@G.reshape(len(G),16)).reshape(-1,4,4); return np.einsum('nij,nj->ni',M,H)[:,:3]
D=np.pi/180
def fwd(a,x=0): return [x,-np.cos(a*D),-np.sin(a*D)]
STANCE=dict(aim={'upperleg01.L':('lowerleg01',fwd(50,-.12)),'upperleg01.R':('lowerleg01',fwd(50,-.12)),'lowerleg01.L':('foot',fwd(-26,-.05)),'lowerleg01.R':('foot',fwd(-26,-.05)),
 'upperarm01.L':('lowerarm01',[-.42,-.72,-.55]),'upperarm01.R':('lowerarm01',[-.42,-.72,-.55]),'lowerarm01.L':('wrist',[-.02,-.18,-.95]),'lowerarm01.R':('wrist',[-.02,-.18,-.95]),'wrist.L':('finger3-1',[.05,-.14,-.98]),'wrist.R':('finger3-1',[.05,-.14,-.98])},
 bend={'spine05':-13,'spine03':-13,'spine01':-11,'neck01':9,'head':19},curl=[58,78,45],thumb=[30,38,48],sg=-1,twist=-65)
