package fr.kuuro.nacre;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONObject;

/** Repose les alarmes après un redémarrage, une mise à jour de l'app ou un changement d'heure. */
public final class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        Notifier.createChannels(c);
        Notifier.rearm(c);
        UpdateJob.ensure(c);
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) {
            Updater.cleanup(c);
            reopen(c);
        }
    }

    /** Après une mise à jour demandée depuis l'app, une notification permet d'y revenir d'un geste. */
    private static void reopen(Context c) {
        SharedPreferences sp = c.getSharedPreferences("reglages", 0);
        long asked = sp.getLong("maj", 0);
        c.getSystemService(NotificationManager.class).cancel("nacre", Notifier.UPDATE_ID);
        if (asked == 0) return;
        sp.edit().remove("maj").apply();
        if (System.currentTimeMillis() - asked > 15 * 60000L) return;
        try {
            Notifier.show(c, new JSONObject().put("id", Notifier.UPDATE_ID).put("ch", "app").put("open", "home")
                    .put("title", "Mise à jour installée").put("body", "Touche pour rouvrir l'app."));
        } catch (Exception ignored) {
        }
    }
}
