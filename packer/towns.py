"""Makes assets/www/towns.json: cities, towns and settlements, so search finds them with no region downloaded.
Usage: pip install pyshp; python towns.py <work folder>. Source: GeoNames (CC BY 4.0), www.geonames.org.
Every named settlement in Canada, Australia and New Zealand, those with a known population in the US, and 500 people or more in Mexico.
Out: [[state or province, trail region id, [name, lon*1000, lat*1000, size, ...]], ...]. Size: 0 unknown, 1 under 1,000, 2 under 10,000, 3 under 100,000, 4 under a million, 5 more."""
import sys, os, json, zipfile, io, re, collections
import parks, regions
W=os.path.abspath(sys.argv[1]); OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/www/towns.json'); G='https://download.geonames.org/export/dump/'
LEAST={'CA':0,'AU':0,'NZ':0,'US':1,'MX':500}; SKIP={'PPLH','PPLQ','PPLW','PPLCH'}   # historical, abandoned, destroyed
SAME={'Newfoundland and Labrador':'Newfoundland and Labrador','Yukon Territory':'Yukon','Mexico City':'Distrito Federal','State of Mexico':'México','México':'México','Washington, D.C.':'District of Columbia','Hawke\'s Bay Region':"Hawke's Bay"}
def main():
    parks.W=W; os.makedirs(W,exist_ok=True); have={a[0]:a[1] for a in json.load(open(os.path.join(os.path.dirname(OUT),'parks.json'),encoding='utf8'))}; norm={parks.norm(k):k for k in have}
    adm={}
    for l in open(parks.fetch('admin1CodesASCII.txt',G+'admin1CodesASCII.txt'),encoding='utf8'):
        k,n=l.split('\t')[:2]; adm[k]=n
    out=collections.defaultdict(list); odd=collections.Counter()
    for cc,least in LEAST.items():
        seen=collections.defaultdict(list); rows=[]
        with zipfile.ZipFile(parks.fetch(cc+'.zip',G+cc+'.zip')) as z:
            for l in io.TextIOWrapper(z.open(cc+'.txt'),encoding='utf8'):
                f=l.rstrip('\n').split('\t'); p=int(f[14] or 0)
                if f[6]!='P' or f[7] in SKIP or f[7]=='PPLX' and p<1000 or p<least and not f[7].startswith('PPLA'): continue
                rows.append((-p,f[1].strip(),float(f[5]),float(f[4]),cc+'.'+f[10]))
        for p,n,x,y,a in sorted(rows):
            if len(n)<2 or re.search(r'\b(mobile home|trailer) (park|court|village|estates)|subdivision',n,re.I): continue
            k=parks.norm(n)
            if any(abs(x-u)<.06 and abs(y-v)<.05 for u,v in seen[k]): continue
            seen[k].append((x,y)); s=adm.get(a,''); st=SAME.get(s) or norm.get(parks.norm(s)) or norm.get(parks.norm(re.sub(r' (Region|District|City)$','',s))) or norm.get(parks.norm(s+' District')) or norm.get(parks.norm(s+' City'))
            if not st: odd[cc+' '+a+' '+s]+=1; st=s or {'AU':'Australia','NZ':'New Zealand','MX':'Mexico','CA':'Canada','US':'United States'}[cc]
            p=-p; out[(st,have.get(st) or {'AU':'australia','NZ':'new-zealand','MX':'mexico'}.get(cc,''))].append((n,round(x*1000),round(y*1000),0 if not p else 1 if p<1e3 else 2 if p<1e4 else 3 if p<1e5 else 4 if p<1e6 else 5))
    J=[[a,b,[v for p in sorted(l) for v in p]] for (a,b),l in sorted(out.items())]
    with open(OUT,'w',encoding='utf8') as f: f.write('[\n'+',\n'.join(json.dumps(j,ensure_ascii=False,separators=(',',':')) for j in J)+'\n]\n')
    print(sum(len(j[2])//4 for j in J),'towns,',os.path.getsize(OUT)//1000,'KB in',len(J),'places. Not matched:',odd.most_common(12),'No region:',[j[0] for j in J if not j[1]])
if __name__=='__main__': main()
