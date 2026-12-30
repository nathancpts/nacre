package fr.kuuro.nacre;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Fichiers privés chiffrés (AES-256-GCM). Une clé de données aléatoire chiffre les fichiers ;
 * elle est elle-même enfermée dans le coffre matériel Android (Keystore).
 */
final class Store {
    private static final String TAG = "Nacre";
    private static final String ALIAS = "nacre-data-v1";
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static SecretKey dataKey;
    private static volatile Future<?> last;

    private Store() {}

    /* ---------- API ---------- */

    /** Le coffre du téléphone rend-il la clé ? Plusieurs essais : il répond parfois en retard après un démarrage. */
    static synchronized boolean ready(Context c) {
        for (int i = 0; i < 4; i++) {
            try {
                key(c);
                return true;
            } catch (Exception e) {
                Log.w(TAG, "Coffre indisponible", e);
            }
            try {
                Thread.sleep(150L * (i + 1));
            } catch (InterruptedException e) {
                break;
            }
        }
        return false;
    }

    static synchronized String read(Context c, String name) {
        try {
            key(c);
        } catch (Exception e) {
            // Sans clé, le fichier n'est pas abîmé : on n'y touche pas.
            Log.w(TAG, "Lecture reportée : " + name, e);
            return null;
        }
        File f = new File(c.getFilesDir(), name + ".bin");
        File bak = new File(c.getFilesDir(), name + ".bak");
        for (File file : new File[] {f, bak}) {
            if (!file.exists()) continue;
            try {
                return new String(open(c, readAll(file)), StandardCharsets.UTF_8);
            } catch (Exception e) {
                Log.e(TAG, "Lecture impossible : " + file.getName(), e);
            }
        }
        if (f.exists()) {
            // On ne supprime jamais un fichier illisible : il est mis de côté.
            f.renameTo(new File(c.getFilesDir(), name + ".illisible-" + System.currentTimeMillis()));
        }
        return null;
    }

    static synchronized boolean write(Context c, String name, String text) {
        File dir = c.getFilesDir();
        File tmp = new File(dir, name + ".tmp");
        File f = new File(dir, name + ".bin");
        File bak = new File(dir, name + ".bak");
        try {
            byte[] box = seal(c, text.getBytes(StandardCharsets.UTF_8));
            FileOutputStream out = new FileOutputStream(tmp);
            try {
                out.write(box);
                out.getFD().sync();
            } finally {
                out.close();
            }
            // Une copie de secours par jour, au cas où le fichier principal serait abîmé.
            if (f.exists() && (!bak.exists() || System.currentTimeMillis() - bak.lastModified() > 86400000L)) {
                f.renameTo(bak);
            }
            if (!tmp.renameTo(f)) throw new IOException("Renommage refusé");
            return true;
        } catch (Exception e) {
            Log.e(TAG, "Écriture impossible : " + name, e);
            return false;
        }
    }

    static void writeAsync(Context c, String name, String text) {
        final Context app = c.getApplicationContext();
        last = IO.submit(new Runnable() {
            @Override
            public void run() {
                write(app, name, text);
            }
        });
    }

    /** Attend la fin des écritures en cours (appelé quand l'app passe en arrière-plan). */
    static void flush() {
        Future<?> f = last;
        if (f == null) return;
        try {
            f.get(1500, TimeUnit.MILLISECONDS);
        } catch (Exception ignored) {
        }
    }

    static synchronized void wipe(Context c) {
        File[] all = c.getFilesDir().listFiles();
        if (all == null) return;
        for (File f : all) {
            if (f.isFile() && !f.getName().startsWith("cle.")) f.delete();
        }
    }

    /** Dernier recours, demandé par l'utilisatrice : nouvelle clé, journal vide. */
    static synchronized void reset(Context c) {
        wipe(c);
        new File(c.getFilesDir(), "cle.bin").delete();
        new File(c.getFilesDir(), "cle.raw").delete();
        dataKey = null;
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            ks.deleteEntry(ALIAS);
        } catch (Exception e) {
            Log.w(TAG, "Ancienne clé non supprimée", e);
        }
    }

    /* ---------- File d'événements (boutons de notification) ---------- */

    static synchronized void pushEvent(Context c, String json) {
        String cur = read(c, "evenements");
        String next = (cur == null || cur.length() < 3) ? "[" + json + "]" : cur.substring(0, cur.length() - 1) + "," + json + "]";
        write(c, "evenements", next);
    }

    static synchronized String drainEvents(Context c) {
        String cur = read(c, "evenements");
        if (cur == null || cur.length() < 3) return "[]";
        write(c, "evenements", "[]");
        return cur;
    }

    /* ---------- Chiffrement ---------- */

    private static byte[] seal(Context c, byte[] plain) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key(c));
        return pack(cipher.getIV(), cipher.doFinal(plain));
    }

    private static byte[] open(Context c, byte[] box) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        int n = box[1];
        cipher.init(Cipher.DECRYPT_MODE, key(c), new GCMParameterSpec(128, box, 2, n));
        return cipher.doFinal(box, 2 + n, box.length - 2 - n);
    }

    private static byte[] pack(byte[] iv, byte[] ct) {
        return ByteBuffer.allocate(2 + iv.length + ct.length).put((byte) 1).put((byte) iv.length).put(iv).put(ct).array();
    }

    private static SecretKey key(Context c) throws Exception {
        if (dataKey != null) return dataKey;
        File f = new File(c.getFilesDir(), "cle.bin");
        File plain = new File(c.getFilesDir(), "cle.raw");
        if (f.exists()) {
            byte[] box = readAll(f);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            int n = box[1];
            SecretKey wrap = storedKey();
            // Ne jamais créer une nouvelle clé ici : l'ancienne serait perdue, et le journal avec.
            if (wrap == null) throw new IOException("Clé absente du coffre");
            cipher.init(Cipher.DECRYPT_MODE, wrap, new GCMParameterSpec(128, box, 2, n));
            dataKey = new SecretKeySpec(cipher.doFinal(box, 2 + n, box.length - 2 - n), "AES");
            return dataKey;
        }
        if (plain.exists()) {
            dataKey = new SecretKeySpec(readAll(plain), "AES");
            return dataKey;
        }
        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        byte[] box;
        File target;
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            SecretKey wrap = storedKey();
            cipher.init(Cipher.ENCRYPT_MODE, wrap != null ? wrap : newKey());
            box = pack(cipher.getIV(), cipher.doFinal(raw));
            target = f;
        } catch (Exception e) {
            // Coffre matériel indisponible (rare) : la clé reste dans l'espace privé de l'app.
            Log.w(TAG, "Keystore indisponible", e);
            box = raw;
            target = plain;
        }
        FileOutputStream out = new FileOutputStream(target);
        try {
            out.write(box);
            out.getFD().sync();
        } finally {
            out.close();
        }
        dataKey = new SecretKeySpec(raw, "AES");
        return dataKey;
    }

    private static SecretKey storedKey() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        return (SecretKey) ks.getKey(ALIAS, null);
    }

    private static SecretKey newKey() throws Exception {
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return g.generateKey();
    }

    static byte[] readAll(File f) throws IOException {
        InputStream in = new FileInputStream(f);
        try {
            return readAll(in, 64 * 1024 * 1024);
        } finally {
            in.close();
        }
    }

    static byte[] readAll(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            if (out.size() > max) throw new IOException("Fichier trop gros");
        }
        return out.toByteArray();
    }
}
