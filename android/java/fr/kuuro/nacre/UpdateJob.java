package fr.kuuro.nacre;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/** Vérifie une fois par jour si une nouvelle version est publiée, et prévient. */
public final class UpdateJob extends JobService {
    private static final int ID = 42;

    static void ensure(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js == null || js.getPendingJob(ID) != null) return;
        js.schedule(new JobInfo.Builder(ID, new ComponentName(c, UpdateJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(24 * 3600000L)
                .setPersisted(true)
                .build());
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        SharedPreferences sp = getSharedPreferences("reglages", 0);
        if (!sp.getBoolean("autoUpdate", true)) return false;
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject o = Updater.check(UpdateJob.this);
                    int code = o.getInt("versionCode");
                    if (o.getBoolean("isNew") && sp.getInt("annonce", 0) < code) {
                        sp.edit().putInt("annonce", code).apply();
                        boolean discreet = sp.getBoolean("discret", false);
                        Notifier.show(UpdateJob.this, new JSONObject()
                                .put("id", Notifier.UPDATE_ID).put("ch", "app").put("open", "update")
                                .put("title", discreet ? "Mise à jour disponible" : "Nacre " + o.optString("versionName") + " est disponible")
                                .put("body", discreet ? "Touche pour l'installer." : o.optString("title", "Touche pour voir les nouveautés et l'installer."))
                                .put("actions", new JSONArray().put(new JSONObject().put("label", "Installer").put("open", "update"))));
                    }
                } catch (Exception ignored) {
                } finally {
                    jobFinished(p, false);
                }
            }
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true;
    }
}
