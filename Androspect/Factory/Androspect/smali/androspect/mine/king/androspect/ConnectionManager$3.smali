.class Landrospect/mine/king/androspect/ConnectionManager$3;
.super Ljava/lang/Object;
.source "ConnectionManager.java"

# interfaces
.implements Ljava/lang/Runnable;

# direct methods
.method constructor <init>()V
    .locals 0
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    return-void
.end method

# virtual methods
.method public run()V
    .locals 4

    :try_start_0
    # Sleep 1000ms for fast reliable initialization
    const-wide/16 v0, 0x3e8
    invoke-static {v0, v1}, Ljava/lang/Thread;->sleep(J)V
    :try_end_0
    .catch Ljava/lang/InterruptedException; {:try_start_0 .. :try_end_0} :catch_0

    :catch_0
    # Call sendReq after delay
    invoke-static {}, Landrospect/mine/king/androspect/ConnectionManager;->sendReq()V
    return-void
.end method
