package com.padawinz.mine;

import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;

/**
 * Drives the real updater on a device: check, download, open Android's install prompt.
 * adb shell am instrument -w com.padawinz.mine.test/com.padawinz.mine.UpdateTest   (watch: adb logcat -s Mine)
 */
public class UpdateTest extends Instrumentation {
    @Override public void onCreate(Bundle b) { super.onCreate(b); start(); }
    @Override public void onStart() {
        MainActivity a = (MainActivity) startActivitySync(new Intent(getTargetContext(), MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        a.updater.check(); a.updater.install();          // one background thread, so these run in order
        try { Thread.sleep(180000); } catch (InterruptedException ignored) { }
        finish(0, new Bundle());
    }
}
