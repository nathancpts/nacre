package fr.kuuro.nacre;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.util.Log;

import org.json.JSONObject;

public final class InstallReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (ask != null) c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        if (st == PackageInstaller.STATUS_SUCCESS) return;
        String msg = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
        Log.w("Nacre", "Installation : " + st + " " + msg);
        try {
            MainActivity.emit(new JSONObject().put("t", "update").put("state", "error")
                    .put("message", st == PackageInstaller.STATUS_FAILURE_ABORTED ? "Installation annulée" : "Android a refusé la mise à jour" + (msg == null ? "" : " (" + msg + ")")));
        } catch (Exception ignored) {
        }
    }
}
