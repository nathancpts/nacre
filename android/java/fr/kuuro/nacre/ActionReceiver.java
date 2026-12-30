package fr.kuuro.nacre;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

/** Boutons des notifications : enregistre la réponse sans ouvrir l'app. */
public final class ActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        try {
            JSONObject item = new JSONObject(i.getStringExtra("item"));
            JSONObject act = new JSONObject(i.getStringExtra("act"));
            int id = item.optInt("id", 1);
            if (act.has("snooze")) {
                Notifier.snooze(c, item, act.getInt("snooze"));
            }
            JSONObject ev = act.optJSONObject("event");
            if (ev != null) {
                ev.put("ts", System.currentTimeMillis());
                Store.pushEvent(c, ev.toString());
            }
            JSONArray groups = act.optJSONArray("cancel");
            for (int g = 0; groups != null && g < groups.length(); g++) Notifier.cancelGroup(c, groups.getString(g));
            String done = act.optString("done", "");
            if (done.isEmpty()) c.getSystemService(NotificationManager.class).cancel(id);
            else Notifier.confirm(c, id, done);
            MainActivity.ping("events");
        } catch (Exception e) {
            Log.e("Nacre", "Action de notification invalide", e);
        }
    }
}
