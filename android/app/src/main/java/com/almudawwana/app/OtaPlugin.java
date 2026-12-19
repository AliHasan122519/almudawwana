package com.almudawwana.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;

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
import java.util.regex.Pattern;

/**
 * تحديث الواجهة مباشرةً دون تثبيت APK: تنزيل حزمة www من إصدار ota-latest في GitHub، والتحقق من بصمتها، وفكّها في ملفات التطبيق،
 * ثم تقديمها للمتصفح المضمَّن بدل النسخة المضمَّنة في الـ APK. لا يتصل بأي جهة غير مستودع المستخدم نفسه، ولا يرسل أي بيانات.
 *
 * الأمان: بصمة sha256 + منع المسارات الهاربة + حدود للحجم + شرط أن يكون رقم الحزمة أحدث من الـ APK نفسه.
 * التراجع التلقائي: الحزمة الجديدة «معلَّقة» حتى تستدعي الواجهة ready()؛ فإن لم تُستدعَ في أول تشغيل لها أُلغيت وعاد التطبيق للنسخة المضمَّنة.
 */
@CapacitorPlugin(name = "Ota")
public class OtaPlugin extends Plugin {
    /** مستوى واجهات الأندرويد التي تحتاجها الحزمة (يرفعه مطوّر الـ APK عند إضافة دوال أصلية جديدة؛ ويقابله ملف ota-api.txt في المستودع). */
    static final int API = 1;
    private static final Pattern REPO = Pattern.compile("^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$");
    private static final String BASE = "https://github.com/%s/releases/download/ota-latest/";
    private SharedPreferences prefs;
    private volatile boolean busy = false;

    private long apkVersion() {
        try {
            Context c = getContext();
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
        } catch (Exception e) { return 0; }
    }

    private File root() { return new File(getContext().getFilesDir(), "ota"); }

    /** عند بدء التطبيق: تفعيل الحزمة المنزَّلة، أو التراجع إن فشلت سابقتها، ثم تقديم الحزمة النشطة. */
    @Override
    public void load() {
        prefs = getContext().getSharedPreferences("mdw_ota", Context.MODE_PRIVATE);
        try {
            long apk = apkVersion();
            String staged = prefs.getString("staged", null);
            if (staged != null) promote();
            String active = prefs.getString("active", null);
            if (active == null) return;
            long ver = prefs.getLong("activeVer", 0);
            File dir = new File(root(), active);
            boolean ok = dir.isDirectory() && new File(dir, "index.html").isFile() && ver > apk && prefs.getInt("activeApi", 1) <= API;
            if (ok && prefs.getBoolean("pending", false)) {
                if (prefs.getInt("tries", 0) >= 1) ok = false;      // التشغيل السابق لم يؤكّد نجاح الحزمة
                else prefs.edit().putInt("tries", 1).apply();
            }
            if (ok) getBridge().setServerBasePath(dir.getAbsolutePath()); else revert();
        } catch (Exception e) { revert(); }
    }

    private void promote() {
        String staged = prefs.getString("staged", null), old = prefs.getString("active", null);
        if (staged == null) return;
        prefs.edit().putString("active", staged).putLong("activeVer", prefs.getLong("stagedVer", 0)).putInt("activeApi", prefs.getInt("stagedApi", 1))
                .putBoolean("pending", true).putInt("tries", 0).remove("staged").remove("stagedVer").remove("stagedApi").apply();
        if (old != null && !old.equals(staged)) OtaFiles.deleteTree(new File(root(), old));
    }

    private void revert() {
        prefs.edit().remove("active").remove("activeVer").remove("activeApi").remove("pending").remove("tries").apply();
        File[] kids = root().listFiles();
        String staged = prefs.getString("staged", null);
        if (kids != null) for (File k : kids) if (staged == null || !k.getName().equals(staged)) OtaFiles.deleteTree(k);
    }

    private static String repoOf(PluginCall call) {
        String r = call.getString("repo");
        return r != null && REPO.matcher(r).matches() ? r : null;
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setUseCaches(false);
        c.setRequestProperty("Cache-Control", "no-cache"); c.setInstanceFollowRedirects(true);
        return c;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject o = new JSObject();
        o.put("api", API);
        o.put("apkVersion", apkVersion());
        o.put("activeVersion", prefs.getString("active", null) == null ? 0 : prefs.getLong("activeVer", 0));
        o.put("stagedVersion", prefs.getString("staged", null) == null ? 0 : prefs.getLong("stagedVer", 0));
        call.resolve(o);
    }

    /** الواجهة تؤكّد أنها اشتغلت: تُثبَّت الحزمة الجديدة ويُلغى التراجع. */
    @PluginMethod
    public void ready(PluginCall call) {
        prefs.edit().putBoolean("pending", false).putInt("tries", 0).apply();
        call.resolve();
    }

    @PluginMethod
    public void check(final PluginCall call) {
        final String repo = repoOf(call);
        if (repo == null) { call.reject("BAD_REPO"); return; }
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = open(String.format(BASE, repo) + "ota.json");
                int code = c.getResponseCode();
                if (code != 200) { call.reject("HTTP_" + code); return; }
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                try (InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[4096]; int n;
                    while ((n = in.read(buf)) > 0) { bo.write(buf, 0, n); if (bo.size() > 65536) throw new IOException("TOO_BIG"); }
                }
                JSONObject j = new JSONObject(bo.toString("UTF-8"));
                long ver = j.getLong("version"); int needs = j.optInt("needsApi", 1);
                long have = Math.max(apkVersion(), prefs.getString("active", null) == null ? 0 : prefs.getLong("activeVer", 0));
                if (prefs.getString("staged", null) != null) have = Math.max(have, prefs.getLong("stagedVer", 0));
                JSObject o = new JSObject();
                o.put("version", ver); o.put("needsApi", needs); o.put("sha256", j.optString("sha256", "")); o.put("notes", j.optString("notes", ""));
                o.put("newer", ver > have); o.put("compatible", needs <= API);
                call.resolve(o);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            } finally { if (c != null) c.disconnect(); }
        }).start();
    }

    /** ينزّل الحزمة ويتحقق ويفكّها ويجهّزها للتفعيل عند التشغيل القادم (أو فورًا بـ apply). */
    @PluginMethod
    public void download(final PluginCall call) {
        final String repo = repoOf(call);
        if (repo == null) { call.reject("BAD_REPO"); return; }
        final long version = call.getData().optLong("version", 0);
        final int needs = call.getInt("needsApi", 1);
        final String sha = call.getString("sha256", "");
        if (version <= 0 || sha == null || sha.length() != 64) { call.reject("BAD_ARGS"); return; }
        if (needs > API) { call.reject("NEEDS_NEWER_APK"); return; }
        if (version <= apkVersion()) { call.reject("NOT_NEWER"); return; }
        if (busy) { call.reject("BUSY"); return; }
        busy = true;
        new Thread(() -> {
            HttpURLConnection c = null;
            File zip = null, dir = null;
            try {
                File r = root();
                //noinspection ResultOfMethodCallIgnored
                r.mkdirs();
                zip = new File(getContext().getCacheDir(), "ota-bundle.zip");
                c = open(String.format(BASE, repo) + "bundle.zip");
                if (c.getResponseCode() != 200) throw new IOException("HTTP_" + c.getResponseCode());
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(zip)) {
                    byte[] buf = new byte[16384]; int n; long total = 0;
                    while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); total += n; if (total > OtaFiles.MAX_TOTAL) throw new IOException("TOO_BIG"); }
                }
                if (!OtaFiles.sha256(zip).equalsIgnoreCase(sha)) throw new IOException("BAD_HASH");
                String name = "v" + version;
                dir = new File(r, name);
                OtaFiles.deleteTree(dir);
                OtaFiles.unzip(zip, dir);
                if (!new File(dir, "index.html").isFile()) throw new IOException("NO_INDEX");
                String old = prefs.getString("staged", null);
                prefs.edit().putString("staged", name).putLong("stagedVer", version).putInt("stagedApi", needs).apply();
                if (old != null && !old.equals(name)) OtaFiles.deleteTree(new File(r, old));
                JSObject o = new JSObject(); o.put("staged", version);
                call.resolve(o);
            } catch (Exception e) {
                if (dir != null) OtaFiles.deleteTree(dir);
                call.reject(String.valueOf(e.getMessage()));
            } finally {
                busy = false;
                if (zip != null) //noinspection ResultOfMethodCallIgnored
                    zip.delete();
                if (c != null) c.disconnect();
            }
        }).start();
    }

    /** تفعيل الحزمة المنزَّلة الآن (تعيد الواجهة التحميل من الحزمة الجديدة). */
    @PluginMethod
    public void apply(final PluginCall call) {
        try {
            if (prefs.getString("staged", null) == null) { call.reject("NOTHING_STAGED"); return; }
            promote();
            String active = prefs.getString("active", null);
            prefs.edit().putInt("tries", 1).apply();
            call.resolve();
            getBridge().setServerBasePath(new File(root(), active).getAbsolutePath());
        } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
    }

    /** العودة إلى النسخة المضمَّنة في الـ APK. */
    @PluginMethod
    public void reset(PluginCall call) {
        revert();
        prefs.edit().remove("staged").remove("stagedVer").remove("stagedApi").apply();
        OtaFiles.deleteTree(root());
        call.resolve();
    }
}
