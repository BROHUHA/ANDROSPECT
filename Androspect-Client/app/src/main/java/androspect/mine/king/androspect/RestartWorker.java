package androspect.mine.king.androspect;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.concurrent.TimeUnit;

public class RestartWorker extends Worker {

    public RestartWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        Intent intent = new Intent(context, MainService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
        return Result.success();
    }

    public static void scheduleRestart(Context context) {
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(RestartWorker.class)
            .setInitialDelay(10, TimeUnit.SECONDS)
            .build();
        try {
            WorkManager.getInstance(context).enqueue(request);
        } catch (Exception ignored) {}
    }
}
