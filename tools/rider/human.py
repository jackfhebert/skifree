from pack import *
import re
BM,B=load('base.pack'); TM,T=load('targets.pack')
W=json.load(open(A+'web/index.json'))['targets']
def target(n):
    if n in TM['targets']: s,c,k=TM['targets'][n]; t=T
    else:
        m,t=load('web/targets/'+W[n]); s,c,k=m['targets'][n]
    if n in TM['targets']:
        idx=np.cumsum(t['idx'][s:s+c].astype(np.int64))&0xffff
    else: idx=np.cumsum(t['idx'][s:s+c].astype(np.int64))&0xffff
    d=[]
    for a in 'xyz':
        v=(t[a+'lo'][s:s+c].astype(np.int64)|(t[a+'hi'][s:s+c].astype(np.int64)<<8)); v=np.cumsum(v)&0xffff; d.append(np.where(v>32767,v-65536,v)*k)
    return idx,np.stack(d,1)
def lerp3(v,a,b,c): return [(a,1-2*v),(b,2*v)] if v<.5 else [(b,2-2*v),(c,2*v-1)]
def person(sex,muscle=.6,weight=.45,height=.5,prop=.8,cup=.45,firm=.6,extra={}):
    P=B['positions'].reshape(-1,3).astype(float).copy(); L={f'macrodetails/caucasian-{sex}-young':1.}
    def add(n,w):
        if abs(w)>1e-5: L[n]=L.get(n,0)+w
    for m,mw in lerp3(muscle,'minmuscle','averagemuscle','maxmuscle'):
        for w,ww in lerp3(weight,'minweight','averageweight','maxweight'):
            c=mw*ww; s=f'{sex}-young-{m}-{w}'; add('macrodetails/universal-'+s,c); h=2*height-1; add(f"macrodetails/height/{s}-{'min' if h<0 else 'max'}height",c*abs(h)); p=2*prop-1; add(f"macrodetails/proportions/{s}-{'uncommon' if p<0 else 'ideal'}proportions",c*abs(p))
            if sex=='female':
                for t,tw in lerp3(cup,'mincup','averagecup','maxcup'):
                    for f,fw in lerp3(firm,'minfirmness','averagefirmness','maxfirmness'):
                        if (t,f)!=('averagecup','averagefirmness'): add(f'breast/{s}-{t}-{f}',c*tw*fw)
    L.update(extra); miss=[]
    for n,w in L.items():
        try: i,d=target(n)
        except KeyError: miss.append(n); continue
        P[i]+=d*w
    J={k:P[v].mean(0) for k,v in BM['joints'].items()}
    return P,J,miss
if __name__=='__main__':
    print(BM.keys()); print([ (b['name'],b['parent']) for b in BM['bones'] if not re.match('finger|metac|toe|oculi|orbi|leva|risor|temp|ton|special|jaw|oris',b['name'])])
    print(list(TM['targets'])[:3],[k for k in TM['targets'] if 'height' in k][:4])
    for s in ['male','female']:
        P,J,m=person(s); b=P[:13380]; print(s,m[:3],b.min(0),b.max(0)); print({k:np.round(J[k+'____head'],2).tolist() for k in ['root','spine05','spine03','spine01','neck01','head','upperarm01.L','lowerarm01.L','wrist.L','upperleg01.L','lowerleg01.L','foot.L']})
