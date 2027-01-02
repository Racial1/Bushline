package app.bushline;
import android.content.*; import android.net.*; import java.io.*; import java.net.*; import java.util.zip.GZIPInputStream;

/** All network access. Only the listed public map services can be reached. */
final class Net {
  static { System.setProperty("http.maxConnections","10"); } // Android keeps 5 open per server, fewer than the pictures asked for at once
  static final String UA="Bushline/1.0 (personal offline trail map; Android)";
  private static final java.util.List<String> HOSTS=java.util.Arrays.asList("tiles.openfreemap.org","s3.amazonaws.com","tiles.maps.eox.at",
    "overpass-api.de","overpass.private.coffee","ws.lioservices.lrc.gov.on.ca","basemap.nationalmap.gov","imagery.geoplatform.gov","orthos.its.ny.gov","imagery.pasda.psu.edu","tnmap.tn.gov","vginmaps.vdem.virginia.gov","services.wvgis.wvu.edu","cteco.uconn.edu","imagery.firstmap.delaware.gov","di-ingov.img.arcgis.com","kygisserver.ky.gov","tiles.arcgis.com","mdgeodata.md.gov","services.nconemap.gov","maps.nj.gov","maps.ohio.gov","imagery.oregonexplorer.info","maps.vcgi.vermont.gov","servicesmatriciels.mern.gouv.qc.ca","apps.fs.usda.gov","gis.blm.gov","geonb.snb.ca","maps.six.nsw.gov.au","data.geopf.fr","www.ign.es","service.pdok.nl","mapsneu.wien.gv.at","wmts.geo.admin.ch","api3.geo.admin.ch","ags.cuzk.gov.cz","geo.dgterritorio.gov.pt","tiles.maaamet.ee","mapservices.gov.yk.ca","gis.saskatchewan.ca","spatial-img.information.qld.gov.au","services.thelist.tas.gov.au","services.slip.wa.gov.au","imagemap.geohub.sa.gov.au","land.visualiser.nt.gov.au","gibs.earthdata.nasa.gov","api.open-meteo.com","air-quality-api.open-meteo.com","geo.weather.gc.ca","services3.arcgis.com","services6.arcgis.com","geospatial.alberta.ca","firms.modaps.eosdis.nasa.gov","satepsanone.nesdis.noaa.gov","racial1.github.io","api.github.com","raw.githubusercontent.com","nominatim.openstreetmap.org","photon.komoot.io","geolocator.api.geo.ca","geocoding.geo.census.gov","datacube.services.geo.ca","github.com","objects.githubusercontent.com","release-assets.githubusercontent.com",
    "canelevation-dem.s3.ca-central-1.amazonaws.com","elevation.nationalmap.gov","api.avalanche.ca","api.avalanche.org","aws.slf.ch","api01.nve.no","avalanche.report","regions.avalanches.org");
  private static String base; private static long baseAt;
  static class Http extends IOException { final int code; Http(int c,String m){ super(m); code=c; } }

  static boolean online(Context c){ ConnectivityManager m=(ConnectivityManager)c.getSystemService(Context.CONNECTIVITY_SERVICE);
    Network n=m.getActiveNetwork(); NetworkCapabilities k=n==null?null:m.getNetworkCapabilities(n);
    return k!=null&&k.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET); }

  /** The speed Android expects, whether the connection is paid by use, and whether Android's own Data Saver is on. */
  static String speed(Context c){ android.net.ConnectivityManager m=(android.net.ConnectivityManager)c.getSystemService(Context.CONNECTIVITY_SERVICE); android.net.Network n=m.getActiveNetwork(); android.net.NetworkCapabilities k=n==null?null:m.getNetworkCapabilities(n);
      return "{\"kbps\":"+(k==null?0:k.getLinkDownstreamBandwidthKbps())+",\"metered\":"+m.isActiveNetworkMetered()+",\"saver\":"+(m.getRestrictBackgroundStatus()==android.net.ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED)+"}"; }
  /** Which country's phone network this is, or the SIM's when there's no signal. Needs no permission. */
  static String country(Context c){ try{ android.telephony.TelephonyManager t=(android.telephony.TelephonyManager)c.getSystemService(Context.TELEPHONY_SERVICE); String k=t.getNetworkCountryIso(); return k==null||k.isEmpty()?"sim:"+t.getSimCountryIso():k; }catch(Exception e){ return ""; } }
  /** Mobile data, or Wi-Fi that the phone was told to go easy on. */
  static boolean metered(Context c){ return ((ConnectivityManager)c.getSystemService(Context.CONNECTIVITY_SERVICE)).isActiveNetworkMetered(); }

  static byte[] get(String u,int timeout,int max) throws IOException { return get(u,timeout,max,3,null); }
  private static byte[] get(String u,int timeout,int max,int hops,String range) throws IOException {
    URL url=new URL(u);
    if(!"https".equals(url.getProtocol())||!HOSTS.contains(url.getHost())) throw new Http(403,"Host not allowed");
    HttpURLConnection c=(HttpURLConnection)url.openConnection(); boolean whole=false;
    try{
      c.setUseCaches(false); c.setInstanceFollowRedirects(false); c.setConnectTimeout(12000); c.setReadTimeout(timeout);
      c.setRequestProperty("User-Agent",UA); if(range==null) c.setRequestProperty("Accept-Encoding","gzip"); else { c.setRequestProperty("Accept-Encoding","identity"); c.setRequestProperty("Range",range); }
      int s=c.getResponseCode();
      if(s>=301&&s<=308&&s!=304&&hops>0&&c.getHeaderField("Location")!=null) return get(new URL(url,c.getHeaderField("Location")).toString(),timeout,max,hops-1,range); // the new address is checked against the list too
      if(s!=(range==null?200:206)) throw new Http(s,"HTTP "+s);
      InputStream i=c.getInputStream(); if("gzip".equalsIgnoreCase(c.getContentEncoding())) i=new GZIPInputStream(i);
      ByteArrayOutputStream o=new ByteArrayOutputStream(); byte[] b=new byte[16384]; int n;
      while((n=i.read(b))>0){ o.write(b,0,n); if(o.size()>max) throw new Http(413,"Response too large"); }
      i.close(); whole=true; return o.toByteArray();
    } finally { if(!whole) c.disconnect(); } // after a whole answer the connection stays open, so the next picture from that server needs no new handshake
  }
  /** Part of a file. A server that ignores the range would send all of it, so that counts as a failure. */
  static byte[] part(String u,long at,int n) throws IOException { byte[] b=get(u,20000,n,3,"bytes="+at+"-"+(at+n-1)); if(b.length!=n) throw new IOException("Short answer"); return b; }
  interface Tick { boolean at(long done); }
  /** Downloads a big file, picking up where a dropped connection left off, and checks its fingerprint at the end. */
  static void file(String url,File part,long size,String sha,Tick t) throws Exception { IOException last=null; long at=part.length();
    for(int n=0;n<6&&part.length()<size;n++) try{ if(n>0) Thread.sleep(2000L*n); String u=url; HttpURLConnection c=null;
      for(int hop=0;hop<5;hop++){ URL a=new URL(u); if(!"https".equals(a.getProtocol())||!HOSTS.contains(a.getHost())) throw new Http(403,"Host not allowed");
        c=(HttpURLConnection)a.openConnection(); c.setUseCaches(false); c.setInstanceFollowRedirects(false); c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent",UA); if(part.length()>0) c.setRequestProperty("Range","bytes="+part.length()+"-");
        int s=c.getResponseCode(); if(s>=301&&s<=308&&s!=304&&c.getHeaderField("Location")!=null){ u=new URL(a,c.getHeaderField("Location")).toString(); c.disconnect(); c=null; continue; } break; }
      if(c==null) throw new IOException("Too many redirects");
      try{ int s=c.getResponseCode(); if(s==404) throw new Http(404,"That file isn't there any more. Reopen Offline, Download trails and try again."); if(s==416){ part.delete(); throw new IOException("Starting over"); } if(s!=200&&s!=206) throw new IOException("Server said "+s);
        InputStream i=c.getInputStream(); FileOutputStream o=new FileOutputStream(part,s==206); try{ byte[] b=new byte[65536]; int k; long d=s==206?part.length():0; while((k=i.read(b))>0){ o.write(b,0,k); d+=k; if(!t.at(d)) throw new Http(499,"Stopped"); if(d>size) throw new Http(413,"File is bigger than expected"); } }finally{ o.close(); }
      }finally{ c.disconnect(); }
    }catch(Http e){ if(e.code!=499) part.delete(); throw e; }catch(IOException e){ last=e; if(part.length()>at) n=0; at=part.length(); } // only tries in a row that bring nothing count, so weak signal doesn't end a big download
    if(part.length()!=size) throw last!=null?last:new IOException("Download incomplete");
    java.security.MessageDigest m=java.security.MessageDigest.getInstance("SHA-256"); InputStream i=new FileInputStream(part); try{ byte[] b=new byte[65536]; int k; while((k=i.read(b))>0) m.update(b,0,k); }finally{ i.close(); }
    StringBuilder h=new StringBuilder(); for(byte x:m.digest()) h.append(String.format("%02x",x)); if(sha.length()>0&&!h.toString().equals(sha)){ part.delete(); throw new IOException("The file arrived damaged. Try again."); } }
  /** OpenFreeMap puts a weekly version in its tile address, so the current template is looked up and remembered. */
  private static synchronized String base(Context c) throws IOException {
    SharedPreferences p=c.getSharedPreferences("s",0); long now=System.currentTimeMillis();
    if(base!=null&&now-baseAt<6*3600000L) return base;
    try{ String t=new org.json.JSONObject(new String(get("https://tiles.openfreemap.org/planet",15000,1<<20),"UTF-8")).getJSONArray("tiles").getString(0);
      base=t; baseAt=now; p.edit().putString("base",t).apply(); return t;
    }catch(Exception e){ String t=p.getString("base",null); if(t!=null){ base=t; baseAt=now-5*3600000L; return t; } throw new IOException("Map server not reachable"); }
  }
  /** OpenStreetMap's own map pictures, under https://operations.osmfoundation.org/policies/tiles/ : only what is on screen, never for offline saving, with the app named in each request.
      Android's HTTP cache keeps them for as long as the server says and then asks only whether they changed. It is used for nothing else. */
  static byte[] osm(Context c,int z,int x,int y) throws IOException { String u="https://tile.openstreetmap.org/"+z+"/"+x+"/"+y+".png";
    if(!online(c)) return osm(c,u,KEPT);
    try{ return osm(c,u,null); }catch(IOException e){ try{ return osm(c,u,KEPT); }catch(IOException none){ throw e; } } }
  /** Straight from the server, to see whether it is back. The phone's own copy doesn't count. */
  static byte[] osmNow(Context c,int z,int x,int y) throws IOException { return osm(c,"https://tile.openstreetmap.org/"+z+"/"+x+"/"+y+".png","max-age=0"); }
  private static final String KEPT="only-if-cached, max-stale=2419200"; // looks at the phone's own copy and sends nothing
  private static byte[] osm(Context c,String u,String cache) throws IOException {
    synchronized(Net.class){ if(android.net.http.HttpResponseCache.getInstalled()==null) android.net.http.HttpResponseCache.install(new File(c.getCacheDir(),"osm"),100<<20); }
    HttpURLConnection h=(HttpURLConnection)new URL(u).openConnection();
    try{ h.setInstanceFollowRedirects(false); h.setConnectTimeout(12000); h.setReadTimeout(20000); h.setRequestProperty("User-Agent",name(c));
      if(cache!=null) h.setRequestProperty("Cache-Control",cache);
      int s=h.getResponseCode(); if(s!=200) throw new Http(s,"HTTP "+s);
      InputStream i=h.getInputStream(); ByteArrayOutputStream o=new ByteArrayOutputStream(); byte[] b=new byte[16384]; int n; while((n=i.read(b))>0){ o.write(b,0,n); if(o.size()>4<<20) throw new Http(413,"Response too large"); }
      i.close(); return o.toByteArray(); // reading to the end is what puts it in the cache
    } finally { h.disconnect(); } }
  private static String name;
  /** App name, version and project page, so that OpenStreetMap can tell who is asking. */
  private static synchronized String name(Context c){ if(name!=null) return name; String v="?",r="";
    try{ v=c.getPackageManager().getPackageInfo(c.getPackageName(),0).versionName; }catch(Exception e){}
    try{ InputStream i=c.getAssets().open("www/repo.txt"); try{ r=new BufferedReader(new InputStreamReader(i,"UTF-8")).readLine().trim(); }finally{ i.close(); } }catch(Exception e){}
    return name="Bushline/"+v+(r.matches("[\\w.-]+/[\\w.-]+")?" (+https://github.com/"+r+")":" (Android)"); }
  /** A tile's edges in web map metres: west, south, east, north. */
  private static String box(int z,int x,int y){ double w=40075016.68557849/(1<<z),l=-20037508.342789244+x*w,u=20037508.342789244-y*w; return String.format(java.util.Locale.US,"%.3f,%.3f,%.3f,%.3f",l,u-w,l+w,u); }
  /** The same in degrees. */
  private static String degrees(int z,int x,int y){ double n=1<<z; return String.format(java.util.Locale.US,"%.7f,%.7f,%.7f,%.7f",x/n*360-180,lat(y+1,n),(x+1)/n*360-180,lat(y,n)); }
  private static double lat(int y,double n){ return Math.toDegrees(Math.atan(Math.sinh(Math.PI*(1-2*y/n)))); }
  /** One byte in place of a picture tells the page that the server refused, because by then the page has already been told 200. Anything else that went wrong breaks off the answer. */
  static byte[] refused(IOException e) throws IOException { if(e instanceof Http&&((Http)e).code>=400&&((Http)e).code<500) return new byte[]{4}; throw e; }
  /** A NASA tile with nothing in it, because no satellite passed or the day isn't published yet. Not kept, since it can fill in later. */
  static boolean blank(String s,byte[] b){ return s.startsWith("nasa-")&&b.length<400; }
  /** Sharp heights for the steepness layer. A missing file, which this server reports as 404, means no lidar there. */
  private static final Dem DEM=new Dem(new Dem.Web(){ public byte[] get(String u,long from,int len) throws IOException {
    try{ return len==0?Net.get(u,45000,8<<20):Net.get(u,20000,8<<20,3,"bytes="+from+"-"+(from+len-1)); }catch(Http e){ if(len>0&&e.code==404) throw new FileNotFoundException(u); throw e; } }});
  /** Servers that draw each picture on request report their errors as text with status 200. That must not be kept as a photo. */
  static void picture(byte[] b) throws IOException { if(b.length<8||!((b[0]&255)==0x89&&b[1]=='P'||(b[0]&255)==0xFF&&(b[1]&255)==0xD8)) throw new Http(502,"Not a picture"); }
  /** Czechia's terms ask not to overload its server, so the map and a download together ask for four pictures at a time. */
  private static final java.util.concurrent.Semaphore CZ=new java.util.concurrent.Semaphore(4,true);
  static byte[] tile(Context c,String s,int z,int x,int y) throws IOException {
    if(s.equals("hca")||s.equals("hus")) return DEM.tile(s,z,x,y);
    String t; if(s.equals("base")) t=base(c);
    else if(s.equals("dem")) t="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
    else if(s.equals("sat")) t="https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg";
    else if(s.equals("weld")) t="https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/{z}/{y}/{x}.jpg";
    else if(s.equals("on")) t="https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/LIO_Imagery/Ontario_Imagery_Web_Map_Service/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("us")) t="https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("naip")) t="https://imagery.geoplatform.gov/iipp/rest/services/NAIP/NAIP_plus/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image";
    else if(s.equals("ustopo")) t="https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("qc")) t="https://servicesmatriciels.mern.gouv.qc.ca/erdas-iws/ogc/wmts/Inventaire_Ecoforestier?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=Inventaire_Ecoforestier&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatibleExt2:epsg:3857&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}";
    else if(s.equals("nsw")) t="https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("fr")) t="https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}";
    else if(s.equals("es")) t="https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}";
    else if(s.equals("nl")) t="https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg";
    else if(s.equals("at")) t="https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg";
    else if(s.equals("ch")) t="https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg";
    else if(s.equals("us_ct")) t="https://cteco.uconn.edu/ctraster/rest/services/images/Ortho_2023/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image";
    else if(s.equals("us_de")) t="https://imagery.firstmap.delaware.gov/imagery/rest/services/DE_Imagery/DE_Imagery_2022/ImageServer/tile/{z}/{y}/{x}";
    else if(s.equals("us_in")) t="https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image";
    else if(s.equals("us_ky")) t="https://kygisserver.ky.gov/arcgis/rest/services/WGS84WM_Services/Ky_Imagery_Phase3_3IN_WGS84WM/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("us_ma")) t="https://tiles.arcgis.com/tiles/hGdibHYSPO59RG1h/arcgis/rest/services/orthos2021/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("us_md")) t="https://mdgeodata.md.gov/imagery/rest/services/SixInch/SixInchImagery/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image";
    else if(s.equals("us_nc")) t="https://services.nconemap.gov/secure/rest/services/Imagery/Orthoimagery_Latest/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image";
    else if(s.equals("us_nj")) t="https://maps.nj.gov/arcgis/rest/services/Basemap/Orthos_Natural_2020_NJ_WM/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("us_oh")) t="https://maps.ohio.gov/image/rest/services/osip_most_current/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image";
    else if(s.equals("us_or")) t="https://imagery.oregonexplorer.info/arcgis/rest/services/OSIP_2022/OSIP_2022_WM/ImageServer/tile/{z}/{y}/{x}";
    else if(s.equals("us_vt")) t="https://maps.vcgi.vermont.gov/arcgis/rest/services/EGC_services/IMG_VCGI_CLR_WM_CACHE/ImageServer/tile/{z}/{y}/{x}";
    else if(s.equals("us_ny")) t="https://orthos.its.ny.gov/arcgis/rest/services/wms/Latest/MapServer/export?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpg&f=image";
    else if(s.equals("us_pa")) t="https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/PEMAImagery2021_2023/MapServer/export?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&layers=show:3&format=jpg&f=image";
    else if(s.equals("us_tn")) t="https://tnmap.tn.gov/arcgis/rest/services/BASEMAPS/IMAGERY_WEB_MERCATOR/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("us_va")) t="https://vginmaps.vdem.virginia.gov/arcgis/rest/services/VBMP_Imagery/MostRecentImagery_WGS/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("us_wv")) t="https://services.wvgis.wvu.edu/arcgis/rest/services/Imagery_BaseMaps_EarthCover/wv_imagery_WVGISTC_leaf_off_mosaic/MapServer/export?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpg&f=image";
    else if(s.equals("cz")) t="https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}";
    else if(s.equals("pt")) t="https://geo.dgterritorio.gov.pt/wms/ortos2025?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=Ortos2025-RGB&STYLES=&CRS=EPSG:3857&FORMAT=image/jpeg&WIDTH=256&HEIGHT=256&BBOX="+box(z,x,y)+"";
    else if(s.equals("ee")) t="https://tiles.maaamet.ee/tm/wmts/1.0.0/foto/default/GMC/{z}/{y}/{x}.jpg";
    else if(s.equals("nb")) t="https://geonb.snb.ca/arcgis/rest/services/GeoNB_Basemap_Imagery/MapServer/export?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=256,256&format=jpg&f=image";
    else if(s.equals("yk")) t="https://mapservices.gov.yk.ca/imagery/rest/services/Satellites/Yukon_Composite_150cm_WebMercator/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image";
    // Only the colour photos of 1 m or finer: Category=1 AND LowPS<=1. The rest are coarser than the satellite photos under them, and some are nearly white.
    else if(s.equals("yka")) t="https://mapservices.gov.yk.ca/imagery/rest/services/Aerial/Aerial_Imagery/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image&mosaicRule=%7B%22mosaicMethod%22%3A%22esriMosaicNorthwest%22%2C%22where%22%3A%22Category%3D1%20AND%20LowPS%3C%3D1%22%7D";
    else if(s.equals("sk")) t="https://gis.saskatchewan.ca/imagery/rest/services/SGIC_Public_Orthophotos/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image";
    else if(s.equals("qld")) t="https://spatial-img.information.qld.gov.au/arcgis/rest/services/Basemaps/LatestStateProgram_AllUsers/ImageServer/tile/{z}/{y}/{x}";
    else if(s.equals("wa")) t="https://services.slip.wa.gov.au/public/rest/services/SLIP_Public_Services/Locate/MapServer/export?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpg&f=image";
    else if(s.equals("sa")) t="https://imagemap.geohub.sa.gov.au/arcgis/rest/services/BaseMaps/SAPublicMosaic_wmas/ImageServer/exportImage?bbox="+box(z,x,y)+"&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image";
    // This server knows degrees only. Within one tile that makes no visible difference.
    else if(s.equals("nt")) t="https://land.visualiser.nt.gov.au/wms/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=NTLISGoogleEarth&STYLES=&SRS=EPSG:4283&FORMAT=image/jpeg&WIDTH=512&HEIGHT=512&BBOX="+degrees(z,x,y);
    else if(s.equals("tas")) t="https://services.thelist.tas.gov.au/arcgis/rest/services/Basemaps/Orthophoto/MapServer/tile/{z}/{y}/{x}";
    else if(s.matches("nasa-[LS]-\\d{4}-\\d\\d-\\d\\d")) t="https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/HLS_"+s.charAt(5)+"30_Nadir_BRDF_Adjusted_Reflectance/default/"+s.substring(7)+"/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png";
    else if(s.equals("lidar")){ double w=40075016.68557849/(1<<z),l=-20037508.342789244+x*w,u=20037508.342789244-y*w;
      byte[] b=get(String.format(java.util.Locale.US,"https://datacube.services.geo.ca/ows/elevation?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=dtm-hillshade&STYLES=&CRS=EPSG:3857&BBOX=%.3f,%.3f,%.3f,%.3f&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE",l,u-w,l+w,u),20000,4<<20);
      if(b.length<8||(b[0]&255)!=0x89||b[1]!='P') throw new Http(502,"Not a picture"); return b; } // the server reports its errors as text with status 200
    else throw new Http(404,"Unknown map");
    boolean cz=s.equals("cz"); if(cz) CZ.acquireUninterruptibly();
    try{ byte[] b=get(t.replace("{z}",""+z).replace("{x}",""+x).replace("{y}",""+y),20000,8<<20);
      if(t.endsWith("f=image")||s.equals("yka")||s.equals("nt")||s.equals("pt")||s.equals("cz")||s.equals("ee")) picture(b); return b; }
    catch(Http e){ if(e.code==404||e.code==204) return new byte[0]; throw e; }
    finally{ if(cz) CZ.release(); }
  }
}
