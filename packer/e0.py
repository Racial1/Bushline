"""Makes assets/www/e0.json: gas stations in the US and Canada that sell ethanol-free gasoline.
Usage: python e0.py <pure-gas.kml>, or with no file name to download it. Source: Pure-Gas.org, a list its visitors keep up, CC BY-NC 4.0.
It stays a list of its own, never mixed into the region files: those are ODbL, which allows commercial use, and this list does not.
Out: {"date": day it was copied, "s": [name, address, phone, octane ratings, lon*1e5, lat*1e5, ...]}, from west to east."""
import sys, os, re, json, html, time, urllib.request
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/www/e0.json'); URL='https://www.pure-gas.org/download/pure-gas.kml'
BOX=(-180,17,-50,72)
def clean(s): return re.sub(r'\s+',' ',html.unescape(html.unescape(s))).strip(' ,;')
def stations(kml):
    """Every usable entry as (id, name, address, phone, octane ratings, lon, lat)."""
    for m in re.finditer(r'<Placemark id="(\d+)">(.*?)</Placemark>',kml,re.S):
        b=m[2]; g=lambda t:(re.search(f'<{t}>(.*?)</{t}>',b,re.S) or ['',''])[1]
        try: x,y=(float(v) for v in g('coordinates').split(',')[:2])
        except ValueError: continue
        if not(BOX[0]<=x<=BOX[2] and BOX[1]<=y<=BOX[3]): continue
        d=clean(g('description')); i=d.find('; ethanol-free ')
        if i<0: continue
        adr=d[:i]; tel=clean(g('phoneNumber')); adr=re.sub(r', NF$',', NL',clean(adr[:-len(tel)] if tel and adr.endswith(tel) else adr))
        oct_=[n for n in re.findall(r'\b\d{2,3}\b',re.search(r'((?: \d{2,3}\b)*)$',d[i+15:].split(';')[0])[1]) if 85<=int(n)<=118]
        tel=re.sub(r'\D','',tel); tel=tel[1:] if len(tel)==11 and tel[0]=='1' else tel
        yield int(m[1]),clean(g('name')),adr,tel if len(tel)==10 else '','/'.join(sorted(set(oct_),key=int)),x,y
def near(a,b): return abs(a[6]-b[6])<.0004 and abs(a[5]-b[5])<.0005
def main():
    k=open(sys.argv[1],encoding='utf8').read() if len(sys.argv)>1 else urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'Bushline list builder (+https://github.com/Racial1/Bushline)'}),timeout=90).read().decode('utf8')
    L=sorted(stations(k),key=lambda s:-s[0]); by={}; n=0
    # Listed twice at one spot: the newer entry counts.
    for s in L:
        c=(round(s[5]*100),round(s[6]*100)); around=[o for i in(-1,0,1) for j in(-1,0,1) for o in by.get((c[0]+i,c[1]+j),[])]
        if any(near(s,o) for o in around): n+=1; continue
        by.setdefault(c,[]).append(s)
    S=sorted((s for l in by.values() for s in l),key=lambda s:(s[5],s[6]))
    if len(S)<10000: raise SystemExit(f'Only {len(S)} stations came back, so the old list stays')
    with open(OUT,'w',encoding='utf8') as f: f.write('{"from":"Pure-Gas.org, changed","licence":"CC BY-NC 4.0, non-commercial use only: see e0-LICENSE.txt","date":"'+time.strftime('%Y-%m-%d')+'","s":[\n'+',\n'.join(json.dumps([s[1],s[2],s[3],s[4],round(s[5]*1e5),round(s[6]*1e5)],ensure_ascii=False,separators=(',',':'))[1:-1] for s in S)+'\n]}\n')
    print(f'{len(S):,} stations, {n} listed twice, {os.path.getsize(OUT)//1000} KB, {sum(not s[4] for s in S)} with no octane rating')
if __name__=='__main__': main()
