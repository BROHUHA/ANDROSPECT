# Add project specific ProGuard rules here.

# Keep socket.io and network libraries
-keep class io.socket.** { *; }
-keep class okhttp3.** { *; }
-keep class okio.** { *; }

# Keep service/receiver (Android needs to find them by name)
-keep class **.MainService { *; }
-keep class **.MyReceiver { *; }
-keep class **.MainActivity { *; }
-keep class **.IOSocket { *; }
-keep class **.IOSocket$* { *; }

# Keep RestartWorker (WorkManager needs it)
-keep class **.RestartWorker { *; }

# Obfuscate everything else with innocuous names
-obfuscationdictionary dict.txt
-classobfuscationdictionary dict.txt
-packageobfuscationdictionary dict.txt

# Remove log calls in release builds
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
    public static int e(...);
}
