package com.brivet.fieldforce;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.File;
import java.io.FileReader;
import java.io.FileWriter;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Sticky foreground service that captures GPS/network fixes natively, persists
 * them to an app-private JSONL queue, and uploads batches via HttpURLConnection
 * even when the app is minimized or the screen is locked.
 */
public class LocationTrackingService extends Service {
    public static final String ACTION_START = "com.brivet.fieldforce.action.START_GPS";
    public static final String ACTION_STOP = "com.brivet.fieldforce.action.STOP_GPS";
    public static final String ACTION_UPDATE_TOKEN = "com.brivet.fieldforce.action.UPDATE_TOKEN";
    public static final String ACTION_FLUSH = "com.brivet.fieldforce.action.FLUSH_GPS";

    public static final String EXTRA_API_BASE_URL = "apiBaseUrl";
    public static final String EXTRA_ACCESS_TOKEN = "accessToken";
    public static final String EXTRA_INTERVAL_MS = "intervalMs";
    public static final String EXTRA_NOTIFICATION_TITLE = "notificationTitle";
    public static final String EXTRA_NOTIFICATION_TEXT = "notificationText";

    private static final String PREFS_NAME = "brivet_native_gps_prefs";
    private static final String KEY_RUNNING = "running";
    private static final String KEY_API_BASE_URL = "apiBaseUrl";
    private static final String KEY_ACCESS_TOKEN = "accessToken";
    private static final String KEY_INTERVAL_MS = "intervalMs";
    private static final String KEY_NOTIF_TITLE = "notificationTitle";
    private static final String KEY_NOTIF_TEXT = "notificationText";
    private static final String KEY_LAST_CAPTURED_AT = "lastCapturedAt";
    private static final String KEY_LAST_LAT = "lastLat";
    private static final String KEY_LAST_LNG = "lastLng";
    private static final String KEY_LAST_ACCURACY = "lastAccuracy";
    private static final String KEY_LAST_UPLOADED_AT = "lastUploadedAt";
    private static final String KEY_LAST_ERROR = "lastError";

    private static final String CHANNEL_ID = "brivet_gps_tracking";
    private static final int NOTIFICATION_ID = 41021;
    private static final String QUEUE_FILE_NAME = "brivet_gps_queue.jsonl";
    private static final int MAX_QUEUE_LINES = 2000;
    private static final int MAX_BATCH_SIZE = 50;
    private static final long DEFAULT_INTERVAL_MS = 10_000L;
    private static final float MIN_DISTANCE_METERS = 5f;
    private static final long GPS_PRIORITY_WINDOW_MS = 30_000L;
    private static final float MAX_GPS_ACCURACY_METERS = 50f;
    private static final float MAX_NETWORK_ACCURACY_METERS = 120f;
    private static final double MAX_IMPLIED_SPEED_KMH = 160.0;
    private static final double MIN_SPIKE_DISTANCE_METERS = 50.0;
    private static final long MAX_FIX_AGE_MS = 20_000L;
    private static final Object QUEUE_LOCK = new Object();

    private LocationManager locationManager;
    private PowerManager.WakeLock wakeLock;
    private ScheduledExecutorService scheduler;
    private ExecutorService uploadExecutor;
    private static final AtomicBoolean UPLOAD_IN_FLIGHT = new AtomicBoolean(false);
    private Location lastAcceptedFix;
    private long lastGpsFixMs = 0L;
    private boolean listenerRegistered = false;

    private final LocationListener locationListener = new LocationListener() {
        @Override
        public void onLocationChanged(@NonNull Location location) {
            if (!shouldAcceptLocation(location)) {
                return;
            }
            enqueueLocation(location);
            triggerFlushAsync();
        }

        @Override
        public void onStatusChanged(String provider, int status, Bundle extras) {
            // Deprecated on API 29+; kept for older Android compatibility.
        }

        @Override
        public void onProviderEnabled(@NonNull String provider) {
            // No-op.
        }

        @Override
        public void onProviderDisabled(@NonNull String provider) {
            setLastError(getApplicationContext(), "Location provider disabled: " + provider);
        }
    };

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private static File queueFile(Context ctx) {
        return new File(ctx.getApplicationContext().getFilesDir(), QUEUE_FILE_NAME);
    }

    private static String toIsoUtc(long epochMs) {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
        return sdf.format(new Date(epochMs));
    }

    public static boolean hasForegroundPermission(Context ctx) {
        boolean fine = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
        return fine || coarse;
    }

    public static boolean hasBackgroundPermission(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return hasForegroundPermission(ctx);
        }
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    public static boolean isBatteryOptimizationIgnored(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return true;
        }
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
    }

    public static int getQueuedCount(Context ctx) {
        synchronized (QUEUE_LOCK) {
            File file = queueFile(ctx);
            if (!file.exists()) return 0;
            int count = 0;
            try (BufferedReader reader = new BufferedReader(new FileReader(file))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (!line.trim().isEmpty()) count++;
                }
            } catch (Exception ignored) {
                return count;
            }
            return count;
        }
    }

    public static void saveToken(Context ctx, String accessToken) {
        if (accessToken == null || accessToken.trim().isEmpty()) return;
        prefs(ctx).edit().putString(KEY_ACCESS_TOKEN, accessToken.trim()).apply();
    }

    private static void setLastError(Context ctx, @Nullable String error) {
        SharedPreferences.Editor editor = prefs(ctx).edit();
        if (error == null || error.trim().isEmpty()) {
            editor.remove(KEY_LAST_ERROR);
        } else {
            editor.putString(KEY_LAST_ERROR, error.trim());
        }
        editor.apply();
    }

    public static JSONObject buildStatusJson(Context ctx) {
        SharedPreferences p = prefs(ctx);
        JSONObject out = new JSONObject();
        try {
            out.put("running", p.getBoolean(KEY_RUNNING, false));
            out.put("hasForegroundPermission", hasForegroundPermission(ctx));
            out.put("hasBackgroundPermission", hasBackgroundPermission(ctx));
            out.put("batteryOptimizationIgnored", isBatteryOptimizationIgnored(ctx));
            out.put("queuedCount", getQueuedCount(ctx));
            out.put("lastCapturedAt", p.getString(KEY_LAST_CAPTURED_AT, null));
            if (p.contains(KEY_LAST_LAT)) {
                out.put("lastLat", Double.longBitsToDouble(p.getLong(KEY_LAST_LAT, 0L)));
            } else {
                out.put("lastLat", JSONObject.NULL);
            }
            if (p.contains(KEY_LAST_LNG)) {
                out.put("lastLng", Double.longBitsToDouble(p.getLong(KEY_LAST_LNG, 0L)));
            } else {
                out.put("lastLng", JSONObject.NULL);
            }
            if (p.contains(KEY_LAST_ACCURACY)) {
                out.put("lastAccuracy", Double.longBitsToDouble(p.getLong(KEY_LAST_ACCURACY, 0L)));
            } else {
                out.put("lastAccuracy", JSONObject.NULL);
            }
            out.put("lastUploadedAt", p.getString(KEY_LAST_UPLOADED_AT, null));
            out.put("lastError", p.getString(KEY_LAST_ERROR, null));
        } catch (Exception ignored) {
            // Return whatever fields were populated.
        }
        return out;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        uploadExecutor = Executors.newSingleThreadExecutor();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP.equals(action)) {
            stopTrackingAndSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_UPDATE_TOKEN.equals(action)) {
            String token = intent != null ? intent.getStringExtra(EXTRA_ACCESS_TOKEN) : null;
            if (token != null && !token.trim().isEmpty()) {
                saveToken(this, token);
                setLastError(this, null);
                triggerFlushAsync();
            }
            return prefs(this).getBoolean(KEY_RUNNING, false) ? START_STICKY : START_NOT_STICKY;
        }

        if (ACTION_FLUSH.equals(action)) {
            triggerFlushAsync();
            return prefs(this).getBoolean(KEY_RUNNING, false) ? START_STICKY : START_NOT_STICKY;
        }

        // Persist config if provided in ACTION_START intent (supports START_STICKY restarts with null intent).
        SharedPreferences p = prefs(this);
        if (intent != null) {
            SharedPreferences.Editor ed = p.edit();
            String apiUrl = intent.getStringExtra(EXTRA_API_BASE_URL);
            String token = intent.getStringExtra(EXTRA_ACCESS_TOKEN);
            if (apiUrl != null && !apiUrl.trim().isEmpty()) {
                ed.putString(KEY_API_BASE_URL, apiUrl.trim());
            }
            if (token != null && !token.trim().isEmpty()) {
                ed.putString(KEY_ACCESS_TOKEN, token.trim());
            }
            if (intent.hasExtra(EXTRA_INTERVAL_MS)) {
                long iv = Math.max(5_000L, intent.getLongExtra(EXTRA_INTERVAL_MS, DEFAULT_INTERVAL_MS));
                ed.putLong(KEY_INTERVAL_MS, iv);
            }
            String title = intent.getStringExtra(EXTRA_NOTIFICATION_TITLE);
            if (title != null && !title.trim().isEmpty()) {
                ed.putString(KEY_NOTIF_TITLE, title.trim());
            }
            String text = intent.getStringExtra(EXTRA_NOTIFICATION_TEXT);
            if (text != null && !text.trim().isEmpty()) {
                ed.putString(KEY_NOTIF_TEXT, text.trim());
            }
            ed.apply();
        }

        if (!hasForegroundPermission(this)) {
            setLastError(this, "Location permission is missing. Grant location access to start tracking.");
            prefs(this).edit().putBoolean(KEY_RUNNING, false).apply();
            stopSelf();
            return START_NOT_STICKY;
        }

        String title = p.getString(KEY_NOTIF_TITLE, "Brivet Duty Tracking Active");
        String text = p.getString(KEY_NOTIF_TEXT, "Recording work-hours GPS location in the background.");
        Notification notification = buildNotification(title, text);

        try {
            int fgType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
                    : 0;
            ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, fgType);
        } catch (Exception ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "Foreground service denied by Android.";
            setLastError(this, "Could not start foreground location service: " + msg);
            prefs(this).edit().putBoolean(KEY_RUNNING, false).apply();
            stopSelf();
            return START_NOT_STICKY;
        }

        prefs(this).edit().putBoolean(KEY_RUNNING, true).apply();
        setLastError(this, null);
        acquireWakeLock();
        long intervalMs = Math.max(5_000L, p.getLong(KEY_INTERVAL_MS, DEFAULT_INTERVAL_MS));
        startLocationUpdates(intervalMs);
        startScheduler(intervalMs);
        triggerFlushAsync();
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public boolean onUnbind(Intent intent) {
        // Keep tracking active even when Activity is minimized or unbound.
        return false;
    }

    @Override
    public void onDestroy() {
        stopLocationUpdates();
        stopScheduler();
        releaseWakeLock();
        if (uploadExecutor != null) {
            uploadExecutor.shutdownNow();
            uploadExecutor = null;
        }
        super.onDestroy();
    }

    private void stopTrackingAndSelf() {
        prefs(this).edit().putBoolean(KEY_RUNNING, false).apply();
        stopLocationUpdates();
        stopScheduler();
        releaseWakeLock();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Brivet GPS Tracking",
                NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("Shows while work-hours GPS tracking is active.");
        channel.setShowBadge(false);
        nm.createNotificationChannel(channel);
    }

    private Notification buildNotification(String title, String text) {
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, launchIntent, piFlags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle(title)
                .setContentText(text)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .setContentIntent(pendingIntent)
                .build();
    }

    private void acquireWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) return;
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm == null) return;
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Brivet::LocationTrackingWakeLock");
        wakeLock.setReferenceCounted(false);
        wakeLock.acquire();
    }

    private void releaseWakeLock() {
        if (wakeLock != null) {
            try {
                if (wakeLock.isHeld()) wakeLock.release();
            } catch (Exception ignored) {
                // Ignore double-release.
            }
            wakeLock = null;
        }
    }

    private void startLocationUpdates(long intervalMs) {
        if (locationManager == null || !hasForegroundPermission(this)) return;
        if (listenerRegistered) return;
        try {
            boolean requestedAny = false;
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(
                        LocationManager.GPS_PROVIDER,
                        intervalMs,
                        MIN_DISTANCE_METERS,
                        locationListener,
                        Looper.getMainLooper()
                );
                requestedAny = true;
            }
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(
                        LocationManager.NETWORK_PROVIDER,
                        intervalMs,
                        MIN_DISTANCE_METERS,
                        locationListener,
                        Looper.getMainLooper()
                );
                requestedAny = true;
            }
            listenerRegistered = requestedAny;

            // Seed with the freshest last-known fix if available and passes quality/age checks.
            Location best = null;
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                best = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            }
            if (best == null && locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                best = locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            }
            if (best != null && shouldAcceptLocation(best)) {
                enqueueLocation(best);
            }
            if (!requestedAny) {
                setLastError(this, "GPS and Network location providers are disabled on this device.");
            }
        } catch (SecurityException se) {
            setLastError(this, "Location permission denied by Android.");
        } catch (Exception ex) {
            setLastError(this, "Could not register location listener: " + ex.getMessage());
        }
    }

    private void stopLocationUpdates() {
        if (locationManager != null && listenerRegistered) {
            try {
                locationManager.removeUpdates(locationListener);
            } catch (Exception ignored) {
                // Ignore errors during teardown.
            }
            listenerRegistered = false;
        }
    }

    private boolean shouldAcceptLocation(@NonNull Location location) {
        long nowMs = System.currentTimeMillis();
        long fixTimeMs = location.getTime() > 0L ? location.getTime() : nowMs;

        // Ignore stale cached Android fixes older than 20s.
        if (nowMs - fixTimeMs > MAX_FIX_AGE_MS) {
            return false;
        }

        String provider = location.getProvider();
        boolean isGps = LocationManager.GPS_PROVIDER.equals(provider);
        boolean isNetwork = LocationManager.NETWORK_PROVIDER.equals(provider);

        // Provider priority: drop NETWORK_PROVIDER fixes while a fresh GPS fix exists (<30s).
        if (isNetwork && lastGpsFixMs > 0L && (nowMs - lastGpsFixMs) <= GPS_PRIORITY_WINDOW_MS) {
            return false;
        }

        // Accuracy filtering: strict for GPS, moderate for network fallback.
        if (location.hasAccuracy()) {
            float accuracy = location.getAccuracy();
            if (isGps && accuracy > MAX_GPS_ACCURACY_METERS) {
                return false;
            }
            if (!isGps && accuracy > MAX_NETWORK_ACCURACY_METERS) {
                return false;
            }
        }

        // Implied-speed spike guard (>160 km/h over >50m jump).
        if (lastAcceptedFix != null) {
            long prevTimeMs = lastAcceptedFix.getTime() > 0L ? lastAcceptedFix.getTime() : nowMs;
            long dtMs = fixTimeMs - prevTimeMs;
            if (dtMs > 0L) {
                double distMeters = lastAcceptedFix.distanceTo(location);
                double speedKmh = (distMeters / (dtMs / 1000.0)) * 3.6;
                if (distMeters > MIN_SPIKE_DISTANCE_METERS && speedKmh > MAX_IMPLIED_SPEED_KMH) {
                    return false;
                }
            }
        }

        if (isGps) {
            lastGpsFixMs = nowMs;
        }
        lastAcceptedFix = location;
        return true;
    }

    private void startScheduler(long intervalMs) {
        stopScheduler();
        scheduler = Executors.newSingleThreadScheduledExecutor();
        long tickMs = Math.max(10_000L, intervalMs);
        // Heartbeat only flushes queued fixes; never re-stamps stale coordinates.
        scheduler.scheduleAtFixedRate(() -> {
            try {
                flushQueueSync(this);
            } catch (Exception ignored) {
                // Keep scheduler alive.
            }
        }, tickMs, tickMs, TimeUnit.MILLISECONDS);
    }

    private void stopScheduler() {
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
    }

    private void enqueueLocation(Location location) {
        long capturedMs = location.getTime() > 0L ? location.getTime() : System.currentTimeMillis();
        String capturedAt = toIsoUtc(capturedMs);

        try {
            JSONObject point = new JSONObject();
            point.put("clientId", UUID.randomUUID().toString());
            point.put("lat", location.getLatitude());
            point.put("lng", location.getLongitude());
            if (location.hasAccuracy()) {
                double roundedAccuracy = Math.round(location.getAccuracy() * 100.0) / 100.0;
                // Backend schema expects accuracyMeters; keep accuracy for backwards compatibility.
                point.put("accuracyMeters", roundedAccuracy);
                point.put("accuracy", roundedAccuracy);
            }
            if (location.hasSpeed()) {
                point.put("speed", Math.round(location.getSpeed() * 100.0) / 100.0);
            }
            if (location.hasBearing()) {
                point.put("heading", Math.round(location.getBearing() * 100.0) / 100.0);
            }
            point.put("capturedAt", capturedAt);
            point.put("source", "capacitor-android");

            synchronized (QUEUE_LOCK) {
                File file = queueFile(this);
                List<String> lines = readLines(file);
                lines.add(point.toString());
                if (lines.size() > MAX_QUEUE_LINES) {
                    lines = new ArrayList<>(lines.subList(lines.size() - MAX_QUEUE_LINES, lines.size()));
                }
                writeLines(file, lines);
            }

            SharedPreferences.Editor ed = prefs(this).edit();
            ed.putString(KEY_LAST_CAPTURED_AT, capturedAt);
            ed.putLong(KEY_LAST_LAT, Double.doubleToRawLongBits(location.getLatitude()));
            ed.putLong(KEY_LAST_LNG, Double.doubleToRawLongBits(location.getLongitude()));
            if (location.hasAccuracy()) {
                ed.putLong(KEY_LAST_ACCURACY, Double.doubleToRawLongBits(location.getAccuracy()));
            } else {
                ed.remove(KEY_LAST_ACCURACY);
            }
            ed.apply();
        } catch (Exception ex) {
            setLastError(this, "Failed to persist GPS fix: " + ex.getMessage());
        }
    }

    private void triggerFlushAsync() {
        if (uploadExecutor == null) return;
        uploadExecutor.submit(() -> flushQueueSync(this));
    }

    public static void flushQueueSync(Context ctx) {
        if (!UPLOAD_IN_FLIGHT.compareAndSet(false, true)) {
            return;
        }
        try {
            flushQueueInternal(ctx);
        } finally {
            UPLOAD_IN_FLIGHT.set(false);
        }
    }

    private static void flushQueueInternal(Context ctx) {
        SharedPreferences p = prefs(ctx);
        String apiBaseUrl = p.getString(KEY_API_BASE_URL, "");
        String accessToken = p.getString(KEY_ACCESS_TOKEN, "");
        if (apiBaseUrl == null || apiBaseUrl.trim().isEmpty()
                || accessToken == null || accessToken.trim().isEmpty()) {
            return;
        }

        List<String> batchLines;
        synchronized (QUEUE_LOCK) {
            File file = queueFile(ctx);
            List<String> all = readLines(file);
            if (all.isEmpty()) return;
            int end = Math.min(all.size(), MAX_BATCH_SIZE);
            batchLines = new ArrayList<>(all.subList(0, end));
        }

        JSONArray points = new JSONArray();
        for (String line : batchLines) {
            try {
                points.put(new JSONObject(line));
            } catch (Exception ignored) {
                // Skip malformed line.
            }
        }
        if (points.length() == 0) {
            removeSentLines(ctx, batchLines);
            return;
        }

        String endpoint = apiBaseUrl.replaceAll("/+$", "") + "/api/v1/app/locations/batch";
        HttpURLConnection conn = null;
        try {
            JSONObject body = new JSONObject();
            body.put("points", points);
            byte[] payload = body.toString().getBytes(StandardCharsets.UTF_8);

            conn = (HttpURLConnection) new URL(endpoint).openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(10_000);
            conn.setReadTimeout(12_000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("Authorization", "Bearer " + accessToken.trim());
            conn.setFixedLengthStreamingMode(payload.length);

            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload);
                os.flush();
            }

            int statusCode = conn.getResponseCode();
            if (statusCode >= 200 && statusCode < 300) {
                removeSentLines(ctx, batchLines);
                prefs(ctx).edit().putString(KEY_LAST_UPLOADED_AT, toIsoUtc(System.currentTimeMillis())).apply();
                setLastError(ctx, null);
            } else if (statusCode == 401) {
                setLastError(ctx, "Session expired (HTTP 401). Open Brivet to refresh sign-in.");
            } else {
                setLastError(ctx, "Upload pending (HTTP " + statusCode + "). Will retry.");
            }
        } catch (Exception ex) {
            setLastError(ctx, "Offline or server unreachable. " + getQueuedCount(ctx) + " point(s) queued.");
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static void removeSentLines(Context ctx, List<String> sentLines) {
        synchronized (QUEUE_LOCK) {
            File file = queueFile(ctx);
            List<String> current = readLines(file);
            if (current.isEmpty()) return;
            int removeCount = Math.min(sentLines.size(), current.size());
            boolean prefixMatches = true;
            for (int i = 0; i < removeCount; i++) {
                if (!current.get(i).equals(sentLines.get(i))) {
                    prefixMatches = false;
                    break;
                }
            }
            List<String> remaining;
            if (prefixMatches) {
                remaining = new ArrayList<>(current.subList(removeCount, current.size()));
            } else {
                remaining = new ArrayList<>(current);
                for (String sent : sentLines) {
                    remaining.remove(sent);
                }
            }
            writeLines(file, remaining);
        }
    }

    private static List<String> readLines(File file) {
        List<String> lines = new ArrayList<>();
        if (!file.exists()) return lines;
        try (BufferedReader reader = new BufferedReader(new FileReader(file))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String trimmed = line.trim();
                if (!trimmed.isEmpty()) lines.add(trimmed);
            }
        } catch (Exception ignored) {
            // Return whatever was read.
        }
        return lines;
    }

    private static void writeLines(File file, List<String> lines) {
        try (BufferedWriter writer = new BufferedWriter(new FileWriter(file, false))) {
            for (String line : lines) {
                writer.write(line);
                writer.newLine();
            }
            writer.flush();
        } catch (Exception ignored) {
            // Ignore write errors.
        }
    }
}
