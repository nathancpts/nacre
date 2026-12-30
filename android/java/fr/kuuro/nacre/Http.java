package fr.kuuro.nacre;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Requêtes HTTPS limitées à une courte liste de serveurs. Aucune donnée personnelle n'est envoyée. */
final class Http {
    private static final String[] HOSTS = {
        "github.com", "api.github.com", "raw.githubusercontent.com",
        "objects.githubusercontent.com", "release-assets.githubusercontent.com",
        "eutils.ncbi.nlm.nih.gov"
    };

    private Http() {}

    static boolean allowed(URL u) {
        if (!"https".equals(u.getProtocol())) return false;
        for (String h : HOSTS) if (h.equals(u.getHost())) return true;
        return false;
    }

    static HttpURLConnection connect(String url) throws IOException {
        URL u = new URL(url);
        for (int hop = 0; hop < 6; hop++) {
            if (!allowed(u)) throw new IOException("Serveur non autorisé : " + u.getHost());
            HttpURLConnection h = (HttpURLConnection) u.openConnection();
            h.setInstanceFollowRedirects(false);
            h.setConnectTimeout(12000);
            h.setReadTimeout(25000);
            h.setRequestProperty("User-Agent", "Nacre-Android");
            h.setRequestProperty("Accept", "*/*");
            int code = h.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = h.getHeaderField("Location");
                h.disconnect();
                if (loc == null) throw new IOException("Redirection vide");
                u = new URL(u, loc);
                continue;
            }
            return h;
        }
        throw new IOException("Trop de redirections");
    }

    static String text(String url, int[] status) throws IOException {
        HttpURLConnection h = connect(url);
        try {
            int code = h.getResponseCode();
            if (status != null) status[0] = code;
            InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream();
            return in == null ? "" : new String(Store.readAll(in, 8 * 1024 * 1024), StandardCharsets.UTF_8);
        } finally {
            h.disconnect();
        }
    }
}
