"""Every region Bushline can offer: id -> (name, group, path on download.geofabrik.de)."""
import json
CA='Alberta,British Columbia,Manitoba,New Brunswick,Newfoundland and Labrador,Northwest Territories,Nova Scotia,Nunavut,Ontario,Prince Edward Island,Quebec,Saskatchewan,Yukon'
US='Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Puerto Rico,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,US Virgin Islands,Virginia,Washington,West Virginia,Wisconsin,Wyoming'
slug=lambda n:n.lower().replace(' ','-')
ALL={**{slug(n):(n,'Canada','canada/'+slug(n)) for n in CA.split(',')},**{slug(n):(n,'United States','us/'+slug(n)) for n in US.split(',')},'mexico':('Mexico','Mexico','mexico'),
     'australia':('Australia','Oceania','/australia-oceania/australia'),'new-zealand':('New Zealand','Oceania','/australia-oceania/new-zealand')}   # a path that starts with / is outside north-america
HOME=set(ALL)   # these keep the rules the app has always used
# The rest of the world, from Geofabrik's own index (30 Dec 2026). One word per country; =Name where the path does not read well.
WORLD={'Europe':('europe','albania andorra austria azores belarus belgium bosnia-herzegovina=Bosnia_and_Herzegovina bulgaria croatia cyprus czech-republic denmark estonia faroe-islands finland georgia=Georgia_(country) greece guernsey-jersey=Guernsey_and_Jersey hungary iceland ireland-and-northern-ireland=Ireland_and_Northern_Ireland isle-of-man=Isle_of_Man kosovo latvia liechtenstein lithuania luxembourg macedonia=North_Macedonia malta moldova monaco montenegro portugal romania serbia slovakia slovenia sweden switzerland turkey ukraine'),
 'Asia':('asia','afghanistan armenia azerbaijan bangladesh bhutan cambodia east-timor gcc-states=Gulf_states_(Bahrain,_Kuwait,_Oman,_Qatar,_Saudi_Arabia,_UAE) iran iraq israel-and-palestine=Israel_and_Palestine jordan kazakhstan kyrgyzstan laos lebanon malaysia-singapore-brunei=Malaysia,_Singapore_and_Brunei maldives mongolia myanmar nepal north-korea pakistan philippines south-korea sri-lanka syria taiwan tajikistan thailand turkmenistan uzbekistan vietnam yemen'),
 'Africa':('africa','algeria angola benin botswana burkina-faso burundi cameroon canary-islands cape-verde central-african-republic chad comores=Comoros congo-brazzaville=Congo_(Brazzaville) congo-democratic-republic=Congo_(Democratic_Republic) djibouti egypt equatorial-guinea eritrea ethiopia gabon ghana guinea guinea-bissau=Guinea-Bissau ivory-coast kenya lesotho liberia libya madagascar malawi mali mauritania mauritius morocco mozambique namibia niger nigeria rwanda saint-helena-ascension-and-tristan-da-cunha=Saint_Helena,_Ascension_and_Tristan_da_Cunha sao-tome-and-principe=São_Tomé_and_Príncipe senegal-and-gambia=Senegal_and_Gambia seychelles sierra-leone somalia south-africa south-sudan sudan swaziland=Eswatini tanzania togo tunisia uganda zambia zimbabwe'),
 'South America':('south-america','argentina bolivia chile colombia ecuador guyana paraguay peru suriname uruguay venezuela'),
 'Central America':('central-america','bahamas belize costa-rica cuba el-salvador guatemala haiti-and-domrep=Haiti_and_Dominican_Republic honduras jamaica nicaragua panama'),
 'Oceania':('australia-oceania','american-oceania=American_Oceania cook-islands fiji kiribati marshall-islands micronesia nauru new-caledonia niue palau papua-new-guinea pitcairn-islands polynesie-francaise=French_Polynesia samoa solomon-islands tokelau tonga tuvalu vanuatu wallis-et-futuna=Wallis_and_Futuna')}
# Countries whose single file would be too big for a phone, in the pieces Geofabrik offers. Ids are country-piece, so they never clash.
SPLIT=[('Germany','Europe','europe/germany','baden-wuerttemberg=Baden-Württemberg bayern=Bavaria_(Bayern) berlin brandenburg bremen hamburg hessen=Hesse_(Hessen) mecklenburg-vorpommern=Mecklenburg-Vorpommern niedersachsen=Lower_Saxony_(Niedersachsen) nordrhein-westfalen=North_Rhine-Westphalia_(Nordrhein-Westfalen) rheinland-pfalz=Rhineland-Palatinate_(Rheinland-Pfalz) saarland sachsen=Saxony_(Sachsen) sachsen-anhalt=Saxony-Anhalt_(Sachsen-Anhalt) schleswig-holstein=Schleswig-Holstein thueringen=Thuringia_(Thüringen)'),
 ('France','Europe','europe/france','alsace aquitaine auvergne basse-normandie=Basse-Normandie bourgogne bretagne=Brittany_(Bretagne) centre champagne-ardenne=Champagne-Ardenne corse=Corsica_(Corse) franche-comte=Franche-Comté haute-normandie=Haute-Normandie ile-de-france=Île-de-France languedoc-roussillon=Languedoc-Roussillon limousin lorraine midi-pyrenees=Midi-Pyrénées nord-pas-de-calais=Nord-Pas-de-Calais pays-de-la-loire=Pays_de_la_Loire picardie poitou-charentes=Poitou-Charentes provence-alpes-cote-d-azur=Provence-Alpes-Côte_d\'Azur rhone-alpes=Rhône-Alpes'),
 ('United Kingdom','Europe','europe/united-kingdom','england scotland wales'),
 ('Italy','Europe','europe/italy','centro=Central_(Centro) isole=Sicily_and_Sardinia_(Isole) nord-est=North-East_(Nord-Est) nord-ovest=North-West_(Nord-Ovest) sud=South_(Sud)'),
 ('Spain','Europe','europe/spain','andalucia=Andalucía aragon=Aragón asturias cantabria castilla-la-mancha=Castilla-La_Mancha castilla-y-leon=Castilla_y_León cataluna=Catalonia_(Cataluña) ceuta extremadura galicia islas-baleares=Balearic_Islands_(Islas_Baleares) la-rioja madrid melilla murcia navarra pais-vasco=Basque_Country_(País_Vasco) valencia'),
 ('Poland','Europe','europe/poland','dolnoslaskie=Dolnośląskie kujawsko-pomorskie=Kujawsko-Pomorskie lodzkie=Łódzkie lubelskie lubuskie malopolskie=Małopolskie mazowieckie opolskie podkarpackie podlaskie pomorskie slaskie=Śląskie swietokrzyskie=Świętokrzyskie warminsko-mazurskie=Warmińsko-Mazurskie wielkopolskie zachodniopomorskie'),
 ('Netherlands','Europe','europe/netherlands','drenthe flevoland friesland gelderland groningen limburg noord-brabant=Noord-Brabant noord-holland=Noord-Holland overijssel utrecht zeeland zuid-holland=Zuid-Holland'),
 ('Norway','Europe','europe/norway','nord-norge=Northern_(Nord-Norge) ostlandet=Eastern_(Østlandet) sorlandet=Southern_(Sørlandet) svalbard-janmayen=Svalbard_and_Jan_Mayen trondelag=Trøndelag vestlandet=Western_(Vestlandet)'),
 ('Russia','Europe','russia','central-fed-district=Central kaliningrad north-caucasus-fed-district=North_Caucasus northwestern-fed-district=Northwestern south-fed-district=South volga-fed-district=Volga'),
 ('Russia','Asia','russia','far-eastern-fed-district=Far_East siberian-fed-district=Siberia ural-fed-district=Ural'),
 ('China','Asia','asia/china','anhui beijing chongqing fujian gansu guangdong guangxi guizhou hainan hebei heilongjiang henan hong-kong hubei hunan inner-mongolia jiangsu jiangxi jilin liaoning macau ningxia qinghai shaanxi shandong shanghai shanxi sichuan tianjin tibet xinjiang yunnan zhejiang'),
 ('India','Asia','asia/india','central-zone eastern-zone north-eastern-zone=North-Eastern_Zone northern-zone southern-zone western-zone'),
 ('Indonesia','Asia','asia/indonesia','java kalimantan maluku nusa-tenggara papua sulawesi sumatra'),
 ('Japan','Asia','asia/japan','chubu chugoku hokkaido kansai kanto kyushu shikoku tohoku'),
 ('Brazil','South America','south-america/brazil','centro-oeste=Central-West_(Centro-Oeste) nordeste=North-East_(Nordeste) norte=North_(Norte) sudeste=South-East_(Sudeste) sul=South_(Sul)')]
IDS={'georgia':'georgia-country','saint-helena-ascension-and-tristan-da-cunha':'saint-helena'}   # Georgia is also a US state, and ids stop at 40 letters
def words(s):
    for w in s.split():
        p,_,n=w.partition('='); yield p,n.replace('_',' ') or p.replace('-',' ').title()
for g,(at,s) in WORLD.items(): ALL.update({IDS.get(p,p):(n,g,f'/{at}/{p}') for p,n in words(s)})
for c,g,at,s in SPLIT: ALL.update({f'{slug(c)}-{p}':(f'{c}, {n}',g,f'/{at}/{p}') for p,n in words(s)})
# Geofabrik files these under Europe, but they are listed where they lie.
for p,n,g,at in(('guadeloupe','Guadeloupe','Central America','france'),('martinique','Martinique','Central America','france'),('guyane','French Guiana','South America','france'),('falklands','Falkland Islands','South America','united-kingdom'),('mayotte','Mayotte','Africa','france'),('reunion','Réunion','Africa','france')): ALL[p]=(n,g,f'/europe/{at}/{p}')

# Countries where a track with no access rule on the map is normally shut to motor vehicles. Only add one with a source.
CLOSED={'austria':'Forest Act (ForstG) s.33(3): driving on a forest road needs consent of whoever maintains it',
 'switzerland':'Federal Forest Act: motor vehicles banned on forest roads, no sign needed (WSL, waldwissen.net)',
 'poland':'Forest Act (ustawa o lasach) art. 29: forest roads only where signs allow it',
 'germany':'OpenStreetMap wiki, access restrictions: proposed default for track is destination only',
 'norway':'OpenStreetMap wiki, access restrictions: track defaults to no',
 'denmark':'OpenStreetMap wiki, access restrictions: no motor vehicles in forests, other tracks unless the owner forbids it'}
def tracks(rid):
    """'no': untagged tracks are shut to motor vehicles. 'ask': no reliable rule found. '': the region is one of the first five countries, so nothing is written."""
    if rid in HOME or rid not in ALL: return ''
    return 'no' if any(p in CLOSED for p in ALL[rid][2].split('/')) else 'ask'
def extent(lon,lat,size):
    """The box around a region's squares. One that crosses the date line (Alaska, New Zealand, Fiji) keeps the side with most squares; one that crosses Greenwich keeps both."""
    if max(lon)-min(lon)>180: neg=[v for v in lon if v<0]; lon=neg if 2*len(neg)>len(lon) else [v for v in lon if v>=0]
    return [min(lon),min(lat),max(lon)+size,max(lat)+size]

GROUPS={'canada':'Canada','usa':'United States','us':'United States',**{slug(g):g for g in WORLD}}
new=lambda *g:[k for k,v in ALL.items() if v[1] in g and k not in HOME]
# Day of the month -> regions, list part and number of parts. The workflow has one cron line per day here.
PLAN={4:([k for k in ALL if k in HOME],0,1),6:(new('Europe'),0,3),8:(new('Europe'),1,3),10:(new('Europe'),2,3),13:(new('Asia'),0,2),15:(new('Asia'),1,2),18:(new('Africa'),0,1),21:(new('South America','Central America','Oceania'),0,1)}
def pick(want):
    out=[]
    for w in [x for x in want if x]:
        w=w.lower().strip(','); split=[k for c,_,_,s in SPLIT if slug(c)==w for k in (f'{w}-{p}' for p,_ in words(s))]
        got=list(ALL) if w=='all' else (lambda l,i,n:l[i::n])(*PLAN[int(w[4:])]) if w[:4]=='day-' and w[4:].isdigit() and int(w[4:]) in PLAN else [k for k,v in ALL.items() if v[1]==GROUPS[w]] if w in GROUPS else [w] if w in ALL else split or None
        if got is None: raise SystemExit(f'"{w}" is not a region. Use names like ontario, new-york, utah, canada, usa, mexico, australia, new-zealand, austria, germany, germany-bayern, europe, asia, africa, south-america, central-america, oceania or all.')
        out+=[g for g in got if g not in out]
    return out
def jobs(ids,most=250):
    """GitHub allows 256 jobs in one matrix, so a longer list shares jobs: each entry is one or more ids with spaces between."""
    one=max(0,2*most-len(ids)) if len(ids)>most else len(ids)
    if len(ids)>2*most: return [' '.join(ids[i::most]) for i in range(most)]
    return ids[:one]+[' '.join(ids[i:i+2]) for i in range(one,len(ids),2)]
if __name__=='__main__':
    import sys; print(json.dumps(jobs(pick(sys.argv[1:] or ['all']))))
