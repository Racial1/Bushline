"""catalog.py <folder of region .json files> <old catalog or -> <new catalog>: the list the app shows. Regions that failed to build keep their old entry."""
import glob, json, sys, time
d,old,new=sys.argv[1:4]; r={}
try: r={x['id']:x for x in json.load(open(old))['regions']}
except (OSError,ValueError,KeyError): pass
for f in glob.glob(d+'/**/*.json',recursive=True):
    x=json.load(open(f)); r[x['id']]=x
json.dump({'v':1,'date':time.strftime('%Y-%m-%d'),'regions':sorted(r.values(),key=lambda x:(x['country'],x['name']))},open(new,'w'),ensure_ascii=False,separators=(',',':'))
print(len(r),'regions')
