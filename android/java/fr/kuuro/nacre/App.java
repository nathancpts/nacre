package fr.kuuro.nacre;

import android.app.Application;

public final class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Notifier.createChannels(this);
        UpdateJob.ensure(this);
    }
}
