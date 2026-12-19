package com.almudawwana.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import org.junit.Test;

public class OtaFilesTest {
    private static File zipOf(File dir, String[] names, String[] bodies) throws Exception {
        File z = new File(dir, "t.zip");
        try (ZipOutputStream zo = new ZipOutputStream(new FileOutputStream(z))) {
            for (int i = 0; i < names.length; i++) { zo.putNextEntry(new ZipEntry(names[i])); zo.write(bodies[i].getBytes(StandardCharsets.UTF_8)); zo.closeEntry(); }
        }
        return z;
    }

    @Test public void unzipsNormalBundle() throws Exception {
        File d = Files.createTempDirectory("ota").toFile();
        File z = zipOf(d, new String[]{"index.html", "assets/fonts/a.woff2", "vendor/p.js"}, new String[]{"<html>", "F", "J"});
        File out = new File(d, "v1");
        OtaFiles.unzip(z, out);
        assertTrue(new File(out, "index.html").isFile());
        assertEquals("F", new String(Files.readAllBytes(new File(out, "assets/fonts/a.woff2").toPath()), StandardCharsets.UTF_8));
        OtaFiles.deleteTree(d);
        assertFalse(d.exists());
    }

    @Test public void rejectsZipSlip() throws Exception {
        File d = Files.createTempDirectory("ota").toFile();
        File z = zipOf(d, new String[]{"index.html", "../evil.txt"}, new String[]{"x", "y"});
        try { OtaFiles.unzip(z, new File(d, "v1")); fail("لا بد أن يُرفض المسار الهارب"); } catch (java.io.IOException e) { assertEquals("ZIP_SLIP", e.getMessage()); }
        assertFalse(new File(d, "evil.txt").exists());
        OtaFiles.deleteTree(d);
    }

    @Test public void rejectsTooManyEntries() throws Exception {
        File d = Files.createTempDirectory("ota").toFile();
        File z = new File(d, "m.zip");
        try (ZipOutputStream zo = new ZipOutputStream(new FileOutputStream(z))) { for (int i = 0; i <= OtaFiles.MAX_ENTRIES; i++) { zo.putNextEntry(new ZipEntry("f" + i)); zo.closeEntry(); } }
        try { OtaFiles.unzip(z, new File(d, "v1")); fail(); } catch (java.io.IOException e) { assertEquals("TOO_MANY", e.getMessage()); }
        OtaFiles.deleteTree(d);
    }

    @Test public void sha256IsStable() throws Exception {
        File d = Files.createTempDirectory("ota").toFile();
        File f = new File(d, "a.txt"); Files.write(f.toPath(), "abc".getBytes(StandardCharsets.UTF_8));
        assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", OtaFiles.sha256(f));
        OtaFiles.deleteTree(d);
    }
}
