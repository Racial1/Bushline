"""Every region Bushline can offer: id -> (name, country, path on download.geofabrik.de)."""
CA='Alberta,British Columbia,Manitoba,New Brunswick,Newfoundland and Labrador,Northwest Territories,Nova Scotia,Nunavut,Ontario,Prince Edward Island,Quebec,Saskatchewan,Yukon'
US='Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Puerto Rico,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,US Virgin Islands,Virginia,Washington,West Virginia,Wisconsin,Wyoming'
slug=lambda n:n.lower().replace(' ','-')
ALL={**{slug(n):(n,'Canada','canada/'+slug(n)) for n in CA.split(',')},**{slug(n):(n,'United States','us/'+slug(n)) for n in US.split(',')},'mexico':('Mexico','Mexico','mexico'),
     'australia':('Australia','Oceania','/australia-oceania/australia'),'new-zealand':('New Zealand','Oceania','/australia-oceania/new-zealand')}   # a path that starts with / is outside north-america
GROUPS={'canada':'Canada','usa':'United States','us':'United States','oceania':'Oceania'}
def pick(words):
    out=[]
    for w in [x for x in words if x]:
        w=w.lower().strip(',')
        got=list(ALL) if w=='all' else [k for k,v in ALL.items() if v[1]==GROUPS[w]] if w in GROUPS else [w] if w in ALL else None
        if got is None: raise SystemExit(f'"{w}" is not a region. Use names like ontario, new-york, utah, canada, usa, mexico, australia, new-zealand or all.')
        out+=[g for g in got if g not in out]
    return out
if __name__=='__main__':
    import sys,json; print(json.dumps(pick(sys.argv[1:] or ['all'])))
