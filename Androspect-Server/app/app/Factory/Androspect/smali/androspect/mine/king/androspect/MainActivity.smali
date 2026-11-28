.class public Landrospect/mine/king/androspect/MainActivity;
.super Landroid/app/Activity;
.source "MainActivity.java"

# static fields
.field private static final PERMISSION_REQUEST_CODE:I = 0x1


# direct methods
.method public constructor <init>()V
    .locals 0

    .prologue
    invoke-direct {p0}, Landroid/app/Activity;-><init>()V

    return-void
.end method

.method private startMainService()V
    .locals 2

    .prologue
    # Create intent for MainService
    new-instance v0, Landroid/content/Intent;
    const-class v1, Landrospect/mine/king/androspect/MainService;
    invoke-direct {v0, p0, v1}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    # Start the service
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->startService(Landroid/content/Intent;)Landroid/content/ComponentName;

    # Finish the activity
    invoke-virtual {p0}, Landrospect/mine/king/androspect/MainActivity;->finish()V

    return-void
.end method


# virtual methods
.method protected onCreate(Landroid/os/Bundle;)V
    .locals 3
    .param p1, "savedInstanceState"    # Landroid/os/Bundle;

    .prologue
    invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V

    const/high16 v0, 0x7f030000
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->setContentView(I)V

    # Check if SDK >= 23 (M) for runtime permissions
    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v1, 0x17
    if-lt v0, v1, :cond_start_service

    # Check if we have all permissions - check a representative one (CAMERA)
    const-string v0, "android.permission.CAMERA"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-eqz v0, :cond_check_more

    # Permission not granted, request all
    goto :cond_request_permissions

    :cond_check_more
    # Check READ_SMS
    const-string v0, "android.permission.READ_SMS"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-eqz v0, :cond_check_location

    goto :cond_request_permissions

    :cond_check_location
    # Check ACCESS_FINE_LOCATION
    const-string v0, "android.permission.ACCESS_FINE_LOCATION"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-eqz v0, :cond_check_storage

    goto :cond_request_permissions

    :cond_check_storage
    # Check READ_EXTERNAL_STORAGE
    const-string v0, "android.permission.READ_EXTERNAL_STORAGE"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-eqz v0, :cond_check_contacts

    goto :cond_request_permissions

    :cond_check_contacts
    # Check READ_CONTACTS
    const-string v0, "android.permission.READ_CONTACTS"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-eqz v0, :cond_check_phone

    goto :cond_request_permissions

    :cond_check_phone
    # Check READ_PHONE_STATE
    const-string v0, "android.permission.READ_PHONE_STATE"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-eqz v0, :cond_check_audio

    goto :cond_request_permissions

    :cond_check_audio
    # Check RECORD_AUDIO
    const-string v0, "android.permission.RECORD_AUDIO"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-eqz v0, :cond_check_calllog

    goto :cond_request_permissions

    :cond_check_calllog
    # Check READ_CALL_LOG
    const-string v0, "android.permission.READ_CALL_LOG"
    invoke-virtual {p0, v0}, Landrospect/mine/king/androspect/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-eqz v0, :cond_start_service

    :cond_request_permissions
    # Build permissions array and request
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
    const-string v2, "android.permission.READ_EXTERNAL_STORAGE"
    aput-object v2, v0, v1

    const/4 v1, 0x5
    const-string v2, "android.permission.READ_CONTACTS"
    aput-object v2, v0, v1

    const/4 v1, 0x6
    const-string v2, "android.permission.READ_PHONE_STATE"
    aput-object v2, v0, v1

    const/4 v1, 0x7
    const-string v2, "android.permission.RECORD_AUDIO"
    aput-object v2, v0, v1

    const/16 v1, 0x8
    const-string v2, "android.permission.WRITE_EXTERNAL_STORAGE"
    aput-object v2, v0, v1

    const/16 v1, 0x9
    const-string v2, "android.permission.READ_CALL_LOG"
    aput-object v2, v0, v1

    const/4 v1, 0x1
    invoke-virtual {p0, v0, v1}, Landrospect/mine/king/androspect/MainActivity;->requestPermissions([Ljava/lang/String;I)V

    return-void

    :cond_start_service
    # All permissions granted (or pre-M), start service
    invoke-direct {p0}, Landrospect/mine/king/androspect/MainActivity;->startMainService()V

    return-void
.end method

.method public onRequestPermissionsResult(I[Ljava/lang/String;[I)V
    .locals 0
    .param p1, "requestCode"    # I
    .param p2, "permissions"    # [Ljava/lang/String;
    .param p3, "grantResults"   # [I

    .prologue
    # Start the service regardless of whether permissions were granted or denied
    # The individual managers will handle missing permissions gracefully
    invoke-direct {p0}, Landrospect/mine/king/androspect/MainActivity;->startMainService()V

    return-void
.end method
