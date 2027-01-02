"""Puts together what the iPhone app carries: the app's own screens from assets/www with the files in ios/page, the map servers, and Info.plist.
python3 ios/build.py OUT [--repo owner/name]
python3 ios/build.py --source IPA OUT --repo owner/name   makes the list that AltStore reads, for a finished app
Nothing here stops a build when a sentence of the app has changed. It prints a warning instead, so that work on Android never waits for the iPhone."""
import sys,os,re,json,shutil,plistlib,argparse,datetime
I=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(I); A=f'{R}/assets/www'
read=lambda p:open(p,encoding='utf8').read()
warn=lambda t:print('::warning::ios/build.py: '+t)
def write(p,t): open(p,'w',encoding='utf8').write(t)
m=read(f'{R}/AndroidManifest.xml'); VERSION=re.search(r'versionName="([^"]+)"',m)[1]; CODE=re.search(r'versionCode="(\d+)"',m)[1]

# Sentences that aren't true on an iPhone. The first is as it stands in the file named, backslashes included.
STAY='Keep Bushline open until this is done. If you leave, it carries on when you come back.'
WORDS=[
 ('app.js',r"/\.apk$/i",r"/\.ipa$/i"),
 ('app.js',"Bushline tells Android not to copy them to Google Drive, and not to send Google reports about how the app\\'s screens are used.","Bushline tells iOS not to copy them to iCloud."),
 ('app.js',"If your phone kills background apps, set Bushline\\'s battery use to Unrestricted.","Don\\'t close Bushline in the app switcher while it records. If that happens, open it again and the recording goes on from there."),
 ('app.js',"If your phone doesn\\'t ask, open its settings, then Apps, Bushline, Permissions.","If your phone doesn\\'t ask, open its Settings, then Apps, Bushline, Location, and turn on Precise Location too."),
 ('app.js','This goes on while you use other apps or turn the screen off.',STAY),
 ('app.js','Still downloading. You can use other apps.','Still downloading. Keep Bushline open until it is done.'),
 ('setup.js','You can use other apps meanwhile.','Keep Bushline open until it is done.'),
 ('backup.js','to a folder on this phone by itself. Only files','to a folder by itself, when you open it and a backup is due. Only files'),
 ('backup.js','None yet. A new one inside Documents works well.','None yet. A new one in iCloud Drive or under On My iPhone works well.'),
 ('backup.js','These files are on this phone. If it is lost or broken, so are they. Now and then, send a copy to your computer, email or cloud storage.','If the folder is on this phone and the phone is lost or broken, so are these files. Use a folder in iCloud Drive, or send a copy somewhere else now and then.'),
]
# What may still say Android: comments, and parts that an iPhone never shows.
FINE=('Android opens web links in the browser','then confirm when Android asks')

def www(out):
    shutil.copytree(A,out); [shutil.copy(f'{I}/page/{f}',out) for f in os.listdir(f'{I}/page')]
    for f,a,b in WORDS:
        t=read(f'{out}/{f}')
        if a not in t: warn(f'{f} no longer says: {a}'); continue
        write(f'{out}/{f}',t.replace(a,b))
    for f in sorted(os.listdir(out)):
        if not f.endswith('.js') or f in ('native.js','iphone.js') or f.startswith('maplibre'): continue
        t=re.sub(r'/\*.*?\*/','',read(f'{out}/{f}'),flags=re.S)
        for x in re.finditer(r'[^\n]{0,60}(Android|Google Drive|battery use)[^\n]{0,60}',re.sub(r'(?m)(^|\s)//.*$','',t)):
            if not any(k in t[max(0,x.start()-80):x.end()+80] for k in FINE): warn(f'{f} says something about Android: {x[0]}')
    h=read(f'{out}/index.html')
    for a,b in [(r'content="width=device-width,initial-scale=1"','content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"'),(r'</head>','<link rel="stylesheet" href="/iphone.css"></head>'),(r'(<script src="/maplibre-gl\.js">)',r'<script src="/native.js"></script>\1'),(r'</body>','<script src="/iphone.js"></script></body>')]:
        h,n=re.subn(a,b,h,count=1)
        if not n: sys.exit(f'ios/build.py: index.html no longer has {a}')
    write(f'{out}/index.html',h)

def servers(repo):
    """The servers and map addresses, read from the Android code so that both use the same list."""
    j=read(f'{R}/src/app/bushline/Net.java').replace('"+box(z,x,y)+"','{box}').replace('"+degrees(z,x,y);','{degrees}";')
    hosts=re.search(r'HOSTS=java\.util\.Arrays\.asList\((.*?)\);',j,re.S); tiles=dict(re.findall(r's\.equals\("(\w+)"\)\)\s*t="(https://[^"]+)"',j))
    asked=set(re.findall(r's\.equals\("(\w+)"\)\)\s*t=',j))
    if not hosts or not {'dem','sat','nt'}<=set(tiles): sys.exit('ios/build.py could not read the map servers from Net.java. Its layout has changed.')
    if asked-set(tiles)-{'base'}: warn('no address for the maps '+', '.join(sorted(asked-set(tiles)-{'base'})))
    return {'hosts':sorted(set(re.findall(r'"([\w.-]+)"',hosts[1]))),'tiles':tiles,'version':VERSION,'repo':repo}

# AltStore compares these with the app and refuses it when they differ, so both come from here.
ASKS={
 'NSLocationWhenInUseUsageDescription':'Shows where you are on the map, follows a route and records your track. Your position stays on this phone.',
 'NSCameraUsageDescription':'Takes a photo for a place you save. It stays on this phone.',
}
def plist(repo):
    gpx='com.topografix.gpx'; short=lambda t,n,i:{'UIApplicationShortcutItemType':t,'UIApplicationShortcutItemTitle':n,'UIApplicationShortcutItemIconSymbolName':i}
    every=['UIInterfaceOrientationPortrait','UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight']
    return {'CFBundleIdentifier':'app.bushline','CFBundleName':'Bushline','CFBundleDisplayName':'Bushline','CFBundleExecutable':'Bushline','CFBundlePackageType':'APPL','CFBundleInfoDictionaryVersion':'6.0','CFBundleDevelopmentRegion':'en',
     'CFBundleShortVersionString':VERSION,'CFBundleVersion':CODE,'LSRequiresIPhoneOS':True,'MinimumOSVersion':'16.4','UIDeviceFamily':[1,2],'UIRequiredDeviceCapabilities':['arm64'],
     'UILaunchScreen':{},'UIUserInterfaceStyle':'Dark','UIApplicationSceneManifest':{'UIApplicationSupportsMultipleScenes':False,'UISceneConfigurations':{}},
     'UISupportedInterfaceOrientations':every,'UISupportedInterfaceOrientations~ipad':every+['UIInterfaceOrientationPortraitUpsideDown'],
     'UIBackgroundModes':['location'],**ASKS,'NSLocationTemporaryUsageDescriptionDictionary':{'Precise':'Recording a track and following a trail need your precise position.'},
     'CFBundleIcons':{'CFBundlePrimaryIcon':{'CFBundleIconFiles':['Icon60x60']}},'CFBundleIcons~ipad':{'CFBundlePrimaryIcon':{'CFBundleIconFiles':['Icon60x60','Icon76x76','Icon83.5x83.5']}},
     'UIApplicationShortcutItems':[short('RECORD','Record a track','record.circle'),short('SPOT','Save a spot','mappin.and.ellipse'),short('NEAR','Trails near me','location.magnifyingglass')],
     'CFBundleURLTypes':[{'CFBundleURLName':'app.bushline.geo','CFBundleURLSchemes':['geo']}],
     'CFBundleDocumentTypes':[{'CFBundleTypeName':'GPX file','LSHandlerRank':'Alternate','CFBundleTypeRole':'Viewer','LSItemContentTypes':[gpx]}],'LSSupportsOpeningDocumentsInPlace':False,
     'UTImportedTypeDeclarations':[{'UTTypeIdentifier':gpx,'UTTypeDescription':'GPX file','UTTypeConformsTo':['public.xml'],'UTTypeTagSpecification':{'public.filename-extension':['gpx'],'public.mime-type':['application/gpx+xml']}}],
     'ITSAppUsesNonExemptEncryption':False}

def source(ipa,repo):
    notes=f'{R}/docs/releases/v{VERSION}.md'; raw=f'https://raw.githubusercontent.com/{repo}/main'
    return {'name':'Bushline','subtitle':'Free, open source, offline trail maps','iconURL':f'{raw}/ios/icon/icon-1024.png','website':f'https://github.com/{repo}','tintColor':'#ff6a13','apps':[{
     'name':'Bushline','bundleIdentifier':'app.bushline','developerName':'Bushline','subtitle':'Offline 4x4, ATV and hiking trail maps','localizedDescription':'Trail maps that work with no signal. No account, no ads.\n\nNot for use as the only map. Trails can be wrong, closed or on private land. Signs and gates on the ground always win.','iconURL':f'{raw}/ios/icon/icon-1024.png','tintColor':'#ff6a13','category':'utilities',
     'versions':[{'version':VERSION,'buildVersion':CODE,'date':datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),'localizedDescription':read(notes).strip() if os.path.exists(notes) else '','downloadURL':f'https://github.com/{repo}/releases/download/v{VERSION}/Bushline.ipa','size':os.path.getsize(ipa),'minOSVersion':'16.4'}],
     'appPermissions':{'entitlements':[],'privacy':ASKS}}],'news':[]}

def main():
    p=argparse.ArgumentParser(); p.add_argument('out',nargs='?'); p.add_argument('--version',action='store_true'); p.add_argument('--repo',default=''); p.add_argument('--source'); a=p.parse_args()
    if a.version: return print(VERSION)
    if a.source: return write(a.out,json.dumps(source(a.source,a.repo),ensure_ascii=False,indent=1)+'\n')
    os.makedirs(a.out); www(f'{a.out}/www'); write(f'{a.out}/www/repo.txt',a.repo); write(f'{a.out}/servers.json',json.dumps(servers(a.repo)))
    with open(f'{a.out}/Info.plist','wb') as f: plistlib.dump(plist(a.repo),f)
    for f in os.listdir(f'{I}/icon'):
        if f.startswith('Icon'): shutil.copy(f'{I}/icon/{f}',a.out)
if __name__=='__main__': main()
