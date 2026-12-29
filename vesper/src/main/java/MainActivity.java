package io.github.dromidobari.vesper;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebSettings;
import android.view.View;
import android.view.WindowManager;

public class MainActivity extends Activity {
    private WebView city;
    private static final int PICK_TRACK = 731;
    private ValueCallback<Uri[]> pendingTrack;

    private void completePicker(Uri result) {
        ValueCallback<Uri[]> callback = pendingTrack;
        pendingTrack = null;
        if (callback != null) callback.onReceiveValue(result == null ? null : new Uri[]{result});
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_TRACK) return;
        Uri selected = resultCode == RESULT_OK && data != null ? data.getData() : null;
        if (selected != null && !"content".equals(selected.getScheme())) selected = null;
        completePicker(selected);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        // The system can override the request for thermal or display constraints.
        WindowManager.LayoutParams layout = getWindow().getAttributes();
        layout.preferredRefreshRate = 60f;
        getWindow().setAttributes(layout);
        city = new WebView(this);
        city.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                        FileChooserParams params) {
                if (!"file:///android_asset/index.html".equals(view.getUrl())) return false;
                completePicker(null);
                pendingTrack = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("audio/*")
                    .putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try {
                    startActivityForResult(pick, PICK_TRACK);
                } catch (ActivityNotFoundException unavailable) {
                    completePicker(null);
                }
                return true;
            }
        });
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
        completePicker(null);
        city.destroy();
        super.onDestroy();
    }
}
