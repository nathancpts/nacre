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
            String group = item.optString("group", "nacre");
            if (act.has("snooze")) {
                Notifier.snooze(c, item, act.getInt("snooze"));
            }
            JSONObject ev = act.optJSONObject("event");
            if (ev != null) {
                ev.put("ts", System.currentTimeMillis());
                Store.pushEvent(c, ev.toString());
            }
            JSONArray groups = act.optJSONArray("cancel");
            for (int g = 0; groups != null && g < groups.length(); g++) {
                String[] p = groups.getString(g).split(":");
                Notifier.cancelGroup(c, p[0], p.length > 1 ? Integer.parseInt(p[1]) : 12);
            }
            if (act.has("again")) Notifier.again(c, act.getString("again"));
            String done = act.optString("done", "");
            if (done.isEmpty()) c.getSystemService(NotificationManager.class).cancel(group, id);
            else Notifier.confirm(c, group, id, done);
            MainActivity.ping("events");
        } catch (Exception e) {
            Log.e("Nacre", "Action de notification invalide", e);
        }
    }
}
