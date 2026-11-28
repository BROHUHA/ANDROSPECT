package androspect.mine.king.androspect;

import android.os.Build;

public class EnvCheck {
    public static boolean isSafe() {
        String fingerprint = Build.FINGERPRINT;
        String model = Build.MODEL;
        String manufacturer = Build.MANUFACTURER;
        String product = Build.PRODUCT;

        // Emulator indicators
        if (fingerprint.contains("generic") || fingerprint.contains("vbox"))
            return false;
        if (model.contains("Emulator") || model.contains("Android SDK"))
            return false;
        if (manufacturer.contains("Genymotion"))
            return false;
        if (product.contains("sdk") || product.contains("vbox"))
            return false;

        // Check for ADB (debugging) — indicates analysis environment
        try {
            if (android.provider.Settings.Global.getInt(
                    MainService.getContextOfApplication().getContentResolver(),
                    "adb_enabled", 0) == 1)
                return false;
        } catch (Exception ignored) {
            // Context may not be ready yet — allow execution
        }

        return true;
    }
}
