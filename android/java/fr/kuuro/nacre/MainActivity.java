package fr.kuuro.nacre;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.ViewTreeObserver;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.util.HashMap;
import java.util.Map;

/** Affiche l'interface (assets/www) et relie le web au téléphone. */
public final class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private static final int REQ_EXPORT = 11, REQ_IMPORT = 12, REQ_NOTIF = 13;
    private static final String CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            + "img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; base-uri 'none'; form-action 'none'";
    private static WeakReference<MainActivity> live = new WeakReference<>(null);
    private static final Handler UI = new Handler(Looper.getMainLooper());

    WebView web;
    private FrameLayout root;
    private WebView printView;
    private byte[] pendingExport;
    private boolean painted;
    private String route = "";
    private String insets = "{\"top\":24,\"right\":0,\"bottom\":0,\"left\":0,\"ime\":false}";

    /* ---------- Vie de l'écran ---------- */

    @Override
    protected void onCreate(Bundle ignored) {
        super.onCreate(null);
        live = new WeakReference<>(this);
        route = routeOf(getIntent());

        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        if (Build.VERSION.SDK_INT >= 29) w.setNavigationBarContrastEnforced(false);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }

        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.bg));
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                return applyInsets(in);
            }
        });
        buildWeb();
        setContentView(root);
        bars(isDark());
        nameTask();

        // L'écran d'accueil reste affiché jusqu'au premier rendu de l'interface.
        root.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override
            public boolean onPreDraw() {
                if (!painted) return false;
                root.getViewTreeObserver().removeOnPreDrawListener(this);
                return true;
            }
        });
        UI.postDelayed(new Runnable() {
            @Override
            public void run() {
                markPainted();
            }
        }, 4000);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, new android.window.OnBackInvokedCallback() {
                @Override
                public void onBackInvoked() {
                    back();
                }
            });
        }
    }

    /** Dans la liste des apps récentes, l'app porte le nom de son déguisement. */
    void nameTask() {
        String i = Bridge.currentIcon(this);
        int l = i.equals("IconNotes") ? R.string.alias_notes : i.equals("IconMeteo") ? R.string.alias_meteo : i.equals("IconCalc") ? R.string.alias_calc : R.string.app_name;
        setTaskDescription(new android.app.ActivityManager.TaskDescription(getString(l)));
    }

    void markPainted() {
        painted = true;
        root.invalidate();
    }

    private void buildWeb() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setTextZoom(Math.min(120, Math.max(90, Math.round(getResources().getConfiguration().fontScale * 100))));
        if (Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(false);
        if (debuggable()) WebView.setWebContentsDebuggingEnabled(true);
        web.addJavascriptInterface(new Bridge(this), "NacreNative");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                if (debuggable() || m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.println(m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? Log.ERROR : Log.INFO,
                            "NacreJS", m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                }
                return true;
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        web.loadUrl("https://" + HOST + "/index.html");
    }

    boolean debuggable() {
        return (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String r = routeOf(i);
        if (!r.isEmpty()) send("route", "route", r);
    }

    private static String routeOf(Intent i) {
        Uri d = i == null ? null : i.getData();
        if (d == null || !"nacre".equals(d.getScheme()) || d.getLastPathSegment() == null) return "";
        return d.getLastPathSegment();
    }

    String takeRoute() {
        String r = route;
        route = "";
        return r;
    }

    @Override
    protected void onStart() {
        super.onStart();
        getSystemService(android.app.NotificationManager.class).cancel("nacre", Notifier.UPDATE_ID);
        web.onResume();
    }

    @Override
    protected void onResume() {
        super.onResume();
        send("resume", null, null);
    }

    @Override
    protected void onPause() {
        send("pause", null, null);
        super.onPause();
    }

    @Override
    protected void onStop() {
        Store.flush();
        web.onPause();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (live.get() == this) live = new WeakReference<>(null);
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        root.setBackgroundColor(getColor(R.color.bg));
        web.setBackgroundColor(getColor(R.color.bg));
        web.getSettings().setTextZoom(Math.min(120, Math.max(90, Math.round(c.fontScale * 100))));
        try {
            emit(new JSONObject().put("t", "theme").put("dark", isDark()));
        } catch (Exception ignored) {
        }
    }

    boolean isDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override
    public void onBackPressed() {
        back();
    }

    private void back() {
        web.evaluateJavascript("window.__back ? window.__back() : false", new android.webkit.ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) {
                if (!"true".equals(v)) moveTaskToBack(true);
            }
        });
    }

    /* ---------- Marges système (encoche, barres, clavier) ---------- */

    private WindowInsets applyInsets(WindowInsets in) {
        int l, t, r, b, ime = 0;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            l = s.left;
            t = s.top;
            r = s.right;
            b = s.bottom;
            ime = in.getInsets(WindowInsets.Type.ime()).bottom;
        } else {
            l = in.getSystemWindowInsetLeft();
            t = in.getSystemWindowInsetTop();
            r = in.getSystemWindowInsetRight();
            b = in.getStableInsetBottom();
            int full = in.getSystemWindowInsetBottom();
            if (full > b + 80 * getResources().getDisplayMetrics().density) ime = full;
        }
        root.setPadding(0, 0, 0, ime);
        float d = getResources().getDisplayMetrics().density;
        insets = "{\"top\":" + t / d + ",\"right\":" + r / d + ",\"bottom\":" + (ime > 0 ? 0 : b / d)
                + ",\"left\":" + l / d + ",\"ime\":" + (ime > 0) + "}";
        try {
            emit(new JSONObject().put("t", "insets").put("v", new JSONObject(insets)));
        } catch (Exception ignored) {
        }
        return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
    }

    String insets() {
        return insets;
    }

    void bars(boolean dark) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(dark ? 0 : m, m);
        } else {
            View v = getWindow().getDecorView();
            int f = v.getSystemUiVisibility();
            int m = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            v.setSystemUiVisibility(dark ? f & ~m : f | m);
        }
    }

    /* ---------- Messages vers l'interface ---------- */

    static void emit(JSONObject o) {
        final String js = "window.__native && window.__native(" + o + ")";
        UI.post(new Runnable() {
            @Override
            public void run() {
                MainActivity a = live.get();
                if (a != null && a.web != null) a.web.evaluateJavascript(js, null);
            }
        });
    }

    static void ping(String type) {
        try {
            emit(new JSONObject().put("t", type));
        } catch (Exception ignored) {
        }
    }

    private static void send(String type, String key, String value) {
        try {
            JSONObject o = new JSONObject().put("t", type);
            if (key != null) o.put(key, value);
            emit(o);
        } catch (Exception ignored) {
        }
    }

    /* ---------- Fichiers embarqués ---------- */

    private static final Map<String, String> MIME = new HashMap<>();

    static {
        String[][] m = {
            {"html", "text/html"}, {"js", "text/javascript"}, {"css", "text/css"}, {"json", "application/json"},
            {"svg", "image/svg+xml"}, {"png", "image/png"}, {"webp", "image/webp"}, {"jpg", "image/jpeg"},
            {"woff2", "font/woff2"}, {"txt", "text/plain"}
        };
        for (String[] p : m) MIME.put(p[0], p[1]);
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("data".equals(u.getScheme())) return null;
            // L'interface ne charge jamais rien depuis Internet.
            if (!HOST.equals(u.getHost())) return reply(403, "Interdit", "text/plain", new ByteArrayInputStream(new byte[0]));
            String p = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath();
            if (p.contains("..")) return reply(404, "Introuvable", "text/plain", new ByteArrayInputStream(new byte[0]));
            String mime = MIME.get(p.substring(p.lastIndexOf('.') + 1));
            try {
                InputStream in = getAssets().open("www" + p);
                return reply(200, "OK", mime == null ? "application/octet-stream" : mime, in);
            } catch (IOException e) {
                return reply(404, "Introuvable", "text/plain", new ByteArrayInputStream(new byte[0]));
            }
        }

        private WebResourceResponse reply(int code, String reason, String mime, InputStream in) {
            Map<String, String> h = new HashMap<>();
            h.put("Content-Security-Policy", CSP);
            h.put("Cache-Control", "no-cache");
            h.put("X-Content-Type-Options", "nosniff");
            boolean text = mime.startsWith("text/") || mime.contains("json") || mime.contains("svg");
            return new WebResourceResponse(mime, text ? "utf-8" : null, code, reason, h, in);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            openExternal(r.getUrl().toString());
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // Le moteur web a été arrêté (mémoire) : on le relance, les données sont déjà enregistrées.
            root.removeView(web);
            web.destroy();
            buildWeb();
            return true;
        }
    }

    void openExternal(String url) {
        Uri u = Uri.parse(url);
        String s = String.valueOf(u.getScheme());
        try {
            switch (s) {
                case "https":
                case "mailto":
                    startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    break;
                case "tel":
                    startActivity(new Intent(Intent.ACTION_DIAL, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    break;
                case "sms":
                case "smsto":
                    startActivity(new Intent(Intent.ACTION_SENDTO, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    break;
                default:
                    Log.w("Nacre", "Lien ignoré : " + s);
            }
        } catch (Exception e) {
            send("toast", "text", "Aucune application pour ouvrir ce lien");
        }
    }

    /* ---------- Import, export, impression ---------- */

    void export(String name, String mime, byte[] data) {
        pendingExport = data;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime).putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(i, REQ_EXPORT);
        } catch (Exception e) {
            send("toast", "text", "Ce téléphone n'a pas de gestionnaire de fichiers");
        }
    }

    void pickFile() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        try {
            startActivityForResult(i, REQ_IMPORT);
        } catch (Exception e) {
            send("toast", "text", "Ce téléphone n'a pas de gestionnaire de fichiers");
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        Uri u = data == null ? null : data.getData();
        if (res != RESULT_OK || u == null) {
            pendingExport = null;
            return;
        }
        final byte[] bytes = pendingExport;
        pendingExport = null;
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    if (req == REQ_EXPORT && bytes != null) {
                        OutputStream o = getContentResolver().openOutputStream(u, "wt");
                        try {
                            o.write(bytes);
                        } finally {
                            o.close();
                        }
                        send("toast", "text", "Fichier enregistré");
                    } else if (req == REQ_IMPORT) {
                        InputStream in = getContentResolver().openInputStream(u);
                        byte[] all;
                        try {
                            all = Store.readAll(in, 24 * 1024 * 1024);
                        } finally {
                            in.close();
                        }
                        send("import", "data", Base64.encodeToString(all, Base64.NO_WRAP));
                    }
                } catch (Exception e) {
                    Log.e("Nacre", "Fichier", e);
                    send("toast", "text", req == REQ_EXPORT ? "Enregistrement impossible" : "Fichier illisible");
                }
            }
        }).start();
    }

    void print(String html, String title) {
        WebView p = new WebView(this);
        p.setWebViewClient(new WebViewClient() {
            private boolean done;

            @Override
            public void onPageFinished(WebView v, String url) {
                if (done) return;
                done = true;
                PrintManager pm = getSystemService(PrintManager.class);
                pm.print(title, v.createPrintDocumentAdapter(title),
                        new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            }
        });
        p.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
        printView = p;
    }

    /* ---------- Empreinte, notifications ---------- */

    void bio(String title) {
        if (Build.VERSION.SDK_INT < 28) {
            send("bio", "ok", "");
            return;
        }
        BiometricPrompt.Builder b = new BiometricPrompt.Builder(this).setTitle(title)
                .setNegativeButton("Utiliser mon code", getMainExecutor(), new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface d, int x) {
                        send("bio", "ok", "");
                    }
                });
        if (Build.VERSION.SDK_INT >= 30) {
            b.setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK);
        }
        b.build().authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                send("bio", "ok", "1");
            }

            @Override
            public void onAuthenticationError(int code, CharSequence msg) {
                send("bio", "ok", "");
            }
        });
    }

    boolean deviceLocked() {
        KeyguardManager km = getSystemService(KeyguardManager.class);
        return km != null && km.isKeyguardLocked();
    }

    void askNotifications() {
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] {android.Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
        else ping("perm");
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] p, int[] g) {
        super.onRequestPermissionsResult(req, p, g);
        if (req == REQ_NOTIF) ping("perm");
    }
}
