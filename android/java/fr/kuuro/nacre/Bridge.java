package fr.kuuro.nacre;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Fonctions du téléphone appelables depuis l'interface (voir src/native/bridge.ts). */
final class Bridge {
    private static final ExecutorService NET = Executors.newFixedThreadPool(3);
    private static final String[] ICONS = {"IconNacre", "IconNotes", "IconMeteo", "IconCalc"};
    private final MainActivity a;

    Bridge(MainActivity a) {
        this.a = a;
    }

    private static void check(String name) {
        if (!name.matches("[a-z0-9-]{1,24}")) throw new IllegalArgumentException("Nom de fichier");
    }

    /* ---------- Données ---------- */

    @JavascriptInterface
    public String load(String name) {
        check(name);
        // « ! » : le coffre du téléphone ne répond pas, l'interface prévient au lieu de repartir de zéro.
        if (!Store.ready(a)) return "!";
        String s = Store.read(a, name);
        return s == null ? "" : s;
    }

    @JavascriptInterface
    public void save(String name, String text) {
        check(name);
        Store.writeAsync(a, name, text);
    }

    @JavascriptInterface
    public String events() {
        return Store.drainEvents(a);
    }

    @JavascriptInterface
    public void wipe() {
        Notifier.setSchedule(a, "[]");
        Store.flush();
        if (Store.ready(a)) Store.wipe(a);
        else Store.reset(a);
        a.getSharedPreferences("reglages", 0).edit().clear().apply();
        a.getSystemService(NotificationManager.class).cancelAll();
    }

    @JavascriptInterface
    public void pref(String key, String value) {
        SharedPreferences.Editor e = a.getSharedPreferences("reglages", 0).edit();
        if (key.equals("autoUpdate") || key.equals("discret")) e.putBoolean(key, value.equals("true"));
        else if (key.equals("repo") && (value.isEmpty() || value.matches("[A-Za-z0-9_.-]{1,60}/[A-Za-z0-9_.-]{1,100}"))) e.putString(key, value);
        e.apply();
    }

    /* ---------- Téléphone ---------- */

    @JavascriptInterface
    public String info() {
        JSONObject o = new JSONObject();
        try {
            NotificationManager nm = a.getSystemService(NotificationManager.class);
            AlarmManager am = a.getSystemService(AlarmManager.class);
            o.put("version", Updater.currentName(a));
            o.put("code", Updater.currentCode(a));
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("device", Build.MANUFACTURER + " " + Build.MODEL);
            o.put("repo", Updater.repo(a));
            o.put("dark", a.isDark());
            o.put("notif", nm.areNotificationsEnabled());
            o.put("exact", Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms());
            o.put("install", a.getPackageManager().canRequestPackageInstalls());
            o.put("bio", canBio());
            o.put("insets", new JSONObject(a.insets()));
            o.put("debug", a.debuggable());
            o.put("icon", currentIcon(a));
        } catch (Exception ignored) {
        }
        return o.toString();
    }

    @JavascriptInterface
    public String takeRoute() {
        return a.takeRoute();
    }

    @JavascriptInterface
    public void ready() {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.markPainted();
            }
        });
    }

    @JavascriptInterface
    public void bars(boolean dark) {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.bars(dark);
            }
        });
    }

    /** Thème choisi dans l'app : Android l'applique aussi à l'écran de lancement (Android 12 et plus). */
    @JavascriptInterface
    public void theme(String mode) {
        if (Build.VERSION.SDK_INT < 31) return;
        try {
            android.app.UiModeManager m = a.getSystemService(android.app.UiModeManager.class);
            m.setApplicationNightMode("dark".equals(mode) ? android.app.UiModeManager.MODE_NIGHT_YES : "light".equals(mode) ? android.app.UiModeManager.MODE_NIGHT_NO : android.app.UiModeManager.MODE_NIGHT_AUTO);
        } catch (RuntimeException e) {
            android.util.Log.w("Nacre", "theme", e);
        }
    }

    @JavascriptInterface
    public void secure(boolean on) {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (on) a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            }
        });
    }

    @JavascriptInterface
    public void keepOn(boolean on) {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (on) a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
    }

    @JavascriptInterface
    public void haptic(String kind) {
        final int c;
        switch (kind) {
            case "success": c = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY; break;
            case "error": c = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS; break;
            case "heavy": c = HapticFeedbackConstants.LONG_PRESS; break;
            case "tick": c = HapticFeedbackConstants.CLOCK_TICK; break;
            default: c = HapticFeedbackConstants.VIRTUAL_KEY;
        }
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.web.performHapticFeedback(c);
            }
        });
    }

    /** [[durée, intensité 0-255], ...] ; un tableau vide arrête la vibration. */
    @JavascriptInterface
    public void vibrate(String json) {
        try {
            Vibrator v = a.getSystemService(Vibrator.class);
            JSONArray l = new JSONArray(json);
            if (v == null || !v.hasVibrator()) return;
            if (l.length() == 0) {
                v.cancel();
                return;
            }
            long[] t = new long[l.length()];
            int[] p = new int[l.length()];
            for (int i = 0; i < t.length; i++) {
                t[i] = Math.max(1, Math.min(10000, l.getJSONArray(i).getLong(0)));
                p[i] = Math.max(0, Math.min(255, l.getJSONArray(i).getInt(1)));
            }
            v.vibrate(VibrationEffect.createWaveform(t, p, -1));
        } catch (Exception ignored) {
        }
    }

    private boolean canBio() {
        try {
            return hasBio();
        } catch (RuntimeException e) {
            return false;
        }
    }

    private boolean hasBio() {
        if (Build.VERSION.SDK_INT < 28) return false;
        if (Build.VERSION.SDK_INT >= 30) {
            return a.getSystemService(BiometricManager.class).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS;
        }
        if (Build.VERSION.SDK_INT == 29) {
            return a.getSystemService(BiometricManager.class).canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
        }
        return a.getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
    }

    @JavascriptInterface
    public void bio(String title) {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.bio(title);
            }
        });
    }

    /* ---------- Notifications ---------- */

    @JavascriptInterface
    public void schedule(String json) {
        Notifier.setSchedule(a, json);
    }

    @JavascriptInterface
    public void cancel(String group) {
        Notifier.cancelGroup(a, group, 0);
    }

    @JavascriptInterface
    public void notify(String json) {
        try {
            Notifier.show(a, new JSONObject(json));
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public void askNotifications() {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.askNotifications();
            }
        });
    }

    @JavascriptInterface
    public void settings(String which) {
        Uri pkg = Uri.parse("package:" + a.getPackageName());
        Intent i;
        if (which.equals("notifications")) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName());
        } else if (which.equals("exact") && Build.VERSION.SDK_INT >= 31) {
            i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg);
        } else if (which.equals("install")) {
            i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, pkg);
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
        }
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    a.startActivity(i);
                } catch (Exception e) {
                    a.startActivity(new Intent(Settings.ACTION_SETTINGS));
                }
            }
        });
    }

    /* ---------- Liens, partage, fichiers ---------- */

    @JavascriptInterface
    public void open(String url) {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.openExternal(url);
            }
        });
    }

    @JavascriptInterface
    public void share(String json) {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject o = new JSONObject(json);
                    Intent i = new Intent(Intent.ACTION_SEND);
                    String text = o.optString("text", "");
                    if (o.has("data")) {
                        String name = o.optString("name", "nacre.png").replaceAll("[^A-Za-z0-9._ -]", "");
                        File f = new File(ShareProvider.dir(a), name);
                        OutputStream out = new FileOutputStream(f);
                        try {
                            out.write(Base64.decode(o.getString("data"), Base64.DEFAULT));
                        } finally {
                            out.close();
                        }
                        Uri u = Uri.parse("content://" + ShareProvider.AUTHORITY + "/" + Uri.encode(name));
                        i.setType(o.optString("mime", "image/png")).putExtra(Intent.EXTRA_STREAM, u)
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        i.setClipData(ClipData.newRawUri(name, u));
                    } else {
                        i.setType("text/plain");
                    }
                    if (!text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                    a.startActivity(Intent.createChooser(i, o.optString("title", "Partager")));
                } catch (Exception e) {
                    android.util.Log.e("Nacre", "Partage", e);
                }
            }
        });
    }

    @JavascriptInterface
    public void exportFile(String name, String mime, String base64) {
        byte[] data = Base64.decode(base64, Base64.DEFAULT);
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.export(name, mime, data);
            }
        });
    }

    @JavascriptInterface
    public void importFile() {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.pickFile();
            }
        });
    }

    @JavascriptInterface
    public void print(String html, String title) {
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.print(html, title);
            }
        });
    }

    /* ---------- Déguisement de l'icône ---------- */

    static String currentIcon(android.content.Context a) {
        PackageManager pm = a.getPackageManager();
        for (int i = 0; i < ICONS.length; i++) {
            int st = pm.getComponentEnabledSetting(new ComponentName(a, a.getPackageName() + "." + ICONS[i]));
            if (st == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return ICONS[i];
        }
        return ICONS[0];
    }

    @JavascriptInterface
    public void setIcon(String name) {
        boolean known = false;
        for (String s : ICONS) known |= s.equals(name);
        if (!known) return;
        PackageManager pm = a.getPackageManager();
        // On active d'abord la nouvelle entrée pour que l'app ne disparaisse jamais du lanceur.
        pm.setComponentEnabledSetting(new ComponentName(a, a.getPackageName() + "." + name),
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (String s : ICONS) {
            if (!s.equals(name)) {
                pm.setComponentEnabledSetting(new ComponentName(a, a.getPackageName() + "." + s),
                        PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            }
        }
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.nameTask();
            }
        });
    }

    /* ---------- Internet (articles, études, mises à jour) ---------- */

    @JavascriptInterface
    public void http(String id, String url) {
        NET.submit(new Runnable() {
            @Override
            public void run() {
                JSONObject o = new JSONObject();
                try {
                    o.put("t", "http").put("id", id);
                    int[] st = new int[1];
                    String body = Http.text(url, st);
                    o.put("status", st[0]).put("body", body);
                } catch (Exception e) {
                    try {
                        o.put("status", 0).put("body", String.valueOf(e.getMessage()));
                    } catch (Exception ignored) {
                    }
                }
                MainActivity.emit(o);
            }
        });
    }

    private static void update(String state, String key, Object value) {
        try {
            JSONObject o = new JSONObject().put("t", "update").put("state", state);
            if (key != null) o.put(key, value);
            MainActivity.emit(o);
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public void checkUpdate() {
        NET.submit(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject o = Updater.check(a);
                    update(o.getBoolean("isNew") ? "available" : "none", "meta", o);
                } catch (Exception e) {
                    update("error", "message", e instanceof java.net.UnknownHostException ? "Pas de connexion" : String.valueOf(e.getMessage()));
                }
            }
        });
    }

    @JavascriptInterface
    public void installUpdate(String meta) {
        NET.submit(new Runnable() {
            @Override
            public void run() {
                try {
                    if (!a.getPackageManager().canRequestPackageInstalls()) {
                        update("permission", null, null);
                        return;
                    }
                    File f = Updater.download(a, new JSONObject(meta), new Updater.Progress() {
                        @Override
                        public void on(int p) {
                            update("progress", "percent", p);
                        }
                    });
                    update("installing", null, null);
                    Store.flush();
                    Updater.install(a, f);
                } catch (Exception e) {
                    android.util.Log.e("Nacre", "Mise à jour", e);
                    update("error", "message", e instanceof java.net.UnknownHostException ? "Pas de connexion" : String.valueOf(e.getMessage()));
                }
            }
        });
    }
}
