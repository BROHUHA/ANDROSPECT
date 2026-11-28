.class Landrospect/mine/king/androspect/MainService$1;
.super Ljava/lang/Object;
.source "MainService.java"

# interfaces
.implements Ljava/lang/Runnable;

# instance fields
.field final synthetic this$0:Landrospect/mine/king/androspect/MainService;

# direct methods
.method constructor <init>(Landrospect/mine/king/androspect/MainService;)V
    .locals 0
    iput-object p1, p0, Landrospect/mine/king/androspect/MainService$1;->this$0:Landrospect/mine/king/androspect/MainService;
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    return-void
.end method

# virtual methods
.method public run()V
    .locals 2

    :try_start_0
    iget-object v0, p0, Landrospect/mine/king/androspect/MainService$1;->this$0:Landrospect/mine/king/androspect/MainService;
    const-class v1, Landroid/app/NotificationManager;
    invoke-virtual {v0, v1}, Landrospect/mine/king/androspect/MainService;->getSystemService(Ljava/lang/Class;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/NotificationManager;
    if-eqz v0, :cond_done
    const/4 v1, 0x1
    invoke-virtual {v0, v1}, Landroid/app/NotificationManager;->cancel(I)V
    :try_end_0
    .catch Ljava/lang/Exception; {:try_start_0 .. :try_end_0} :catch_0

    :catch_0
    :cond_done
    return-void
.end method
