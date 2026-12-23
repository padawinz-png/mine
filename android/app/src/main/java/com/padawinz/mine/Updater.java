package com.padawinz.mine;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** Finds the newest GitHub release of this game, downloads its APK, checks it and hands it to Android's installer. */
class Updater {
    private static final String LATEST = "https://api.github.com/repos/" + BuildConfig.REPO + "/releases/latest";
    private final MainActivity app;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private String url, sha; private long size; private int code;

    Updater(MainActivity a) { app = a; }

    /** Release tags look like v1.2-b7 where 7 is the Android version code. */
    static int codeOf(String tag) { int i = tag.lastIndexOf("-b"); try { return i < 0 ? 0 : Integer.parseInt(tag.substring(i + 2)); } catch (NumberFormatException e) { return 0; } }

    void check() { io.execute(() -> { try {
        HttpURLConnection c = open(LATEST); int r = c.getResponseCode();
        if (r == 404) throw new IOException("No release has been published yet.");
        if (r == 403 || r == 429) throw new IOException("GitHub is busy. Try again in a few minutes.");
        if (r != 200) throw new IOException("GitHub answered with error " + r + ".");
        ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] q = new byte[8192]; int n; try (InputStream in = c.getInputStream()) { while ((n = in.read(q)) > 0) b.write(q, 0, n); }
        JSONObject j = new JSONObject(new String(b.toByteArray(), StandardCharsets.UTF_8)); String tag = j.getString("tag_name"); JSONArray as = j.getJSONArray("assets"); url = null;
        for (int i = 0; i < as.length(); i++) { JSONObject a = as.getJSONObject(i); if (a.getString("name").endsWith(".apk")) { url = a.getString("browser_download_url"); size = a.getLong("size"); String d = a.optString("digest", ""); sha = d.startsWith("sha256:") ? d.substring(7) : null; } }
        code = codeOf(tag); boolean newer = url != null && code > BuildConfig.VERSION_CODE; int dash = tag.lastIndexOf("-b");
        app.send(new JSONObject().put("type", "check").put("newer", newer).put("name", dash > 0 ? tag.substring(tag.startsWith("v") ? 1 : 0, dash) : tag).put("size", size).put("notes", j.isNull("body") ? "" : j.optString("body", "")));
    } catch (Exception e) { error(e); } }); }

    void install() {
        if (!app.getPackageManager().canRequestPackageInstalls()) {
            app.runOnUiThread(() -> app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + app.getPackageName()))));
            try { app.send(new JSONObject().put("type", "permission")); } catch (Exception ignored) { } return;
        }
        io.execute(() -> { File f = new File(app.getCacheDir(), "update.apk"); try {
            if (url == null) throw new IOException("Check for an update first.");
            HttpURLConnection c = open(url); if (c.getResponseCode() != 200) throw new IOException("Download failed with error " + c.getResponseCode() + ".");
            MessageDigest md = MessageDigest.getInstance("SHA-256"); long got = 0; int last = -1; byte[] q = new byte[65536]; int n;
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(f)) { while ((n = in.read(q)) > 0) { out.write(q, 0, n); md.update(q, 0, n); got += n; int p = (int) (got * 100 / Math.max(1, size)); if (p != last) { last = p; app.send(new JSONObject().put("type", "progress").put("pct", Math.min(100, p))); } } }
            if (got != size) throw new IOException("The download was cut off. Try again.");
            StringBuilder h = new StringBuilder(); for (byte x : md.digest()) h.append(String.format("%02x", x)); if (sha != null && !sha.equalsIgnoreCase(h.toString())) throw new IOException("The download was damaged. Try again.");
            PackageInstaller pi = app.getPackageManager().getPackageInstaller(); PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL); sp.setAppPackageName(app.getPackageName()); sp.setSize(size);
            int id = pi.createSession(sp); try (PackageInstaller.Session s = pi.openSession(id)) {
                try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("mine.apk", 0, size)) { while ((n = in.read(q)) > 0) out.write(q, 0, n); s.fsync(out); }
                Intent i = new Intent(app, InstallReceiver.class); s.commit(PendingIntent.getBroadcast(app, id, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
            }
            app.send(new JSONObject().put("type", "installing"));
        } catch (Exception e) { error(e); } finally { f.delete(); } });
    }

    private HttpURLConnection open(String u) throws IOException { HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection(); c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setUseCaches(false); c.setRequestProperty("User-Agent", "Mine-Android"); c.setRequestProperty("Accept", u.equals(LATEST) ? "application/vnd.github+json" : "*/*"); return c; }
    private void error(Exception e) { String m = e instanceof java.net.UnknownHostException || e instanceof java.net.SocketTimeoutException || e instanceof java.net.ConnectException ? "No internet connection." : e.getMessage(); try { app.send(new JSONObject().put("type", "error").put("message", m == null ? e.toString() : m)); } catch (Exception ignored) { } }
}
