package in.roamly.travel;
import android.webkit.*;
import android.view.*;
public class Main extends android.app.Activity {
 WebView web;
 private final String coarse=android.Manifest.permission.ACCESS_COARSE_LOCATION;
 private void result(String city) {
  runOnUiThread(()->web.evaluateJavascript("located("+org.json.JSONObject.quote(city)+")",null));
 }
 private boolean listing;
 private final String fine=android.Manifest.permission.ACCESS_FINE_LOCATION;
 private void pin(double x,double y, String address,String city){
  String js="receivePin("+x+","+y+","+org.json.JSONObject.quote(address==null?"":address)+","+org.json.JSONObject.quote(city==null?"":city)+")";
  runOnUiThread(()->web.evaluateJavascript(js,null));
 }
 private void failure(){runOnUiThread(()->web.evaluateJavascript("receivePin(null)",null));}
 private void search(String q){
  new Thread(()->{
   try{
    android.location.Address a=new android.location.Geocoder(Main.this,java.util.Locale.ENGLISH).getFromLocationName(q,1).get(0);
    pin(a.getLatitude(),a.getLongitude(),a.getAddressLine(0),a.getLocality());
   }catch(Exception e){failure();}
  }).start();
 }
 private void locate(){
  final boolean place=listing;
  if(place&&checkSelfPermission(fine)!=0){requestPermissions(new String[]{coarse,fine},22);return;}
  if(checkSelfPermission(coarse)!=android.content.pm.PackageManager.PERMISSION_GRANTED){
   requestPermissions(new String[]{coarse},21);return;
  }
  android.location.LocationManager manager=getSystemService(android.location.LocationManager.class);
  String provider=place&&manager.isProviderEnabled("gps")?"gps":"network";
  if(!manager.isProviderEnabled(provider)){if(place)failure();else result("");return;}
  android.location.LocationListener listener=new android.location.LocationListener(){
   boolean finished;
   public void onProviderEnabled(String provider){}
   public void onStatusChanged(String provider,int status,android.os.Bundle extras){}
   public void onProviderDisabled(String provider){onLocationChanged((android.location.Location)null);}
   public void onLocationChanged(android.location.Location loc){
    if(finished)return;
    finished=true;manager.removeUpdates(this);
    if(loc==null){if(place)failure();else result("");return;}
    new Thread(()->{
     try{
      android.location.Address a=new android.location.Geocoder(Main.this,java.util.Locale.ENGLISH).getFromLocation(loc.getLatitude(),loc.getLongitude(),1).get(0);
      if(place){pin(loc.getLatitude(),loc.getLongitude(),a.getAddressLine(0),a.getLocality());return;}
      result(a.getLocality()==null?"":a.getLocality());
     }catch(Exception e){if(place)pin(loc.getLatitude(),loc.getLongitude(),"","");else result("");}
    }).start();
   }
  };
  try{
   manager.requestSingleUpdate(provider,listener,getMainLooper());
   web.postDelayed(()->listener.onLocationChanged((android.location.Location)null),25000);
  }catch(Exception e){result("");}
 }
 @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
  if(code==22){if(checkSelfPermission(fine)==0)locate();else failure();return;}
  if(code==21 && grants.length>0 && grants[0]==0)locate();else result("");
 }
 @Override public void onCreate(android.os.Bundle b){
  super.onCreate(b);
  // Use the system browser session for the account-protected preview.
  String origin="ROAMLY_ENDPOINT";
  if(android.net.Uri.parse(origin).getHost()!=null &&
     android.net.Uri.parse(origin).getHost().endsWith("--preview.chatgpt.site")){
   android.content.Intent open=new android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse(origin+"/"));
   android.os.Bundle options=new android.os.Bundle();
   options.putBinder("android.support.customtabs.extra.SESSION",null);
   open.putExtras(options);
   open.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR",0xff006854);
   try{startActivity(open);}catch(android.content.ActivityNotFoundException e){
    android.widget.Toast.makeText(this,"Install a browser to open Roamly",android.widget.Toast.LENGTH_LONG).show();
   }
   finish();
   return;
  }
  web=new WebView(this);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);
  web.getSettings().setAllowContentAccess(false);
  web.setWebChromeClient(new WebChromeClient());
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
    android.net.Uri u=r.getUrl();
    if(!"appassets.androidplatform.net".equals(u.getHost())) return null;
    String file=u.getLastPathSegment();
    if(file!=null && file.matches("[a-zA-Z]+[.](jpg|html)")){
     try {
      boolean html=file.endsWith(".html");
      return new WebResourceResponse(html?"text/html":"image/jpeg",html?"UTF-8":null,getAssets().open(file));
     }catch(java.io.IOException ignored){}
    }
    return new WebResourceResponse("text/plain","UTF-8",null);
   }
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
    if(r.isForMainFrame()&&"roamly://locate".equals(r.getUrl().toString())){listing=false;locate();return true;}
    android.net.Uri u=r.getUrl();
    if(r.isForMainFrame()&&"roamly".equals(u.getScheme())){
     if("pin".equals(u.getHost())){listing=true;locate();}
     if("search".equals(u.getHost()))search(u.getQueryParameter("q"));
     return true;
    }
    if(r.isForMainFrame()&&"https".equals(u.getScheme())&&java.util.Arrays.asList("rzp.io","rzp.io.in","razorpay.com","www.google.com").contains(u.getHost()))
     try{startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,u));}catch(android.content.ActivityNotFoundException e){android.widget.Toast.makeText(Main.this,"Install a browser to open this link",android.widget.Toast.LENGTH_LONG).show();}
    return true;
   }
  });
  android.widget.FrameLayout frame=new android.widget.FrameLayout(this); frame.addView(web);
  if(android.os.Build.VERSION.SDK_INT>=35){
   getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
   frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener(){
    public WindowInsets onApplyWindowInsets(View v,WindowInsets i){
     v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;
    }
   });
  }
  setContentView(frame);
  web.loadUrl("https://appassets.androidplatform.net/index.html");
 }
 @Override public void onBackPressed(){
  if(web==null){finish();return;}
  web.evaluateJavascript("window.backPage && backPage()",new ValueCallback<String>(){
   public void onReceiveValue(String s){if(!"true".equals(s))finish();}
  });
 }
}
