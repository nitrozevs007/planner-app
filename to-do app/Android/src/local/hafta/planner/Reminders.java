package local.hafta.planner;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

public final class Reminders extends BroadcastReceiver {
    private static final String ACTION = "local.hafta.planner.REMIND";
    private static final String CHANNEL = "planner_reminders";

    static void schedule(Context context) {
        PlannerStore store = new PlannerStore(context);
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        Intent intent = new Intent(context, Reminders.class).setAction(ACTION);
        PendingIntent existing = PendingIntent.getBroadcast(context, 1, intent,
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (existing != null) alarms.cancel(existing);

        if (!permitted(context)) return;
        ZoneId zone = ZoneId.systemDefault();
        LocalDate today = LocalDate.now(zone);
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        PlannerStore.Task upcoming = null;
        List<PlannerStore.Task> candidates = store.tasks(today, today.plusYears(1).plusDays(3));
        for (PlannerStore.Rule rule : store.rules()) {
            if (rule.start.isAfter(today.plusYears(1).plusDays(2))) {
                candidates.addAll(store.tasks(rule.start, rule.start.plusDays(8)));
            }
        }
        for (PlannerStore.Task task : candidates) {
            if (task.completed != null || task.rule.clock < 0 || task.rule.reminder < 0) continue;
            long trigger = triggerAt(task, zone);
            if (trigger > now && trigger < next) {
                next = trigger;
                upcoming = task;
            }
        }
        if (upcoming == null) return;
        intent.putExtra("trigger", next);
        PendingIntent pending = PendingIntent.getBroadcast(context, 1, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pending);
    }

    static boolean permitted(Context context) {
        return (Build.VERSION.SDK_INT < 33 || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED) &&
            context.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    private static long triggerAt(PlannerStore.Task task, ZoneId zone) {
        return task.date.atStartOfDay().plusMinutes(task.rule.clock - task.rule.reminder)
            .atZone(zone).toInstant().toEpochMilli();
    }

    @Override public void onReceive(Context context, Intent intent) {
        long trigger = intent.getLongExtra("trigger", 0);
        if (ACTION.equals(intent.getAction()) && trigger > 0 && permitted(context)) {
            long now = System.currentTimeMillis();
            ZoneId zone = ZoneId.systemDefault();
            LocalDate first = Instant.ofEpochMilli(trigger).atZone(zone).toLocalDate();
            LocalDate end = Instant.ofEpochMilli(now).atZone(zone).toLocalDate().plusDays(2);
            PlannerStore store = new PlannerStore(context);
            for (PlannerStore.Task task : store.tasks(first, end)) {
                if (task.completed != null || task.rule.clock < 0 || task.rule.reminder < 0) continue;
                long at = triggerAt(task, zone);
                if (at >= trigger && at <= now) show(context, task);
            }
        }
        schedule(context);
    }

    private static void show(Context context, PlannerStore.Task task) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Planner reminders",
            NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open == null) open = new Intent(context, PlannerActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        open.putExtra("date", task.date.toString());
        PendingIntent link = PendingIntent.getActivity(context, task.key().hashCode(), open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notice = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_today)
            .setContentTitle(task.rule.title)
            .setContentText("My Planner · " + PlannerActivity.clock(task.rule.clock))
            .setContentIntent(link).setAutoCancel(true).build();
        manager.notify(task.key(), 1, notice);
    }
}
