package com.almudawwana.app;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** عمليات الملفات الخاصة بتحديث الواجهة (بلا اعتماد على أندرويد كي تُختبر على JVM): البصمة، فكّ الضغط الآمن، الحذف. */
final class OtaFiles {
    static final long MAX_TOTAL = 80L * 1024 * 1024;
    static final int MAX_ENTRIES = 3000;

    private OtaFiles() {}

    static String sha256(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            StringBuilder sb = new StringBuilder();
            for (byte b : md.digest()) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }

    /** يفكّ الحزمة داخل dest فقط: يرفض المسارات الهاربة (zip-slip) وكثرة الملفات وكبر الحجم. */
    static void unzip(File zip, File dest) throws IOException {
        if (!dest.isDirectory() && !dest.mkdirs()) throw new IOException("MKDIR");
        String root = dest.getCanonicalPath() + File.separator;
        long total = 0;
        int count = 0;
        try (ZipInputStream zin = new ZipInputStream(new BufferedInputStream(new FileInputStream(zip)))) {
            ZipEntry e;
            byte[] buf = new byte[16384];
            while ((e = zin.getNextEntry()) != null) {
                if (++count > MAX_ENTRIES) throw new IOException("TOO_MANY");
                File out = new File(dest, e.getName());
                String canon = out.getCanonicalPath();
                if (!canon.startsWith(root)) throw new IOException("ZIP_SLIP");
                if (e.isDirectory()) { if (!out.isDirectory() && !out.mkdirs()) throw new IOException("MKDIR"); continue; }
                File parent = out.getParentFile();
                if (parent != null && !parent.isDirectory() && !parent.mkdirs()) throw new IOException("MKDIR");
                try (OutputStream os = new FileOutputStream(out)) {
                    int n;
                    while ((n = zin.read(buf)) > 0) {
                        total += n;
                        if (total > MAX_TOTAL) throw new IOException("TOO_BIG");
                        os.write(buf, 0, n);
                    }
                }
            }
        }
    }

    static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.isDirectory() ? f.listFiles() : null;
        if (kids != null) for (File k : kids) deleteTree(k);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }
}
