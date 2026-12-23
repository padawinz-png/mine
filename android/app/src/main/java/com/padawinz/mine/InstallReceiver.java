package com.padawinz.mine;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import org.json.JSONObject;

/** Shows Android's own "update this app?" prompt and reports problems back to the debug menu. */
public class InstallReceiver extends BroadcastReceiver {
    @SuppressWarnings("deprecation")
    @Override public void onReceive(Context c, Intent i) {
        int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE); MainActivity a = MainActivity.current;
        if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) { Intent p = i.getParcelableExtra(Intent.EXTRA_INTENT); if (p != null) { if (a != null) a.startActivity(p); else c.startActivity(p.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } return; }
        if (s == PackageInstaller.STATUS_SUCCESS || a == null) return;
        String m = s == PackageInstaller.STATUS_FAILURE_ABORTED ? "Update cancelled." : s == PackageInstaller.STATUS_FAILURE_STORAGE ? "Not enough free storage for the update." : s == PackageInstaller.STATUS_FAILURE_CONFLICT ? "This update was signed differently. Uninstall the game and install the new APK by hand." : "Android could not install the update: " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
        try { a.send(new JSONObject().put("type", "error").put("message", m)); } catch (Exception ignored) { }
    }
}
