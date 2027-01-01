package com.brivet.fieldforce;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.Executors;
import org.json.JSONObject;

@CapacitorPlugin(name = "BrivetLocation")
public class BrivetLocationPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        Context ctx = getContext();
        String apiBaseUrl = call.getString("apiBaseUrl", "");
        String accessToken = call.getString("accessToken", "");
        Integer intervalMs = call.getInt("intervalMs", 10_000);
        String notificationTitle = call.getString("notificationTitle", "Brivet Duty Tracking Active");
        String notificationText = call.getString(
                "notificationText",
                "Recording work-hours GPS location in the background."
        );

        if (apiBaseUrl == null || apiBaseUrl.trim().isEmpty()) {
            call.reject("apiBaseUrl is required.");
            return;
        }
        if (accessToken == null || accessToken.trim().isEmpty()) {
            call.reject("accessToken is required.");
            return;
        }
        if (!LocationTrackingService.hasForegroundPermission(ctx)) {
            call.reject("Location permission is required. Grant location access first.");
            return;
        }

        Intent intent = new Intent(ctx, LocationTrackingService.class);
        intent.setAction(LocationTrackingService.ACTION_START);
        intent.putExtra(LocationTrackingService.EXTRA_API_BASE_URL, apiBaseUrl.trim());
        intent.putExtra(LocationTrackingService.EXTRA_ACCESS_TOKEN, accessToken.trim());
        intent.putExtra(
                LocationTrackingService.EXTRA_INTERVAL_MS,
                intervalMs != null ? Math.max(5_000L, intervalMs.longValue()) : 10_000L
        );
        intent.putExtra(LocationTrackingService.EXTRA_NOTIFICATION_TITLE, notificationTitle);
        intent.putExtra(LocationTrackingService.EXTRA_NOTIFICATION_TEXT, notificationText);

        try {
            ContextCompat.startForegroundService(ctx, intent);
            call.resolve(toJSObject(LocationTrackingService.buildStatusJson(ctx)));
        } catch (Exception ex) {
            call.reject("Failed to start background location service: " + ex.getMessage());
        }
    }

    @PluginMethod
    public void updateToken(PluginCall call) {
        Context ctx = getContext();
        String accessToken = call.getString("accessToken", "");
        if (accessToken == null || accessToken.trim().isEmpty()) {
            call.reject("accessToken is required.");
            return;
        }
        LocationTrackingService.saveToken(ctx, accessToken);
        Intent intent = new Intent(ctx, LocationTrackingService.class);
        intent.setAction(LocationTrackingService.ACTION_UPDATE_TOKEN);
        intent.putExtra(LocationTrackingService.EXTRA_ACCESS_TOKEN, accessToken.trim());
        try {
            ctx.startService(intent);
        } catch (Exception ignored) {
            // Token is already persisted in SharedPreferences for the next tick.
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Context ctx = getContext();
        Intent intent = new Intent(ctx, LocationTrackingService.class);
        intent.setAction(LocationTrackingService.ACTION_STOP);
        try {
            ctx.startService(intent);
        } catch (Exception ignored) {
            ctx.stopService(new Intent(ctx, LocationTrackingService.class));
        }
        call.resolve(toJSObject(LocationTrackingService.buildStatusJson(ctx)));
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context ctx = getContext();
        call.resolve(toJSObject(LocationTrackingService.buildStatusJson(ctx)));
    }

    @PluginMethod
    public void flushQueue(PluginCall call) {
        Context ctx = getContext();
        Executors.newSingleThreadExecutor().execute(() -> {
            LocationTrackingService.flushQueueSync(ctx);
            call.resolve(toJSObject(LocationTrackingService.buildStatusJson(ctx)));
        });
    }

    @PluginMethod
    public void requestBatteryOptimizationExemption(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                || LocationTrackingService.isBatteryOptimizationIgnored(ctx)) {
            call.resolve(toJSObject(LocationTrackingService.buildStatusJson(ctx)));
            return;
        }
        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve(toJSObject(LocationTrackingService.buildStatusJson(ctx)));
        } catch (Exception ex) {
            call.reject("Could not open battery optimization settings: " + ex.getMessage());
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Could not open app settings: " + ex.getMessage());
        }
    }

    private JSObject toJSObject(JSONObject json) {
        JSObject result = new JSObject();
        try {
            return JSObject.fromJSONObject(json);
        } catch (Exception ignored) {
            return result;
        }
    }
}
