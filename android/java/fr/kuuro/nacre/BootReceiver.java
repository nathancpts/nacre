package fr.kuuro.nacre;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Repose les alarmes après un redémarrage, une mise à jour de l'app ou un changement d'heure. */
public final class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        Notifier.createChannels(c);
        Notifier.rearm(c);
        UpdateJob.ensure(c);
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) Updater.cleanup(c);
    }
}
