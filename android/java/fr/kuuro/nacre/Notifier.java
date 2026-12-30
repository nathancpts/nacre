package fr.kuuro.nacre;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * Le programme des notifications est calculé par l'app (voir src/core/notify.ts) et stocké ici.
 * Une seule alarme est posée à la fois : celle de la prochaine notification.
 */
final class Notifier {
    private static final String TAG = "Nacre";
    /** « Nouvelle version disponible », puis « Mise à jour installée ». */
    static final int UPDATE_ID = 9001;
    private static final String FILE = "programme";
    private static final String MODELS = "modeles";
    private static final long GRACE = 6 * 3600000L;

    private Notifier() {}

    static void createChannels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        channel(nm, "cycle", "Cycle et prévisions", NotificationManager.IMPORTANCE_DEFAULT);
        channel(nm, "rappels", "Rappels", NotificationManager.IMPORTANCE_HIGH);
        channel(nm, "minuteur", "Minuteurs", NotificationManager.IMPORTANCE_HIGH);
        channel(nm, "doux", "Bien-être", NotificationManager.IMPORTANCE_LOW);
        channel(nm, "app", "Mises à jour", NotificationManager.IMPORTANCE_LOW);
    }

    private static void channel(NotificationManager nm, String id, String name, int importance) {
        NotificationChannel ch = new NotificationChannel(id, name, importance);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        ch.setShowBadge(importance >= NotificationManager.IMPORTANCE_DEFAULT);
        nm.createNotificationChannel(ch);
    }

    /* ---------- Programme ---------- */

    static synchronized void setSchedule(Context c, String json) {
        try {
            JSONArray next;
            if (json.startsWith("{")) {
                JSONObject o = new JSONObject(json);
                next = o.getJSONArray("notes");
                Store.write(c, MODELS, String.valueOf(o.optJSONObject("tpl")));
            } else {
                next = new JSONArray(json);
            }
            JSONArray old = load(c);
            long now = System.currentTimeMillis();
            for (int i = 0; i < next.length(); i++) {
                JSONObject o = next.getJSONObject(i);
                if (isDaily(o)) o.put("day", dayOf(o.getLong("at")));
            }
            // Les reports demandés depuis une notification survivent au recalcul.
            for (int i = 0; i < old.length(); i++) {
                JSONObject o = old.getJSONObject(i);
                if (o.optBoolean("snoozed") && o.optLong("at") > now) next.put(o);
            }
            save(c, next);
            arm(c, next);
        } catch (Exception e) {
            Log.e(TAG, "Programme de notifications invalide", e);
        }
    }

    static synchronized void fireDue(Context c) {
        long now = System.currentTimeMillis();
        JSONArray list = load(c);
        JSONArray keep = new JSONArray();
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.optJSONObject(i);
            if (o == null) continue;
            long at = o.optLong("at");
            if (at > now + 1500) {
                keep.put(o);
                continue;
            }
            if (now - at <= o.optLong("ttl", GRACE)) show(c, o);
            if (isDaily(o) && move(o, now + 60000)) keep.put(o);
        }
        save(c, keep);
        arm(c, keep);
    }

    /** Après un redémarrage ou un changement d'heure : les rappels quotidiens sont recalés sur l'heure locale. */
    static synchronized void rearm(Context c) {
        JSONArray list = load(c);
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.optJSONObject(i);
            if (o == null || !isDaily(o)) continue;
            try {
                // Même jour, même heure affichée, dans le fuseau actuel.
                o.put("at", at(o.optLong("day", dayOf(o.getLong("at"))), o.getString("daily")));
            } catch (Exception ignored) {
            }
        }
        save(c, list);
        fireDue(c);
    }

    static synchronized void snooze(Context c, JSONObject item, int minutes) {
        try {
            JSONObject o = new JSONObject(item.toString());
            o.remove("daily");
            o.put("snoozed", true);
            o.put("at", System.currentTimeMillis() + minutes * 60000L);
            JSONArray list = load(c);
            list.put(o);
            save(c, list);
            arm(c, list);
        } catch (Exception e) {
            Log.e(TAG, "Report impossible", e);
        }
    }

    /**
     * Retire de l'écran les notifications d'un groupe et ses reports. Sur les « hours » prochaines heures,
     * les rappels uniques sont supprimés et les rappels quotidiens passent à la fois suivante.
     */
    static synchronized void cancelGroup(Context c, String group, int hours) {
        long now = System.currentTimeMillis();
        long limit = now + hours * 3600000L;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        try {
            for (StatusBarNotification s : nm.getActiveNotifications()) if (group.equals(s.getTag())) nm.cancel(s.getTag(), s.getId());
        } catch (RuntimeException e) {
            Log.w(TAG, "Notifications affichées illisibles", e);
        }
        JSONArray list = load(c);
        JSONArray keep = new JSONArray();
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.optJSONObject(i);
            if (o == null) continue;
            if (!group.equals(o.optString("group"))) keep.put(o);
            else if (o.optBoolean("snoozed")) continue;
            else if (o.optLong("at") >= limit) keep.put(o);
            else if (isDaily(o) && move(o, limit)) keep.put(o);
        }
        save(c, keep);
        arm(c, keep);
    }

    /** Relance un modèle préparé par l'app (minuteur de protection) à partir de maintenant. */
    static synchronized void again(Context c, String name) {
        try {
            String s = Store.read(c, MODELS);
            JSONArray tpl = s == null || !s.startsWith("{") ? null : new JSONObject(s).optJSONArray(name);
            if (tpl == null) return;
            JSONArray list = load(c);
            for (int i = 0; i < tpl.length(); i++) {
                JSONObject o = new JSONObject(tpl.getJSONObject(i).toString());
                o.put("at", System.currentTimeMillis() + o.getLong("in"));
                o.remove("in");
                list.put(o);
            }
            save(c, list);
            arm(c, list);
        } catch (Exception e) {
            Log.e(TAG, "Relance impossible", e);
        }
    }

    /* ---------- Dates ---------- */

    private static boolean isDaily(JSONObject o) {
        return o.optString("daily", "").length() == 5;
    }

    private static long dayOf(long t) {
        return Instant.ofEpochMilli(t).atZone(ZoneId.systemDefault()).toLocalDate().toEpochDay();
    }

    private static long at(long day, String hhmm) {
        return LocalDate.ofEpochDay(day).atTime(Integer.parseInt(hhmm.substring(0, 2)), Integer.parseInt(hhmm.substring(3, 5)))
                .atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }

    /**
     * Avance un rappel quotidien à sa prochaine date après « after ». « rule » le limite à certains jours
     * d'un cycle fixe : comprimés actifs d'une plaquette, changement de patch.
     */
    private static boolean move(JSONObject o, long after) {
        try {
            String hhmm = o.getString("daily");
            JSONObject r = o.optJSONObject("rule");
            long d = dayOf(after);
            for (int i = 0; i < 400; i++, d++) {
                long t = at(d, hhmm);
                if (t <= after) continue;
                if (r != null) {
                    long k = Math.floorMod(d - r.getLong("start"), r.getLong("len"));
                    if (k < r.getLong("from") || k >= r.getLong("to")) continue;
                }
                o.put("at", t).put("day", d);
                return true;
            }
        } catch (Exception e) {
            Log.e(TAG, "Rappel quotidien invalide", e);
        }
        return false;
    }

    private static JSONArray load(Context c) {
        try {
            String s = Store.read(c, FILE);
            return s == null ? new JSONArray() : new JSONArray(s);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static void save(Context c, JSONArray list) {
        Store.write(c, FILE, list.toString());
    }

    private static void arm(Context c, JSONArray list) {
        long min = Long.MAX_VALUE;
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.optJSONObject(i);
            if (o != null) min = Math.min(min, o.optLong("at", Long.MAX_VALUE));
        }
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, AlarmReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (min == Long.MAX_VALUE) {
            am.cancel(pi);
            return;
        }
        long at = Math.max(min, System.currentTimeMillis() + 500);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        try {
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    /* ---------- Affichage ---------- */

    static PendingIntent openIntent(Context c, String route, int code) {
        Intent i = new Intent(c, MainActivity.class)
                .setAction("fr.kuuro.nacre.OPEN")
                .setData(Uri.parse("nacre://open/" + Uri.encode(route)))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void show(Context c, JSONObject o) {
        try {
            int id = o.optInt("id", 1);
            String title = o.optString("title", "Nacre");
            String body = o.optString("body", "");
            String ch = o.optString("ch", "cycle");
            Notification.Builder b = new Notification.Builder(c, ch)
                    .setSmallIcon(R.drawable.ic_stat)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setStyle(new Notification.BigTextStyle().bigText(body))
                    .setColor(c.getColor(R.color.brand))
                    .setContentIntent(openIntent(c, o.optString("open", "home"), id * 10))
                    .setAutoCancel(true)
                    .setCategory(Notification.CATEGORY_REMINDER)
                    .setVisibility(Notification.VISIBILITY_PRIVATE)
                    .setPublicVersion(new Notification.Builder(c, ch)
                            .setSmallIcon(R.drawable.ic_stat)
                            .setColor(c.getColor(R.color.brand))
                            .setContentTitle(o.optString("pub", "Rappel"))
                            .build());
            long until = o.optLong("until", 0);
            if (until > System.currentTimeMillis()) {
                b.setOngoing(true).setAutoCancel(false).setUsesChronometer(true).setChronometerCountDown(true)
                        .setWhen(until).setShowWhen(true).setTimeoutAfter(until - System.currentTimeMillis())
                        .setOnlyAlertOnce(true);
            }
            JSONArray acts = o.optJSONArray("actions");
            for (int i = 0; acts != null && i < acts.length() && i < 3; i++) {
                JSONObject a = acts.getJSONObject(i);
                PendingIntent pi;
                if (a.has("open")) {
                    pi = openIntent(c, a.getString("open"), id * 10 + 1 + i);
                } else {
                    Intent in = new Intent(c, ActionReceiver.class)
                            .setData(Uri.parse("nacre://act/" + id + "/" + i))
                            .putExtra("item", o.toString())
                            .putExtra("act", a.toString());
                    pi = PendingIntent.getBroadcast(c, id * 10 + 1 + i, in,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                }
                b.addAction(new Notification.Action.Builder(Icon.createWithResource(c, R.drawable.ic_stat), a.optString("label"), pi).build());
            }
            c.getSystemService(NotificationManager.class).notify(o.optString("group", "nacre"), id, b.build());
        } catch (Exception e) {
            Log.e(TAG, "Notification impossible", e);
        }
    }

    /** Petit accusé de réception après un bouton, qui disparaît tout seul. */
    static void confirm(Context c, String group, int id, String text) {
        Notification n = new Notification.Builder(c, "doux")
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(c.getColor(R.color.brand))
                .setContentTitle(text)
                .setTimeoutAfter(2600)
                .setAutoCancel(true)
                .build();
        c.getSystemService(NotificationManager.class).notify(group, id, n);
    }
}
