package fr.kuuro.nacre;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;

/**
 * Mises à jour depuis les « Releases » du dépôt GitHub.
 * L'APK n'est installé que s'il porte la même signature que l'app déjà en place
 * et que son empreinte SHA-256 correspond à celle annoncée.
 */
final class Updater {
    interface Progress {
        void on(int percent);
    }

    private Updater() {}

    static String repo(Context c) {
        String custom = c.getSharedPreferences("reglages", 0).getString("repo", "");
        return custom.isEmpty() ? c.getString(R.string.update_repo) : custom;
    }

    static int currentCode(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? (int) p.getLongVersionCode() : p.versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return 0;
        }
    }

    static String currentName(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "?";
        }
    }

    /** Renvoie la fiche de la dernière version publiée, avec « isNew » si elle est plus récente. */
    static JSONObject check(Context c) throws Exception {
        int[] st = new int[1];
        String body = Http.text("https://github.com/" + repo(c) + "/releases/latest/download/update.json", st);
        if (st[0] == 404) throw new IOException("Aucune version publiée pour l'instant");
        if (st[0] != 200) throw new IOException("GitHub a répondu " + st[0]);
        JSONObject o = new JSONObject(body);
        o.put("isNew", o.getInt("versionCode") > currentCode(c) && o.optInt("minSdk", 26) <= Build.VERSION.SDK_INT);
        return o;
    }

    static File apk(Context c) {
        File d = new File(c.getCacheDir(), "maj");
        d.mkdirs();
        return new File(d, "nacre.apk");
    }

    static void cleanup(Context c) {
        apk(c).delete();
    }

    static File download(Context c, JSONObject meta, Progress p) throws Exception {
        String url = meta.getString("url");
        String want = meta.getString("sha256").toLowerCase();
        File out = apk(c);
        if (out.exists() && want.equals(sha256(out))) {
            verify(c, out, meta.getInt("versionCode"));
            return out;
        }
        HttpURLConnection h = Http.connect(url);
        try {
            if (h.getResponseCode() != 200) throw new IOException("Téléchargement refusé (" + h.getResponseCode() + ")");
            long total = meta.optLong("size", h.getContentLength());
            InputStream in = h.getInputStream();
            OutputStream o = new FileOutputStream(out);
            try {
                byte[] buf = new byte[32768];
                long got = 0;
                int n;
                int lastPct = -1;
                while ((n = in.read(buf)) > 0) {
                    o.write(buf, 0, n);
                    got += n;
                    int pct = total > 0 ? (int) Math.min(100, got * 100 / total) : 0;
                    if (pct != lastPct && p != null) p.on(lastPct = pct);
                }
            } finally {
                o.close();
            }
        } finally {
            h.disconnect();
        }
        if (!want.equals(sha256(out))) {
            out.delete();
            throw new IOException("Le fichier reçu est incomplet, réessaie");
        }
        verify(c, out, meta.getInt("versionCode"));
        return out;
    }

    private static void verify(Context c, File apk, int code) throws Exception {
        PackageManager pm = c.getPackageManager();
        // Android 9 ne remplit pas toujours les certificats d'un fichier : on lit aussi l'ancien champ.
        int flag = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES | PackageManager.GET_SIGNATURES : PackageManager.GET_SIGNATURES;
        PackageInfo a = pm.getPackageArchiveInfo(apk.getPath(), flag);
        PackageInfo me = pm.getPackageInfo(c.getPackageName(), flag);
        if (a == null || !c.getPackageName().equals(a.packageName)) throw new IOException("Ce fichier n'est pas Nacre");
        Signature[] sa = sigs(a), sm = sigs(me);
        // Champ illisible : Android refait lui-même ce contrôle à l'installation.
        if (sa != null && sm != null && !new HashSet<>(Arrays.asList(sa)).equals(new HashSet<>(Arrays.asList(sm)))) {
            apk.delete();
            throw new IOException("Signature différente : mise à jour refusée");
        }
    }

    private static Signature[] sigs(PackageInfo p) {
        if (Build.VERSION.SDK_INT >= 28 && p.signingInfo != null) return p.signingInfo.getApkContentsSigners();
        return p.signatures;
    }

    static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        InputStream in = new FileInputStream(f);
        try {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        } finally {
            in.close();
        }
        StringBuilder s = new StringBuilder();
        for (byte b : md.digest()) s.append(String.format("%02x", b));
        return s.toString();
    }

    static void install(Context c, File apk) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(c.getPackageName());
        sp.setSize(apk.length());
        // À partir d'Android 12, une app peut se mettre à jour elle-même sans redemander.
        if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(sp);
        PackageInstaller.Session s = pi.openSession(id);
        try {
            OutputStream out = s.openWrite("nacre.apk", 0, apk.length());
            InputStream in = new FileInputStream(apk);
            try {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            } finally {
                in.close();
                out.close();
            }
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
            PendingIntent cb = PendingIntent.getBroadcast(c, id, new Intent(c, InstallReceiver.class), flags);
            // Android ferme l'app pendant l'installation : on s'en souvient pour proposer de la rouvrir.
            c.getSharedPreferences("reglages", 0).edit().putLong("maj", System.currentTimeMillis()).commit();
            s.commit(cb.getIntentSender());
        } finally {
            s.close();
        }
    }
}
