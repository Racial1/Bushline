"""Makes assets/www/areas.json: countries, provinces, states, regions, counties and districts, drawn as names on the map and found in search.
Usage: pip install pyshp; python areas.py <work folder>. Provinces, states and their outlines: Natural Earth (public domain). Counties and districts: GeoNames (CC BY 4.0), www.geonames.org.
Run towns.py first: a county or municipality that only repeats a town's name next to that town is left out.
Out: {"countries": [[name, lon, lat, west, south, east, north, [other names]], ...],
"areas": [[name, country (place in the list above), what it is, trail region id, lon, lat, west, south, east, north, zoom it is drawn from, [other names], [county, lon, lat, ...], [lon, lat, ... of more labels for it when zoomed in]], ...]}. All positions are degrees * 100. East may be above 180, where a place crosses the date line."""
import sys, os, json, zipfile, io, re, math, collections
import shapefile, parks, regions
W=os.path.abspath(sys.argv[1]); WWW=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/www/'); G='https://download.geonames.org/export/dump/'
NE='https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_1_states_provinces.zip'
# Label point, and other names people type.
COUNTRY={'CA':('Canada',-106,57,[]),'US':('United States',-98.5,39.6,['USA','US','United States of America','America']),'MX':('Mexico',-102.4,24,['México']),'AU':('Australia',134.5,-25.6,[]),'NZ':('New Zealand',171.2,-43.6,['Aotearoa']),
 'FR':('France',2.5,46.7,[]),'ES':('Spain',-3.6,40.2,['España']),'NL':('Netherlands',5.5,52.25,['Holland','Nederland']),'AT':('Austria',14.2,47.55,['Österreich']),'CH':('Switzerland',8.1,46.8,['Schweiz','Suisse','Svizzera']),'CZ':('Czechia',15.4,49.8,['Czech Republic','Česko']),'PT':('Portugal',-8.1,39.6,[]),'EE':('Estonia',25.6,58.7,['Eesti'])}
KIND={'CA':'Province','US':'State','MX':'State','AU':'State','NZ':'Region','FR':'Department','ES':'Province','NL':'Province','AT':'State','CH':'Canton','CZ':'Region','PT':'District','EE':'County'}
TERR={'Yukon','Northwest Territories','Nunavut','Northern Territory','Australian Capital Territory','Puerto Rico','US Virgin Islands'}
# Names as the OpenMapTiles map writes them, then what else the place is called.
NAME={'Ciudad de México':'Mexico City','México':'State of Mexico','Araba / Álava':'Álava','Community of Madrid':'Madrid','Plzeň-':'Plzeň','Mexico':'State of Mexico','Pyrenees-Atlantics':'Pyrénées-Atlantiques','Manawatū-Whanganui':'Manawatū-Whanganui','South Bohemian':'South Bohemia','South Moravian':'South Moravia','Central Bohemian':'Central Bohemia','Moravian-Silesian':'Moravia-Silesia'}
ALT={'Quebec':['Québec'],'District of Columbia':['Washington, D.C.','Washington DC'],'Mexico City':['Ciudad de México','CDMX','Distrito Federal'],'State of Mexico':['México','Estado de México'],'San Luis Potosí':['San Luis Potosi'],'Veracruz':['Veracruz de Ignacio de la Llave'],'Australian Capital Territory':['ACT'],'New South Wales':['NSW'],'British Columbia':['BC'],'Newfoundland and Labrador':['Newfoundland','Labrador'],'Prince Edward Island':['PEI'],
 'Brittany':['Bretagne'],'Normandy':['Normandie'],'Corsica':['Corse'],'Andalusia':['Andalucía'],'Catalonia':['Catalunya','Cataluña'],'Basque Country':['País Vasco','Euskadi'],'Castile and León':['Castilla y León'],'Castile-La Mancha':['Castilla-La Mancha'],'Navarre':['Navarra','Nafarroa'],'Balearic Islands':['Illes Balears'],'Asturias':['Principality of Asturias'],'Murcia':['Region of Murcia'],'Madrid':['Community of Madrid'],'Seville':['Sevilla'],'Biscay':['Bizkaia','Vizcaya'],
 'Lower Austria':['Niederösterreich'],'Upper Austria':['Oberösterreich'],'Tyrol':['Tirol'],'Carinthia':['Kärnten'],'Styria':['Steiermark'],'Vienna':['Wien'],'Grisons':['Graubünden'],'Geneva':['Genève'],'Lucerne':['Luzern'],'Lisbon':['Lisboa'],'Prague':['Praha'],'North Brabant':['Noord-Brabant'],'South Holland':['Zuid-Holland'],'North Holland':['Noord-Holland'],'Friesland':['Fryslân']}
REGION={'Bretagne':'Brittany','Normandie':'Normandy','Corse':'Corsica',"Provence-Alpes-Côte-d'Azur":"Provence-Alpes-Côte d'Azur",'Andalucía':'Andalusia','Aragón':'Aragon','Canary Is.':'Canary Islands','Castilla y León':'Castile and León','Castilla-La Mancha':'Castile-La Mancha','Cataluña':'Catalonia','Foral de Navarra':'Navarre','Islas Baleares':'Balearic Islands','País Vasco':'Basque Country','Valenciana':'Valencian Community'}
FAR={'GF','GP','MQ','RE','YT'}   # French regions overseas, where Bushline has nothing
SKIP=re.compile(r'\b(Auckland|Campbell|Antipodes|Kermadec|Snares|Three Kings) Islands$|^(Jervis Bay|Ashmore|Macquarie|Lord Howe|Bonaire|Sint Eustatius|Saba$)')
# Well-known regions of Australia that are not councils (GeoNames also lists tourism districts).
LAND={'Pilbara','Kimberley','Gippsland','Darling Downs','Illawarra','Riverland','Eyre Peninsula','Yorke Peninsula','Fleurieu Peninsula','Wimmera','Mallee','Snowy Mountains','Sunshine Coast','Central Coast','Kangaroo Island','Adelaide Hills','Clare Valley','Whitsundays','Limestone Coast'}
TIDY=re.compile(r'^(District Municipality of|United Counties of|Comtés unis de|Regional Municipality of) | \((NSW|Tas\.|SA|Vic\.|WA|Qld|ACT)\)$')
def merc(y): return math.degrees(math.log(math.tan(math.pi/4+math.radians(y)/2)))
def area_mid(shapes):
    A=X=Y=0
    for s,off in shapes:
        for a,b in zip(s.parts,list(s.parts[1:])+[len(s.points)]):
            r=s.points[a:b]
            for (x1,y1),(x2,y2) in zip(r,r[1:]): c=x1*y2-x2*y1; A+=c; X+=(x1+x2)*c; Y+=(y1+y2)*c
    return X/3/A,Y/3/A
def box(shapes):
    """West, south, east, north. A place on both sides of the date line runs on past 180."""
    P=[p for s,_ in shapes for p in s.points]; x=[p[0] for p in P]
    if max(x)-min(x)>180: x=[v+360 if v<0 else v for v in x]
    return min(x),min(p[1] for p in P),max(x),max(p[1] for p in P)
def zoom(b):   # the zoom at which it is about 80 pixels wide on the screen, so its name fits
    w=max(b[2]-b[0],(merc(min(b[3],83))-merc(b[1]))*.7); return round(max(3,min(8,math.log2(80*360/512/w))),1)
def more(shapes,x,y):
    """Points for the same name again, for when the map is zoomed in far enough that the middle of a big province is off the screen: about 330 km apart, and inside it."""
    o=[]; b=box(shapes)
    for i in range(math.ceil(b[1]/3),math.floor(min(b[3],72)/3)+1):
        la=i*3; dx=3/math.cos(math.radians(la))
        for j in range(math.ceil(b[0]/dx-.5*(i%2)),math.floor(b[2]/dx)+1):
            lo=(j+.5*(i%2))*dx; lo-=360*(lo>180); far=math.hypot((lo-x)*math.cos(math.radians(la)),la-y)
            if far>1.8 and all(any(parks.inside((lo+u,la+v),g) for g,_ in shapes) for u,v in((0,0),(.5,0),(-.5,0))): o+=[lo,la]
    return o
def main():
    os.makedirs(W,exist_ok=True); parks.W=W; z=parks.fetch('ne.zip',NE); cc=list(COUNTRY); near=collections.defaultdict(list)
    for _,_,a in json.load(open(WWW+'towns.json',encoding='utf8')):
        for i in range(0,len(a),4): near[parks.norm(a[i])].append((a[i+1]/1e3,a[i+2]/1e3))
    rows=[]; group=collections.defaultdict(list); vi=[]; big={}
    for r in shapefile.Reader(z).iterShapeRecords():
        d=r.record.as_dict(); c=d['iso_a2']
        if c=='VI': vi.append((r.shape,0)); continue
        if c=='PR': c='US'
        if c not in COUNTRY or c=='FR' and d['iso_3166_2'][-2:] in FAR or SKIP.search(d['name_en'] or d['name'] or ''): continue
        n=d['name'] if c in('US','CA') else d['name_en'] or d['name']
        if not n: continue
        n={'Québec':'Quebec'}.get(n) or ('Mexico City' if d['iso_3166_2']in('MX-DIF','MX-CMX') else NAME.get(n,n)); s=[(r.shape,0)]; x,y=float(d['longitude']),float(d['latitude'])
        rows.append((n,c,'Territory' if n in TERR else KIND[c],x,y,box(s))); big[c,n]=s
        if c in('FR','ES') and d['region']: group[c,REGION.get(d['region'],d['region'])].append((r.shape,0))
    rows.append(('US Virgin Islands','US','Territory',-64.8,18.05,box(vi)))
    for (c,n),s in group.items():
        rows=[q for q in rows if not(len(s)==1 and q[1]==c and q[5]==box(s))]; m=area_mid(s); rows.append((n,c,'Region' if c=='FR' else 'Autonomous community',*m,box(s)))
    # Counties and districts, under the province or state they are in.
    adm={}; sub=collections.defaultdict(list); drop=collections.Counter()
    for l in open(parks.fetch('admin1CodesASCII.txt',G+'admin1CodesASCII.txt'),encoding='utf8'): k,n=l.split('\t')[:2]; adm[k]=n
    first={(c,parks.norm(n)):n for n,c,*_ in rows}; lost=collections.Counter()
    for c in('CA','US','MX','AU','NZ'):
        done=collections.defaultdict(list)
        with zipfile.ZipFile(parks.fetch(c+'.zip',G+c+'.zip')) as q:
            for l in io.TextIOWrapper(q.open(c+'.txt'),encoding='utf8'):
                f=l.rstrip('\n').split('\t'); n=f[1].strip(); x,y=float(f[5]),float(f[4])
                if f[7]!='ADM2' and not(c=='AU' and f[7]=='RGN' and n in LAND) or n in('Toronto county','Halifax Regional Municipality') or c=='NZ' and n.endswith(' City'): continue
                whole=n!=TIDY.sub('',n) and not n.endswith(')'); n=TIDY.sub('',n).replace('Prescott et Russell','Prescott and Russell'); k=parks.norm(n)
                if not whole and any(abs(a-x)*math.cos(math.radians(y))<.35 and abs(b-y)<.35 for a,b in near[k]+near[parks.norm(re.sub(r'^(Village|Town|City) of ','',n))]): drop[c]+=1; continue
                if any(abs(a-x)<1 and abs(b-y)<1 for a,b in done[k]): continue
                done[k].append((x,y)); s=adm.get(c+'.'+f[10],''); s={'Washington, D.C.':'District of Columbia','México':'State of Mexico','Manawatu-Wanganui':'Manawatū-Whanganui'}.get(s,re.sub(r' (Region|District)$','',s) if c=='NZ' else s); s=first.get((c,parks.norm(s)))
                if not s: lost[c+' '+f[10]]+=1; continue
                if parks.norm(re.sub(r' (District|Region)$','',n))==parks.norm(s): continue
                sub[c,s].append((n,x,y))
    I=lambda v:round(v*100); A=[]
    for n,c,kind,x,y,b in sorted(rows,key=lambda r:(cc.index(r[1]),r[2] not in('Region','Autonomous community'),r[0])):
        s=regions.slug(n); id=s if s in regions.ALL else {'MX':'mexico','AU':'australia','NZ':'new-zealand'}.get(c,'')
        own=sub.pop((c,n),[]) if not(c in('FR','ES')) else []; A.append([n,cc.index(c),kind,id,I(x),I(y),*map(I,b),zoom(b),ALT.get(n,[]),[v for p in sorted(own) for v in (p[0],I(p[1]),I(p[2]))],[I(v) for v in more(big[c,n],x,y)] if zoom(b)<3.7 and (c,n) in big else []])
    C=[]
    for c,(n,x,y,o) in COUNTRY.items():
        m=[r for r in rows if r[1]==c and r[0] not in('Hawaii','Puerto Rico','US Virgin Islands','Chatham Islands','Canary Islands','Las Palmas','Santa Cruz de Tenerife','Azores','Madeira','Alaska')]
        C.append([n,I(x),I(y),I(min(r[5][0] for r in m)),I(min(r[5][1] for r in m)),I(max(r[5][2] for r in m)),I(max(r[5][3] for r in m)),o])
    dump=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    with open(WWW+'areas.json','w',encoding='utf8') as f: f.write('{"countries":[\n'+',\n'.join(map(dump,C))+'\n],"areas":[\n'+',\n'.join(map(dump,A))+'\n]}\n')
    print(len(C),'countries,',len(A),'provinces and the like,',sum(len(a[12])//3 for a in A),'counties and districts,',sum(len(a[13])//2 for a in A),'more labels,',os.path.getsize(WWW+'areas.json')//1000,'KB. Same as a town:',dict(drop),'No province:',dict(lost),'Left over:',list(sub))
if __name__=='__main__': main()
