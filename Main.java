package in.roamly.travel;
import android.webkit.*;
import android.view.*;
public class Main extends android.app.Activity {
 WebView web;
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
