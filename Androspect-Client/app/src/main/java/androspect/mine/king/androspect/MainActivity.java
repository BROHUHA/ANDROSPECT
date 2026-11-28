package androspect.mine.king.androspect;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import androspect.mine.king.androspect.R;

public class MainActivity extends Activity {
    private static final int PERM_REQ = 1;

    private static final String[] PERMISSIONS_BASE = {
        "android.permission.CAMERA",
        "android.permission.READ_SMS",
        "android.permission.SEND_SMS",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.READ_CONTACTS",
        "android.permission.READ_PHONE_STATE",
        "android.permission.RECORD_AUDIO",
        "android.permission.READ_CALL_LOG",
    };

    // Android 13+ (API 33) additional permissions
    private static final String[] PERMISSIONS_33 = {
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
        "android.permission.READ_MEDIA_AUDIO",
    };

    // Android < 13 storage permissions
    private static final String[] PERMISSIONS_LEGACY_STORAGE = {
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            String[] perms;
            if (Build.VERSION.SDK_INT >= 33) {
                perms = mergeArrays(PERMISSIONS_BASE, PERMISSIONS_33);
            } else {
                perms = mergeArrays(PERMISSIONS_BASE, PERMISSIONS_LEGACY_STORAGE);
            }

            boolean needRequest = false;
            for (String p : perms) {
                if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) {
                    needRequest = true;
                    break;
                }
            }
            if (needRequest) {
                requestPermissions(perms, PERM_REQ);
                return;
            }
        }
        startMainService();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        startMainService();
    }

    private void startMainService() {
        // OEM BATTERY KILL PROTECTION:
        // Samsung (OneUI), Xiaomi (MIUI), Huawei (EMUI), OnePlus (OxygenOS)
        // have aggressive battery optimization that kills foreground services
        // even with START_STICKY. Prompt user to whitelist this app.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            android.os.PowerManager pm = (android.os.PowerManager)
                getSystemService(Context.POWER_SERVICE);
            if (pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName())) {
                try {
                    Intent batteryIntent = new Intent(
                        android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    batteryIntent.setData(android.net.Uri.parse(
                        "package:" + getPackageName()));
                    startActivity(batteryIntent);
                } catch (Exception ignored) {
                    // Some ROMs block this intent — fail silently
                }
            }
        }

        // Start the main service
        Intent intent = new Intent(this, MainService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent);
        } else {
            startService(intent);
        }
        // Hide the activity from recents
        finishAndRemoveTask();
    }

    private static String[] mergeArrays(String[] a, String[] b) {
        String[] result = new String[a.length + b.length];
        System.arraycopy(a, 0, result, 0, a.length);
        System.arraycopy(b, 0, result, a.length, b.length);
        return result;
    }
}
