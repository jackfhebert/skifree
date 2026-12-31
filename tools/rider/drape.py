import sys,time
from pose import *
from numba import njit
from scipy.spatial import cKDTree
F4=B['faceVerts'].reshape(-1,4).astype(int); dom=np.asarray(WM.argmax(1)).ravel(); NM=np.array(BN)[dom]
def grp(n):
    s='L' if n.endswith('.L') else 'R'
    if re.match('upperarm|lowerarm|wrist|finger|metac',n): return 'arm'+s
    if re.match('upperleg|lowerleg|foot|toe',n): return 'leg'+s
    if re.match('spine|clav|shoulder|breast',n): return 'torso'
    if re.match('root|pelvis',n): return 'hip'
    return 'head'
GR=np.array([grp(n) for n in NM])
def normals(P,F):
    a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; n=np.cross(b-a,c-a); N=np.zeros_like(P)
    for k in range(3): np.add.at(N,F[:,k],n)
    return N/np.maximum(1e-12,np.linalg.norm(N,axis=1))[:,None]
def tris(Q): return np.r_[Q[:,[0,1,2]],Q[:,[0,2,3]]]
def subdiv(P,Q,extra):
    """one round of splitting every quad in four; extra: per-vertex arrays averaged along"""
    E=np.sort(np.r_[Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]],1); u,inv=np.unique(E,axis=0,return_inverse=True); inv=inv.ravel(); n=len(P); m=len(Q); e=n+inv.reshape(4,m).T; c=n+len(u)+np.arange(m)
    f=lambda X:np.r_[X,X[u].mean(1),X[Q].mean(1)]
    q=np.r_[np.c_[Q[:,0],e[:,0],c,e[:,3]],np.c_[e[:,0],Q[:,1],e[:,1],c],np.c_[c,e[:,1],Q[:,2],e[:,2]],np.c_[e[:,3],c,e[:,2],Q[:,3]]]
    return f(P),q,[f(x) for x in extra]
def lap(n,Q):
    E=np.unique(np.sort(np.r_[Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]],1),axis=0); A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr(); return sp.diags(1/np.maximum(1,np.asarray(A.sum(1)).ravel()))@A,E
def border(Q):
    e=np.r_[Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]; s=np.sort(e,1); u,c=np.unique(s,axis=0,return_counts=True); return np.unique(u[c==1]),u[c==1]
@njit(cache=True,fastmath=True)
def solve(X,V,E,L,ks,H,HL,kb,dt,its,CP,CN,thick,pin,pinX,grav,floor):
    n=len(X); Y=X.copy()
    for i in range(n):
        V[i,1]-=grav*dt
        for k in range(3): V[i,k]*=.97; X[i,k]+=V[i,k]*dt
    for it in range(its):
        for e in range(len(E)):
            a,b=E[e]; dx=X[b,0]-X[a,0];dy=X[b,1]-X[a,1];dz=X[b,2]-X[a,2]; d=(dx*dx+dy*dy+dz*dz)**.5+1e-9; c=(d-L[e])/d*.5*ks[e]
            X[a,0]+=dx*c;X[a,1]+=dy*c;X[a,2]+=dz*c;X[b,0]-=dx*c;X[b,1]-=dy*c;X[b,2]-=dz*c
        for e in range(len(H)):
            a,b=H[e]; dx=X[b,0]-X[a,0];dy=X[b,1]-X[a,1];dz=X[b,2]-X[a,2]; d=(dx*dx+dy*dy+dz*dz)**.5+1e-9; c=(d-HL[e])/d*.5*kb
            if d>HL[e]: c*=.3
            X[a,0]+=dx*c;X[a,1]+=dy*c;X[a,2]+=dz*c;X[b,0]-=dx*c;X[b,1]-=dy*c;X[b,2]-=dz*c
        for i in range(n):
            for j in range(CP.shape[1]):
                d=0.
                for k in range(3): d+=(X[i,k]-CP[i,j,k])*CN[i,j,k]
                if d<thick[i]:
                    for k in range(3): X[i,k]+=(thick[i]-d)*CN[i,j,k]
            if pin[i]>0:
                for k in range(3): X[i,k]+=(pinX[i,k]-X[i,k])*pin[i]
    for i in range(n):
        for k in range(3): V[i,k]=(X[i,k]-Y[i,k])/dt

from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
def clip(P,F,W,s):
    """keep the part of the surface where s>0, cutting triangles cleanly"""
    P=list(P);W=list(W);s=list(s);out=[];new={}
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in new: u=s[a]/(s[a]-s[b]); new[k]=len(P); P.append(P[a]+(P[b]-P[a])*u); W.append(W[a]+(W[b]-W[a])*u); s.append(0.)
        return new[k]
    for f in F:
        q=[]
        for i in range(3):
            a,b=f[i],f[(i+1)%3]
            if s[a]>=0: q.append(a)
            if (s[a]>=0)!=(s[b]>=0): q.append(mid(a,b))
        for i in range(1,len(q)-1): out.append((q[0],q[i],q[i+1]))
    F=np.array(out); P=np.array(P);W=np.array(W);s=np.array(s)
    n=len(P); A=sp.coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(n,n)); c,l=sp.csgraph.connected_components(A,False); F=F[l[F[:,0]]==np.bincount(l[F[:,0]]).argmax()]; u=np.unique(F); m=np.zeros(n,int); m[u]=np.arange(len(u)); return P[u],m[F],W[u],s[u]
def tlap(n,F):
    E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),axis=0); A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr(); return sp.diags(1/np.maximum(1,np.asarray(A.sum(1)).ravel()))@A,E
def tborder(F):
    e=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1); u,c=np.unique(e,axis=0,return_counts=True); return np.unique(u[c==1])
def weld(P,F,W,tol):
    """merge the shortest edges so no triangle is tiny"""
    for _ in range(6):
        e=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),axis=0); l=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1); b=np.zeros(len(P),bool); b[tborder(F)]=1; e=e[np.argsort(l)][:(l<tol).sum()]; used=np.zeros(len(P),bool); m=np.arange(len(P)); N=[set() for _ in range(len(P))]
        for a,c,d in F: N[a]|={c,d};N[c]|={a,d};N[d]|={a,c}
        k=0
        for a,c in e:
            if b[a]!=b[c] and b[c]: a,c=c,a
            if used[a] or used[c] or (b[a] and b[c]) or len(N[a]&N[c])!=2: continue
            m[c]=a; k+=1
            if not b[a]: P[a]=(P[a]+P[c])/2; W[a]=(W[a]+W[c])/2
            for z in N[a]|N[c]: used[z]=1
        F=m[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
        if not k: break
    u=np.unique(F); m=np.zeros(len(P),int); m[u]=np.arange(len(u)); return P[u],m[F],W[u]
LAB=['torso','hip','armL','armR','legL','legR','head']; GM=np.stack([[grp(b)==z for b in BN] for z in LAB],1).astype(float)
def shell(f,kind,step=.0105):
    P=f.P[:13380]; Q=F4[(F4<13380).all(1)]; BT=tris(Q); N=normals(P,BT); hip=f.head('upperleg01.L')[1]
    use=~np.isin(GR[:13380],['head']) if kind=='pants' else np.ones(13380,bool)
    use&=~np.array([bool(re.match('finger|metac',n)) for n in NM[:13380]])
    lo=P[use].min(0)-.09; hi=P[use].max(0)+.09
    if kind=='pants': hi[1]=hip+.22; a=np.abs(P[GR[:13380]=='legL'][:,0]).max()+.1; lo[0]=-a;hi[0]=a
    else: lo[1]=hip-.12
    ax=[np.arange(lo[k],hi[k],step) for k in range(3)]; g=np.stack(np.meshgrid(*ax,indexing='ij'),-1); sh=g.shape[:3]; q=g.reshape(-1,3); tr=cKDTree(P); d,i=tr.query(q,k=4); s=(((q[:,None]-P[i])*N[i]).sum(2)).mean(1); D=np.where(s<0,-d[:,0],d[:,0])
    WB=np.asarray(WM[:13380].todense()); wq=WB[i[:,0]]@GM
    # looseness: how far the cloth stands off
    y=q[:,1]; arm=wq[:,2]+wq[:,3]; leg=wq[:,4]+wq[:,5]; al=np.zeros(len(q))
    for z in ['.L','.R']: a=f.head('upperarm01'+z); w=f.head('wrist'+z); m=(q[:,0]*a[0])>0; al=np.where(m,np.clip((q-a)@(w-a)/((w-a)@(w-a)),0,1),al)
    kn=f.head('lowerleg01.L')[1]
    if kind=='jacket': e=.038+.005*np.clip((hip+.3-y)/.3,0,1)*(1-arm)-arm*(.012+.008*al)
    else: e=.024-.016*np.clip((y-hip-.0)/.05,0,1)+.006*np.clip((hip-y)/.25,0,1)+.011*np.clip((kn+.12-y)/.35,0,1)
    if f.sex=='female':   # a closer cut, drawn in at the waist
        wa=f.head('spine04')[1]+.04; e=e-(.010*np.clip((y-hip-.05)/.08,0,1)+.016*np.exp(-((y-wa)/.08)**2))*(1-arm)-.004*arm if kind=='jacket' else e-.007
    if kind=='jacket':   # and it hangs straight across the seat
        m=np.clip((hip+.10-y)/.06,0,1)*(1-arm)*(q[:,2]>0); G=D.reshape(sh); S_=gaussian_filter(G,(6,3,2)); D=(G*(1-m.reshape(sh))+(S_-.006)*m.reshape(sh)).ravel()
    D=gaussian_filter((D-e).reshape(sh),2.3 if kind=='jacket' else 1.8)
    V,F,_,_=marching_cubes(D,0,spacing=(step,)*3); V=V+lo; F=F[:,::-1]
    d,i=tr.query(V,k=6); wt=1/(d+.004)**2; wt/=wt.sum(1)[:,None]; W=np.einsum('nk,nkb->nb',wt,WB[i])
    if normals(V,F)[np.argmax(V[:,1])][1]<0: F=F[:,::-1]
    wg=W@GM; arm=wg[:,2]+wg[:,3]; Y=V[:,1]
    if kind=='jacket':
        cut=Y-(hip+.005)
        for z in ['.L','.R']:
            a=f.head('lowerarm01'+z); w=f.head('wrist'+z); m=(arm>.5)&(V[:,0]*a[0]>0); cut=np.where(m,((.97-(V-a)@(w-a)/((w-a)@(w-a)))*np.linalg.norm(w-a)),cut)
        nk=f.head('neck01'); m=(arm<.2)&(Y>nk[1]-.1); cut=np.where(m,np.minimum(cut,nk[1]+.075-(V[:,2]-nk[2])*-.25-Y),cut)
    else: cut=np.minimum(Y-.17,hip+.10-Y)
    LM,_=tlap(len(V),F)
    V,F,W,cut=clip(V,F,W,cut); V,F,W=weld(V,F,W,step*.55); n=len(V); LM,E=tlap(n,F); b=tborder(F)
    for _ in range(5): X=.5*V+.5*(LM@V); X[b]=V[b]; V=X
    for _ in range(3): W=.5*W+.5*(LM@W)
    return V,F,W
def garment(fig,kind,steps=90):
    f=fig; X,T3,w=shell(f,kind); n=len(X); LM,E=tlap(n,T3); hip=f.head('upperleg01.L')[1]; wg=w@GM; arm=wg[:,2]+wg[:,3]; G0=X.copy(); BT=tris(F4[(F4<13380).all(1)]); g=GR[:13380]
    d=G0[E[:,1]]-G0[E[:,0]]; L=np.linalg.norm(d,axis=1); la=np.tile([0.,1,0],(n,1)); al=np.zeros(n); em=E[:,0]
    for s,k in [('.L',2),('.R',3)]:
        v=f.head('wrist'+s)-f.head('upperarm01'+s); l=np.linalg.norm(v); v/=l; m=wg[:,k]>.5; la[m]=v; al[m]=((X[m]-f.head('upperarm01'+s))@v)/l
    ax=np.abs((d*la[em]).sum(1))/np.maximum(L,1e-9); a=arm[E].mean(1); y=X[E].mean(1)[:,1]
    if kind=='jacket':
        L*=1+ax**2*.012*a; cuff=np.clip((al[E].mean(1)-.93)/.05,0,1)*(a>.5); L*=1-(1-ax**2)*.3*cuff; hem=np.clip(1-(y-hip-.005)/.035,0,1)*(a<.5); L*=1-(1-ax**2)*.05*hem
    else: L*=1+ax**2*.01; 
    H=[];ed={}
    for p in T3:
        for i in range(3): ed.setdefault((min(p[i],p[(i+1)%3]),max(p[i],p[(i+1)%3])),[]).append(p[(i+2)%3])
    H=np.array([v for v in ed.values() if len(v)==2]); HL=np.linalg.norm(G0[H[:,1]]-G0[H[:,0]],axis=1)*1.0; ks=np.full(len(E),.9); thick=np.full(n,.008) if kind=='pants' else np.where(X[:,1]<hip+.09,.019,.012)*(1-arm)+.009*arm; wsp=sp.csr_matrix(w); Xc=G0.copy(); V=np.zeros_like(Xc)
    if kind=='pants': pin=np.clip(1-(hip+.10-X[:,1])/.03,0,1)*.7
    else: pin=np.clip(1-(f.head('neck01')[1]+.05-X[:,1])/.03,0,1)*(arm<.3)*.5+np.clip((al-.95)/.05,0,1)*.25*(arm>.5)
    prev=G0; core=np.isin(g,['torso','hip','head']); lg=wg[:,4]+wg[:,5]
    if kind=='jacket': parts=[(arm<.7,core|np.isin(g,['legL','legR'])),(wg[:,2]>.3,g=='armL'),(wg[:,3]>.3,g=='armR')]
    else: parts=[(lg<.7,core),(wg[:,4]>.3,g=='legL'),(wg[:,5]>.3,g=='legR')]
    pin=np.maximum(pin,.035)
    for st in range(steps):
        t=min(1,(st+1)/(steps*.5)); t=t*t*(3-2*t); M=f.pose(t); b=f.skin(M)[:13380]; bn=normals(b,BT); tgt=f.skin(M,G0,wsp); Xc+=tgt-prev; prev=tgt; CP=np.zeros((n,2,3)); CN=np.zeros((n,2,3))
        if kind=='pants':   # stiff ski boots inside the cuffs
            pass
        # nearest skin of the same part of the body; ignored when it is not squarely underneath
        for j,(who,skinm) in enumerate(parts):
            if not who.any(): continue
            tr=cKDTree(b[skinm]); _,i=tr.query(Xc[who],k=3); p=b[skinm][i].mean(1); nn=bn[skinm][i].mean(1); nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9; q=Xc[who]-p; tan=np.linalg.norm(q-(q*nn).sum(1)[:,None]*nn,axis=1); ok=tan<.03; ix=np.where(who)[0][ok]; k=0 if j in(0,3) else 1
            CP[ix,k]=p[ok]; CN[ix,k]=nn[ok]
        solve(Xc,V,E,L,ks,H,HL,BEND[kind],1/60,16,CP,CN,thick,pin,tgt,9.8,0.); V*=.92
    b_=tborder(T3); 
    for _ in range(7): Z=.5*Xc+.5*(LM@Xc); Z[b_]=Xc[b_]; Xc=Z
    return dict(X=Xc,T=T3,w=w,rest=G0,wg=wg,al=al,pin=pin)
BEND=dict(jacket=.35,pants=.35)
HT=dict(male=.557,female=.53)
