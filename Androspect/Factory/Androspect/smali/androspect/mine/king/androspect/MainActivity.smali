.class public Landrospect/mine/king/androspect/MainActivity;
.super Landroid/app/Activity;
.source "MainActivity.java"

# static fields
.field private static final PERM_REQ:I = 0x1

# direct methods
.method public constructor <init>()V
    .locals 0
    invoke-direct {p0}, Landroid/app/Activity;-><init>()V
    return-void
.end method

.method private startMainService()V
    .locals 3

    # --- Battery optimization whitelist ---
    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v1, 0x17
    if-lt v0, v1, :cond_start

    :try_start_battery
    const-string v0, "power"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/os/PowerManager;
    if-eqz v0, :cond_start

    invoke-virtual {p0}, Landrospect/mine/king/androspect/MainActivity;->getPackageName()Ljava/lang/String;
    move-result-object v1
    invoke-virtual {v0, v1}, Landroid/os/PowerManager;->isIgnoringBatteryOptimizations(Ljava/lang/String;)Z
    move-result v0
    if-nez v0, :cond_start

    new-instance v0, Landroid/content/Intent;
    const-string v1, "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS"
    invoke-direct {v0, v1}, Landroid/content/Intent;-><init>(Ljava/lang/String;)V

    new-instance v1, Ljava/lang/StringBuilder;
    invoke-direct {v1}, Ljava/lang/StringBuilder;-><init>()V
    const-string v2, "package:"
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {p0}, Landrospect/mine/king/androspect/MainActivity;->getPackageName()Ljava/lang/String;
    move-result-object v2
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v1
    invoke-static {v1}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;
    move-result-object v1
    invoke-virtual {v0, v1}, Landroid/content/Intent;->setData(Landroid/net/Uri;)Landroid/content/Intent;
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->startActivity(Landroid/content/Intent;)V
    :try_end_battery
    .catch Ljava/lang/Exception; {:try_start_battery .. :try_end_battery} :catch_battery

    :catch_battery

    :cond_start
    # --- Start MainService ---
    new-instance v0, Landroid/content/Intent;
    const-class v1, Landrospect/mine/king/androspect/MainService;
    invoke-direct {v0, p0, v1}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    # Use startForegroundService on Android O+
    sget v1, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v2, 0x1a
    if-lt v1, v2, :cond_legacy_start

    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->startForegroundService(Landroid/content/Intent;)Landroid/content/ComponentName;
    goto :cond_finish

    :cond_legacy_start
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->startService(Landroid/content/Intent;)Landroid/content/ComponentName;

    :cond_finish
    # Remove from recents
    invoke-virtual {p0}, Landrospect/mine/king/androspect/MainActivity;->finishAndRemoveTask()V
    return-void
.end method


# virtual methods
.method protected onCreate(Landroid/os/Bundle;)V
    .locals 3
    .param p1, "savedInstanceState"

    invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V

    # Check SDK >= 23 for runtime permissions
    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v1, 0x17
    if-lt v0, v1, :cond_start_service

    # Check if SDK >= 33 for Android 13+ permissions
    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v1, 0x21
    if-lt v0, v1, :cond_legacy_perms

    # --- Android 13+ permissions (12 total) ---
    const/16 v0, 0xc
    new-array v0, v0, [Ljava/lang/String;

    const/4 v1, 0x0
    const-string v2, "android.permission.CAMERA"
    aput-object v2, v0, v1

    const/4 v1, 0x1
    const-string v2, "android.permission.READ_SMS"
    aput-object v2, v0, v1

    const/4 v1, 0x2
    const-string v2, "android.permission.SEND_SMS"
    aput-object v2, v0, v1

    const/4 v1, 0x3
    const-string v2, "android.permission.ACCESS_FINE_LOCATION"
    aput-object v2, v0, v1

    const/4 v1, 0x4
    const-string v2, "android.permission.READ_CONTACTS"
    aput-object v2, v0, v1

    const/4 v1, 0x5
    const-string v2, "android.permission.READ_PHONE_STATE"
    aput-object v2, v0, v1

    const/4 v1, 0x6
    const-string v2, "android.permission.RECORD_AUDIO"
    aput-object v2, v0, v1

    const/4 v1, 0x7
    const-string v2, "android.permission.READ_CALL_LOG"
    aput-object v2, v0, v1

    # Android 13+ specific
    const/16 v1, 0x8
    const-string v2, "android.permission.POST_NOTIFICATIONS"
    aput-object v2, v0, v1

    const/16 v1, 0x9
    const-string v2, "android.permission.READ_MEDIA_IMAGES"
    aput-object v2, v0, v1

    const/16 v1, 0xa
    const-string v2, "android.permission.READ_MEDIA_VIDEO"
    aput-object v2, v0, v1

    const/16 v1, 0xb
    const-string v2, "android.permission.READ_MEDIA_AUDIO"
    aput-object v2, v0, v1

    goto :cond_request

    :cond_legacy_perms
    # --- Pre-Android 13 permissions (10 total) ---
    const/16 v0, 0xa
    new-array v0, v0, [Ljava/lang/String;

    const/4 v1, 0x0
    const-string v2, "android.permission.CAMERA"
    aput-object v2, v0, v1

    const/4 v1, 0x1
    const-string v2, "android.permission.READ_SMS"
    aput-object v2, v0, v1

    const/4 v1, 0x2
    const-string v2, "android.permission.SEND_SMS"
    aput-object v2, v0, v1

    const/4 v1, 0x3
    const-string v2, "android.permission.ACCESS_FINE_LOCATION"
    aput-object v2, v0, v1

    const/4 v1, 0x4
    const-string v2, "android.permission.READ_CONTACTS"
    aput-object v2, v0, v1

    const/4 v1, 0x5
    const-string v2, "android.permission.READ_PHONE_STATE"
    aput-object v2, v0, v1

    const/4 v1, 0x6
    const-string v2, "android.permission.RECORD_AUDIO"
    aput-object v2, v0, v1

    const/4 v1, 0x7
    const-string v2, "android.permission.READ_CALL_LOG"
    aput-object v2, v0, v1

    const/16 v1, 0x8
    const-string v2, "android.permission.READ_EXTERNAL_STORAGE"
    aput-object v2, v0, v1

    const/16 v1, 0x9
    const-string v2, "android.permission.WRITE_EXTERNAL_STORAGE"
    aput-object v2, v0, v1

    :cond_request
    const/4 v1, 0x1
    invoke-virtual {p0, v0, v1}, Landrospect/mine/king/androspect/MainActivity;->requestPermissions([Ljava/lang/String;I)V
    return-void

    :cond_start_service
    invoke-direct {p0}, Landrospect/mine/king/androspect/MainActivity;->startMainService()V
    return-void
.end method

.method public onRequestPermissionsResult(I[Ljava/lang/String;[I)V
    .locals 0
    .param p1, "requestCode"
    .param p2, "permissions"
    .param p3, "grantResults"

    # Start service regardless — individual managers handle missing permissions
    invoke-direct {p0}, Landrospect/mine/king/androspect/MainActivity;->startMainService()V
    return-void
.end method
