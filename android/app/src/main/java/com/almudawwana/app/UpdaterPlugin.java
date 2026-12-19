package com.almudawwana.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.regex.Pattern;

/**
 * التحديث من داخل التطبيق: يقرأ version.json من إصدار apk-latest في GitHub، وينزّل الـ APK،
 * ويتحقق من البصمة (sha256) ومن أنه لنفس الحزمة وأحدث رقمًا، ثم يسلّمه لمثبّت أندرويد.
 * يرفض أندرويد التثبيت فوق التطبيق إن لم يكن موقّعًا بالمفتاح نفسه.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {
    private static final Pattern REPO = Pattern.compile("^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$");
    private static final String BASE = "https://github.com/%s/releases/download/apk-latest/";

    private volatile String state = "idle";
    private volatile long done = 0, total = 0;
    private volatile String error = "";
    private volatile boolean busy = false;

    private long localVersion() throws PackageManager.NameNotFoundException {
        Context c = getContext();
        PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
        return Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private static String validRepo(PluginCall call) {
        String repo = call.getString("repo");
        return repo != null && REPO.matcher(repo).matches() ? repo : null;
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setRequestProperty("Cache-Control", "no-cache");
        c.setInstanceFollowRedirects(true);
        return c;
    }

    @PluginMethod
    public void info(PluginCall call) {
        try {
            Context c = getContext();
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            JSObject o = new JSObject();
            o.put("versionCode", localVersion());
            o.put("versionName", pi.versionName);
            o.put("canInstall", canInstall());
            call.resolve(o);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void check(final PluginCall call) {
        final String repo = validRepo(call);
        if (repo == null) { call.reject("BAD_REPO"); return; }
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = open(String.format(BASE, repo) + "version.json");
                int code = c.getResponseCode();
                if (code != 200) { call.reject("HTTP_" + code); return; }
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                try (InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[4096]; int n;
                    while ((n = in.read(buf)) > 0) { bo.write(buf, 0, n); if (bo.size() > 65536) throw new IOException("TOO_BIG"); }
                }
                JSONObject j = new JSONObject(bo.toString("UTF-8"));
                long remote = j.getLong("versionCode");
                JSObject o = new JSObject();
                o.put("versionCode", remote);
                o.put("versionName", j.optString("versionName", ""));
                o.put("notes", j.optString("notes", ""));
                o.put("api", j.optInt("api", 1));
                o.put("sha256", j.optString("sha256", ""));
                o.put("newer", remote > localVersion());
                call.resolve(o);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }

    @PluginMethod
    public void progress(PluginCall call) {
        JSObject o = new JSObject();
        o.put("state", state);
        o.put("done", done);
        o.put("total", total);
        o.put("error", error);
        call.resolve(o);
    }

    @PluginMethod
    public void install(final PluginCall call) {
        final String repo = validRepo(call);
        if (repo == null) { call.reject("BAD_REPO"); return; }
        final String expected = call.getString("sha256", "");
        if (!canInstall()) {
            try {
                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
                s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(s);
            } catch (Exception ignored) { /* نافذة الإعدادات غير متاحة */ }
            call.reject("NEEDS_PERMISSION");
            return;
        }
        if (busy) { call.reject("BUSY"); return; }
        busy = true; state = "downloading"; done = 0; total = 0; error = "";
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                Context ctx = getContext();
                File dir = new File(ctx.getCacheDir(), "updates");
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) //noinspection ResultOfMethodCallIgnored
                    f.delete();
                File apk = new File(dir, "almudawwana.apk");

                c = open(String.format(BASE, repo) + "almudawwana.apk");
                int code = c.getResponseCode();
                if (code != 200) throw new IOException("HTTP_" + code);
                total = c.getContentLengthLong();
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[16384]; int n;
                    while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); md.update(buf, 0, n); done += n; }
                }
                if (total > 0 && done != total) throw new IOException("INCOMPLETE");
                StringBuilder hex = new StringBuilder();
                for (byte b : md.digest()) hex.append(String.format("%02x", b));
                if (expected != null && !expected.isEmpty() && !expected.equalsIgnoreCase(hex.toString())) throw new IOException("BAD_HASH");

                PackageInfo ap = ctx.getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
                if (ap == null || !ctx.getPackageName().equals(ap.packageName)) throw new IOException("BAD_APK");
                long av = Build.VERSION.SDK_INT >= 28 ? ap.getLongVersionCode() : ap.versionCode;
                if (av <= localVersion()) throw new IOException("NOT_NEWER");

                state = "installing";
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".updates", apk);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                state = "done";
                call.resolve();
            } catch (Exception e) {
                state = "error"; error = String.valueOf(e.getMessage());
                call.reject(error);
            } finally {
                busy = false;
                if (c != null) c.disconnect();
            }
        }).start();
    }
}
