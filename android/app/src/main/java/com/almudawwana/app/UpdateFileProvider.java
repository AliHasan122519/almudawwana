package com.almudawwana.app;

import androidx.core.content.FileProvider;

/** FileProvider خاص بالتحديث (اسم فئة مميّز كي لا يتعارض مع أي provider آخر عند دمج الـ manifest). */
public class UpdateFileProvider extends FileProvider {}
