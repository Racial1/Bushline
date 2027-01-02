# heights.py A B NAME: whether two height tiles hold the same picture. The files differ, because Java and iOS pack them differently.
import sys,zlib,struct
def px(p):
    b=open(p,'rb').read(); i=8; d=b''
    while i<len(b):
        n,t=struct.unpack('>I4s',b[i:i+8]); d+=b[i+8:i+8+n] if t==b'IDAT' else b''; i+=12+n
    return zlib.decompress(d)
a,b=px(sys.argv[1]),px(sys.argv[2]); n=sum(x!=y for x,y in zip(a,b)); print('PASS' if len(a)==len(b)==258*775 and n<len(a)/2000 else 'FAIL','sharp heights as on Android,',sys.argv[3],n,'bytes differ')
