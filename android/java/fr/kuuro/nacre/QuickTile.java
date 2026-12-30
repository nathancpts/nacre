package fr.kuuro.nacre;

import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** Tuile des réglages rapides : ouvre directement la saisie du jour. */
public final class QuickTile extends TileService {
    @Override
    public void onStartListening() {
        Tile t = getQsTile();
        if (t == null) return;
        t.setState(Tile.STATE_INACTIVE);
        t.updateTile();
    }

    @Override
    public void onClick() {
        Runnable open = new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 34) {
                    PendingIntent pi = Notifier.openIntent(QuickTile.this, "log", 7001);
                    startActivityAndCollapse(pi);
                } else {
                    Intent i = new Intent(QuickTile.this, MainActivity.class)
                            .setAction("fr.kuuro.nacre.OPEN")
                            .setData(Uri.parse("nacre://open/log"))
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                    startActivityAndCollapse(i);
                }
            }
        };
        if (isLocked()) unlockAndRun(open);
        else open.run();
    }
}
