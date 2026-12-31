from drape import *
import copy,os
SIMP=['pelvis','chest','head','uarmL','uarmR','farmL','farmR','thighL','thighR','shinL','shinR']
def simp(n):
    s='L' if n.endswith('.L') else 'R'; v=np.zeros(11); i=SIMP.index
    if re.match('root|pelvis',n): v[0]=1
    elif n=='spine05': v[0]=.65;v[1]=.35
    elif n=='spine04': v[0]=.3;v[1]=.7
    elif re.match('spine|clav|shoulder|breast|neck01',n): v[1]=1
    elif n=='neck02': v[1]=.5;v[2]=.5
    elif n.startswith('upperarm'): v[i('uarm'+s)]=1
    elif re.match('lowerarm|wrist|finger|metac',n): v[i('farm'+s)]=1
    elif n.startswith('upperleg'): v[i('thigh'+s)]=1
    elif re.match('lowerleg|foot|toe',n): v[i('shin'+s)]=1
    else: v[2]=1
    return v
SM=np.stack([simp(n) for n in BN])
def pt(f,j,b=None): b=b or j; return (f.G[b]@np.append(f.J[j+'____head'],1))[:3]
def cliproot(P,F,W,s):
    import drape
    # like clip, but keeps every piece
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
    F=np.array(out); u=np.unique(F); m=np.zeros(len(P),int); m[u]=np.arange(len(u)); return np.array(P)[u],m[F],np.array(W)[u]
def rays(P,F,O,Dn):
    """outermost hit along each ray"""
    a=P[F[:,0]];e1=P[F[:,1]]-a;e2=P[F[:,2]]-a; R=[]
    for o,d in zip(O,Dn):
        h=np.cross(d,e2); q=(e1*h).sum(1); q=np.where(np.abs(q)<1e-12,1e-12,q); s=o-a; u=(s*h).sum(1)/q; k=np.cross(s,e1); v=(k@d)/q; t=(e2*k).sum(1)/q; ok=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(t>0); R.append(o+d*t[ok].min() if ok.any() else np.full(3,np.nan))
    return np.array(R)
def ribbon(H,ctr,w,lift):
    H=H[~np.isnan(H).any(1)]
    for _ in range(6): H[1:-1]=.5*H[1:-1]+.25*(H[:-2]+H[2:])
    t=np.gradient(H,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; n=H-ctr(H); n-=(n*t).sum(1)[:,None]*t; n/=np.linalg.norm(n,axis=1)[:,None]; s=np.cross(n,t)
    V=np.concatenate([H-s*w+n*lift*.3,H-s*w*.8+n*lift,H+s*w*.8+n*lift,H+s*w+n*lift*.3]); m=len(H); F=[]
    for r in range(3):
        for i in range(m-1): a=r*m+i; F+=[(a,a+1,a+m),(a+1,a+m+1,a+m)]
    return V,np.array(F)
def bake(sex):
    f=Fig(sex,height=HT[sex],muscle=.6); st=copy.deepcopy(STANCE); x=-.05
    for _ in range(8):
        for s in 'LR':
            for b in ['upperleg01.','lowerleg01.']: st['aim'][b+s][1][0]=x
        f.pose(1.,st); a=pt(f,'foot.L')[0]; x-= (a+.15)*1.05   # feet as wide as the skis
    import pose; pose.STANCE.clear(); pose.STANCE.update(st)
    parts=[]; J=garment(f,'jacket'); Pn=garment(f,'pants'); M=f.pose(1.); body=f.skin(M)[:13380]; BT=tris(F4[(F4<13380).all(1)]); bn=normals(body,BT)
    off=-np.r_[0,(pt(f,'foot.L')+pt(f,'foot.R'))[1:]/2]+[0,.125,.05]; hip=f.head('upperleg01.L')[1]
    print(sex,'ankles',pt(f,'foot.L').round(3),'x',round(x,3))
    # tuck the pants under the jacket: anything outside it near the hem goes back inside
    tr=cKDTree(J['X']); jn=normals(J['X'],J['T']); d,i=tr.query(Pn['X']); q=((Pn['X']-J['X'][i])*jn[i]).sum(1); m=(d<.04)&(q>-.006)&(Pn['X'][:,1]>0)&(Pn['rest'][:,1]>hip-.02); Pn['X'][m]-=(q[m]+.006)[:,None]*jn[i][m]
    def add(P,F,N,W,col,kind): W=np.asarray(W)@SM if W.shape[1]==len(BN) else W; parts.append((P+off,F,N,W,col,kind))
    X,T_,w=J['X'],J['T'],J['w']; N=normals(X,T_); arm=J['wg'][:,2]+J['wg'][:,3]; fl=np.where(arm>.5,(.90-J['al'])*.5,J['rest'][:,1]-(hip+.034)); W=np.c_[w@SM,N]
    for sg,c in [(1,1),(-1,2)]:
        p,t,ww=cliproot(X,T_,W,fl*sg); add(p,t,ww[:,11:],ww[:,:11],c,0)
    X2,T2,w2=Pn['X'],Pn['T'],Pn['w']; add(X2,T2,normals(X2,T2),w2,3,0)
    # the zip follows the jacket
    core=T_[(arm[T_]<.45).all(1)]; tj=cKDTree(X); sh=pt(f,'upperarm01.L','shoulder01.L'); sp1=pt(f,'spine01'); sp3=pt(f,'spine03'); wd=lambda V:(w@SM)[tj.query(V)[1]]
    nk=pt(f,'neck01'); hemy=X[(arm<.3)][:,1].min(); ys=np.linspace(hemy+.012,X[:,1].max()-.015,70); O=np.c_[np.zeros(70),ys,np.full(70,-1.)]; H=rays(X,core,O,np.tile([0,0,1.],(70,1))); axis=lambda V:np.c_[np.zeros(len(V)),V[:,1],np.full(len(V),(sp1[2]+sp3[2])/2)]
    V,F=ribbon(H,axis,.006,.0035); add(V,F,None,wd(V),4,1)
    # gloves and face from the body itself
    names=NM[:13380]; Q=F4[(F4<13380).all(1)]
    al=np.zeros(13380)
    for s in ['.L','.R']: a=f.head('lowerarm01'+s);b=f.head('wrist'+s); m=GR[:13380]=='arm'+s[1]; al[m]=(f.P[:13380][m]-a)@(b-a)/((b-a)@(b-a))
    def sub(mask,infl,col,kind,it=0,dbl=False):
        q=Q[mask[Q].all(1)]; u=np.unique(q); mp=np.zeros(13380,int); mp[u]=np.arange(len(u)); P=body[u].copy(); F=mp[q]; ww=WM[:13380][u].toarray()
        if dbl: P,F,(ww,)=subdiv(P,F,[ww])
        T1=tris(F); L,_=tlap(len(P),T1); P=P+normals(P,T1)*infl
        for _ in range(it): P=.5*P+.5*(L@P)
        add(P,T1,normals(P,T1),ww,col,kind); return P
    hd=np.isin(GR[:13380],['head'])&(f.P[:13380,1]>f.head('neck01')[1]-.03)
    def hull(mask,infl,sig,step,col,kind,squash=None):
        P=body[mask]; T1=BT[mask[BT].all(1)]; lo=P.min(0)-.05; hi=P.max(0)+.05; ax=[np.arange(lo[k],hi[k],step) for k in range(3)]; g=np.stack(np.meshgrid(*ax,indexing='ij'),-1); q=g.reshape(-1,3); tr=cKDTree(P); d,i=tr.query(q,k=4); n=bn[mask]; s=((q[:,None]-P[i])*n[i]).sum(2).mean(1); D=gaussian_filter((np.where((s<0)&(d[:,0]<.05),-d[:,0],d[:,0])-infl).reshape(g.shape[:3]),sig)
        V,F,_,_=marching_cubes(D,0,spacing=(step,)*3); V=V+lo; F=F[:,::-1]
        if normals(V,F)[np.argmax(V[:,1])][1]<0: F=F[:,::-1]
        L,_=tlap(len(V),F)
        for _ in range(3): V=.5*V+.5*(L@V)
        ww=np.asarray(WM[:13380][mask].todense())[tr.query(V)[1]]; add(V,F,normals(V,F),ww,col,kind)
    for z in 'LR': hull((al>.86)&(GR[:13380]=='arm'+z)&~np.array([bool(re.match('finger1-[23]',n)) for n in NM[:13380]]),.014,2.8,.006,6,0)
    hull(hd,.012,3.0,.008,7,0)
    hp=body[np.char.startswith(names.astype(str),'head')|(hd&(f.P[:13380,1]>f.head('head')[1]))]; info=dict(hood=[(pt(f,'neck01')+off).round(4).tolist()],top=float(hp[:,1].max()+off[1]),half=float(np.abs(hp[:,0]).max()),front=float(hp[:,2].min()+off[2]),back=float(hp[:,2].max()+off[2]),eye=(pt(f,'eye.L')+off).round(4).tolist())
    joints={k:(pt(f,*v)+off).round(4).tolist() for k,v in dict(hipL=('upperleg01.L',),hipR=('upperleg01.R',),kneeL=('lowerleg01.L',),kneeR=('lowerleg01.R',),ankleL=('foot.L',),ankleR=('foot.R',),waist=('spine04',),shoulderL=('upperarm01.L',),shoulderR=('upperarm01.R',),elbowL=('lowerarm01.L',),elbowR=('lowerarm01.R',),wristL=('wrist.L',),wristR=('wrist.R',),gripL=('finger3-2.L',),gripR=('finger3-2.R',),knuckL=('finger3-1.L',),knuckR=('finger3-1.R',),in2L=('finger2-1.L',),in5L=('finger5-1.L',),in2R=('finger2-1.R',),in5R=('finger5-1.R',),tipL=('finger3-3.L',),tipR=('finger3-3.R',),neck=('neck02',),head=('head',)).items()}
    info.update(joints=joints,hem=float(hemy+off[1])); return parts,info
def write(sex,parts,info):
    P=[];N=[];I=[];BI=[];BWt=[];C=[];K=[];n=0
    for p,t,nn,w,c,k in parts:
        nn=normals(p,t) if nn is None else nn; nn=nn/np.maximum(1e-9,np.linalg.norm(nn,axis=1))[:,None]; o=np.argsort(-w,1)[:,:4]; v=np.take_along_axis(w,o,1); v/=v.sum(1)[:,None]; v=np.round(v*255).astype(int); v[:,0]+=255-v.sum(1)
        P.append(p);N.append(nn);I.append(t+n);BI.append(o);BWt.append(v);C.append(np.full(len(p),c));K.append(np.full(len(p),k)); n+=len(p)
    P=np.concatenate(P);lo=P.min(0);hi=P.max(0);q=np.round((P-lo)/(hi-lo)*65535).astype('<u2'); I=np.concatenate(I).astype('<u2'); assert n<65536
    head=dict(n=n,i=I.size,lo=lo.round(5).tolist(),hi=hi.round(5).tolist(),**info); h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*(-(len(h)+4)%4)
    out=struct.pack('<I',len(h))+h+q.tobytes(); out+=b'\0'*(-len(out)%4); out+=I.tobytes(); out+=np.round(np.concatenate(N)*127).astype('i1').tobytes()+np.concatenate(BI).astype('u1').tobytes()+np.concatenate(BWt).astype('u1').tobytes()+np.concatenate(C).astype('u1').tobytes()+np.concatenate(K).astype('u1').tobytes()
    import os; os.makedirs('game/data/people',exist_ok=True); open(f'game/data/people/{sex}.bin','wb').write(out); print(sex,n,I.size//3,len(out),len(gzip.compress(out)),{k:v for k,v in info.items() if k!='joints'}); print(info['joints'])
if __name__=='__main__':
    figs=[]
    for sex in sys.argv[1:]:
        parts,info=bake(sex); write({'male':'man','female':'woman'}[sex],parts,info); COL={1:0xe4572e,2:0x5c2010,3:0x1a56c4,4:0x11151b,5:0x1c212b,6:0x1c2027,7:0xe2ab88}
        figs.append([dict(p=np.round(p,4).ravel().tolist(),i=t.ravel().tolist(),c=COL[c]) for p,t,_,_,c,_ in parts])
    json.dump(dict(figs=figs,views=[[0,1.2,3.6,.9],[.9,1.2,-3.5,.9],[3.6,1.1,0,.9],[-2,1.3,2.9,.9]]),open(os.environ.get('PREVIEW',os.devnull),'w'))
