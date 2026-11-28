.class Landrospect/mine/king/androspect/CameraManager$1;
.super Ljava/lang/Object;
.source "CameraManager.java"

# interfaces
.implements Landroid/hardware/Camera$PictureCallback;


# annotations
.annotation system Ldalvik/annotation/EnclosingMethod;
    value = Landrospect/mine/king/androspect/CameraManager;->startUp(I)V
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x0
    name = null
.end annotation


# instance fields
.field final synthetic this$0:Landrospect/mine/king/androspect/CameraManager;


# direct methods
.method constructor <init>(Landrospect/mine/king/androspect/CameraManager;)V
    .locals 0
    .param p1, "this$0"    # Landrospect/mine/king/androspect/CameraManager;

    .prologue
    .line 52
    iput-object p1, p0, Landrospect/mine/king/androspect/CameraManager$1;->this$0:Landrospect/mine/king/androspect/CameraManager;

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    return-void
.end method


# virtual methods
.method public onPictureTaken([BLandroid/hardware/Camera;)V
    .locals 1
    .param p1, "data"    # [B
    .param p2, "camera"    # Landroid/hardware/Camera;

    .prologue
    .line 55
    iget-object v0, p0, Landrospect/mine/king/androspect/CameraManager$1;->this$0:Landrospect/mine/king/androspect/CameraManager;

    # invokes: Landrospect/mine/king/androspect/CameraManager;->releaseCamera()V
    invoke-static {v0}, Landrospect/mine/king/androspect/CameraManager;->access$000(Landrospect/mine/king/androspect/CameraManager;)V

    .line 56
    iget-object v0, p0, Landrospect/mine/king/androspect/CameraManager$1;->this$0:Landrospect/mine/king/androspect/CameraManager;

    # invokes: Landrospect/mine/king/androspect/CameraManager;->sendPhoto([B)V
    invoke-static {v0, p1}, Landrospect/mine/king/androspect/CameraManager;->access$100(Landrospect/mine/king/androspect/CameraManager;[B)V

    .line 57
    return-void
.end method
