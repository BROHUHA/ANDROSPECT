.class public Landrospect/mine/king/androspect/RestartWorker;
.super Ljava/lang/Object;
.source "RestartWorker.java"

# Simplified restart mechanism using AlarmManager instead of WorkManager.
# This avoids requiring the entire androidx.work library to be bundled as smali.
# AlarmManager is available on all Android versions and requires no extra dependencies.

# direct methods
.method public constructor <init>()V
    .locals 0
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    return-void
.end method

.method public static scheduleRestart(Landroid/content/Context;)V
    .locals 6
    .param p0, "context"

    :try_start_0
    # Create an intent for the BroadcastReceiver (which starts MainService)
    new-instance v0, Landroid/content/Intent;
    const-class v1, Landrospect/mine/king/androspect/MyReceiver;
    invoke-direct {v0, p0, v1}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    # Create a PendingIntent
    const/4 v1, 0x0
    const/high16 v2, 0x4000000    # FLAG_IMMUTABLE (Android 12+)
    invoke-static {p0, v1, v0, v2}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v3

    # Get AlarmManager
    const-string v0, "alarm"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/AlarmManager;
    if-eqz v0, :cond_done

    # Schedule alarm 10 seconds from now
    invoke-static {}, Ljava/lang/System;->currentTimeMillis()J
    move-result-wide v4
    const-wide/16 v1, 0x2710    # 10000ms
    add-long v4, v4, v1

    # RTC_WAKEUP = 0
    const/4 v1, 0x0
    invoke-virtual {v0, v1, v4, v5, v3}, Landroid/app/AlarmManager;->set(IJLandroid/app/PendingIntent;)V

    :cond_done
    :try_end_0
    .catch Ljava/lang/Exception; {:try_start_0 .. :try_end_0} :catch_0

    :catch_0
    return-void
.end method
