package in.roamly.travel;
import android.webkit.*;
import android.view.*;
public class Main extends android.app.Activity {
 WebView web;
 private final String coarse=android.Manifest.permission.ACCESS_COARSE_LOCATION;
 private void result(String city) {
  runOnUiThread(()->web.evaluateJavascript("located("+org.json.JSONObject.quote(city)+")",null));
 }
 private void locate(){
  if(checkSelfPermission(coarse)!=android.content.pm.PackageManager.PERMISSION_GRANTED){
   requestPermissions(new String[]{coarse},21);return;
  }
  android.location.LocationManager manager=getSystemService(android.location.LocationManager.class);
  if(!android.location.Geocoder.isPresent()||!manager.isProviderEnabled("network")){result("");return;}
  android.location.LocationListener listener=new android.location.LocationListener(){
   boolean finished;
   public void onProviderEnabled(String provider){}
   public void onStatusChanged(String provider,int status,android.os.Bundle extras){}
   public void onProviderDisabled(String provider){onLocationChanged((android.location.Location)null);}
   public void onLocationChanged(android.location.Location loc){
    if(finished)return;
    finished=true;manager.removeUpdates(this);
    if(loc==null){result("");return;}
    new Thread(()->{
     try{
      android.location.Address a=new android.location.Geocoder(Main.this,java.util.Locale.ENGLISH).getFromLocation(loc.getLatitude(),loc.getLongitude(),1).get(0);
      result(a.getLocality()==null?"":a.getLocality());
     }catch(Exception e){result("");}
    }).start();
   }
  };
  try{
   manager.requestSingleUpdate("network",listener,getMainLooper());
   web.postDelayed(()->listener.onLocationChanged((android.location.Location)null),12000);
  }catch(Exception e){result("");}
 }
 @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
  if(code==21 && grants.length>0 && grants[0]==0)locate();else result("");
 }
 @Override public void onCreate(android.os.Bundle b){
  super.onCreate(b);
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
    if(r.isForMainFrame()&&"roamly://locate".equals(r.getUrl().toString())){locate();return true;}
    android.net.Uri u=r.getUrl();
    if(r.isForMainFrame()&&"https".equals(u.getScheme())&&java.util.Arrays.asList("rzp.io","rzp.io.in","razorpay.com").contains(u.getHost()))
     startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,u));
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
  web.evaluateJavascript("window.backPage && backPage()",new ValueCallback<String>(){
   public void onReceiveValue(String s){if(!"true".equals(s))finish();}
  });
 }
}
