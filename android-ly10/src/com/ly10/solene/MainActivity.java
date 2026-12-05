package com.ly10.solene;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Enveloppe Android de LY10 : le jeu (assets/www) tourne hors ligne dans une WebView plein écran paysage. */
public class MainActivity extends Activity {
    WebView web;
    long lastBack = 0;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new LyClient(this));
        web.setWebChromeClient(new WebChromeClient());
        web.setBackgroundColor(0xFF1A0C05);
        setContentView(web);
        enterFullscreen();
        web.loadUrl("file:///android_asset/www/index.html");
    }

    boolean openExternally(Uri uri) {
        if (uri == null || uri.getScheme() == null || "file".equals(uri.getScheme())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception e) { return false; }
        return true;
    }

    private void enterFullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) enterFullscreen(); }

    /** Retour = Échap dans le jeu (menu / pause) ; deux retours rapprochés quittent. */
    @Override public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (web == null || now - lastBack < 1500) { super.onBackPressed(); return; }
        lastBack = now;
        web.evaluateJavascript("(function(){try{var e=new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,bubbles:true});document.dispatchEvent(e);}catch(x){}})()", null);
    }

    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }
}

class LyClient extends WebViewClient {
    private final MainActivity a;
    LyClient(MainActivity a) { this.a = a; }
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return a.openExternally(r.getUrl()); }
}
