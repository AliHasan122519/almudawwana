package com.almudawwana.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpdaterPlugin.class);
        registerPlugin(PrinterPlugin.class);
        registerPlugin(OtaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
