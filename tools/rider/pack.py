import gzip,json,struct,numpy as np
import os
A=os.environ['PEOPLE']+'/'   # the assets folder of the ara3d-data npm package (MakeHuman data, CC0)
T=dict(Float32Array='<f4',Uint32Array='<u4',Uint16Array='<u2',Int16Array='<i2',Uint8Array='u1')
def load(p):
    b=open(A+p,'rb').read(); b=gzip.decompress(b) if b[:2]==b'\x1f\x8b' else b
    m,n=struct.unpack('<II',b[:8]); assert m==827344973; h=json.loads(b[8:8+n]); o=b[8+n:]
    return h['meta'],{a['name']:np.frombuffer(o,T[a['type']],a['length'],a['offset']) for a in h['arrays']}
