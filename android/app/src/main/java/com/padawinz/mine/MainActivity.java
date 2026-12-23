package com.padawinz.mine;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.TextView;
import java.io.InputStream;
import java.util.Collections;
import org.json.JSONObject;

/** Full screen host for the game (WebGL2, bundled in assets) plus the few native features it needs. */
public class MainActivity extends Activity {
    static final String ORIGIN = "https://game.mine.invalid/";   // never leaves the phone: every request is answered from assets
    static MainActivity current;
    WebView web;
    Updater updater;
    private int crashes;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        current = this;
        updater = new Updater(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        start();
    }

    private void start() {
        try { web = new WebView(this); } catch (Exception e) {
            message("Android System WebView is missing or updating. Please update it in the Play Store and open the game again."); return;
        }
        web.setBackgroundColor(0xFF14110E);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setHapticFeedbackEnabled(false); web.setOnLongClickListener(v -> true);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String p = r.getUrl().getPath();
                if (!r.getUrl().toString().startsWith(ORIGIN) || p == null) return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", Collections.emptyMap(), null);
                p = p.equals("/") ? "index.html" : p.substring(1);
                try {
                    InputStream in = getAssets().open(p);
                    String m = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".jpg") ? "image/jpeg" : p.endsWith(".webp") ? "image/webp" : "application/octet-stream";
                    return new WebResourceResponse(m, m.startsWith("text") ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), in);
                } catch (Exception e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", Collections.emptyMap(), null); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().startsWith(ORIGIN); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { web = null; setContentView(new View(MainActivity.this)); v.destroy(); if (++crashes < 3) start(); else message("The game's 3D view keeps closing on this phone. Update Android System WebView in the Play Store, or restart the phone, then open the game again."); return true; }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        immersive();
        web.loadUrl(ORIGIN);
    }

    private void message(String s) { TextView t = new TextView(this); t.setTextSize(18); t.setTextColor(0xFFF3EDE4); t.setPadding(90, 90, 90, 90); t.setText(s); setContentView(t); }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) { c.hide(WindowInsets.Type.systemBars()); c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); }
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }

    /** Sends an event to window.onUpdate in the game. */
    void send(JSONObject o) { android.util.Log.i("Mine", "update " + o); runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.onUpdate&&window.onUpdate(" + o + ")", null); }); }

    private void back() { if (web == null) { finish(); return; } web.evaluateJavascript("!!(window.onBack&&window.onBack())", v -> { if (!"true".equals(v)) moveTaskToBack(true); }); }
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }
    @Override protected void onPause() { if (web != null) { web.evaluateJavascript("window.onAppPause&&window.onAppPause()", null); web.onPause(); } super.onPause(); }
    @Override protected void onResume() { super.onResume(); current = this; if (web != null) { web.onResume(); web.evaluateJavascript("window.onAppResume&&window.onAppResume()", null); } }
    @Override protected void onDestroy() { if (current == this) current = null; if (web != null) { WebView w = web; web = null; setContentView(new View(this)); w.destroy(); } super.onDestroy(); }

    class Bridge {
        @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
        @JavascriptInterface public void vibrate(int ms) { Vibrator v = getSystemService(Vibrator.class); if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(200, ms)), VibrationEffect.DEFAULT_AMPLITUDE)); }
        @JavascriptInterface public void copy(String t) { runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Mine log", t))); }
        @JavascriptInterface public void checkUpdate() { updater.check(); }
        @JavascriptInterface public void installUpdate() { updater.install(); }
    }
}
