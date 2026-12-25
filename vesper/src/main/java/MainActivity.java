package io.github.dromidobari.vesper;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebSettings;
import android.view.View;
import android.view.WindowManager;

public class MainActivity extends Activity {
    private WebView city;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        // The system can override the request for thermal or display constraints.
        WindowManager.LayoutParams layout = getWindow().getAttributes();
        layout.preferredRefreshRate = 60f;
        getWindow().setAttributes(layout);
        city = new WebView(this);
        city.setWebChromeClient(new android.webkit.WebChromeClient());
        city.setBackgroundColor(0xff080919);
        WebSettings settings = city.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        setContentView(city);
        city.loadUrl("file:///android_asset/index.html");
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) city.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onBackPressed() {
        city.evaluateJavascript("window.vesperBack && vesperBack()", result -> {
            if (!"true".equals(result) && !isFinishing()) finish();
        });
    }

    @Override protected void onPause() {
        city.evaluateJavascript("window.suspendFlight && suspendFlight()", null);
        city.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        city.onResume();
    }
    @Override protected void onDestroy() {
        city.destroy();
        super.onDestroy();
    }
}
