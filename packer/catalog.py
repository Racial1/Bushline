"""catalog.py <folder of region .json files> <old catalog or -> <new catalog>: the list the app shows. Regions that failed to build keep their old entry.
catalog.py drop <catalog> <list of release files: name, tab, time uploaded>: prints the region files that are safe to delete.
An old catalog that is named but can't be read stops everything: carrying on would drop every region that wasn't built this time."""
import calendar, glob, json, re, sys, time
def merge(d,old,new):
    r={}
    if old!='-': r={x['id']:x for x in json.load(open(old,encoding='utf8'))['regions']}
    for f in glob.glob(d+'/**/*.json',recursive=True):
        x=json.load(open(f,encoding='utf8')); o=r.get(x['id'])
        if not o or x['date']>=o['date']: r[x['id']]=x   # a slow run never puts an older copy back
    json.dump({'v':1,'date':time.strftime('%Y-%m-%d'),'regions':sorted(r.values(),key=lambda x:(x['country'],x['name']))},open(new,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    return len(r)
def drop(cat,have,now=None):
    """Older copies of a listed region go at once. A file that isn't listed may belong to a run that hasn't published yet, so it gets a week."""
    live={x['id']:x for x in json.load(open(cat,encoding='utf8'))['regions']}; out=[]
    for l in open(have,encoding='utf8').read().splitlines():
        n,_,t=l.partition('\t'); m=re.fullmatch(r'([a-z0-9-]+)-(\d{4}-\d\d-\d\d)\.blp',n)
        if not m or n==live.get(m[1],{}).get('file'): continue
        if m[1] in live and m[2]<live[m[1]]['date'] or (now or time.time())-calendar.timegm(time.strptime(t,'%Y-%m-%dT%H:%M:%SZ'))>7*86400: out.append(n)
    return out
if __name__=='__main__':
    if sys.argv[1]=='drop': print('\n'.join(drop(*sys.argv[2:4])))
    else: print(merge(*sys.argv[1:4]),'regions')
