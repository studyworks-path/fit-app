package io.github.studyworkspath.responderfit;

import android.Manifest;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.fitness.FitnessLocal;
import com.google.android.gms.fitness.LocalRecordingClient;
import com.google.android.gms.fitness.data.LocalBucket;
import com.google.android.gms.fitness.data.LocalDataPoint;
import com.google.android.gms.fitness.data.LocalDataSet;
import com.google.android.gms.fitness.data.LocalDataType;
import com.google.android.gms.fitness.data.LocalField;
import com.google.android.gms.fitness.request.LocalDataReadRequest;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.TimeUnit;

/**
 * Daily step totals from the phone's own step sensor, through Google's on-device Recording API.
 * Counting carries on while the app is closed. The phone keeps the last 10 days, and nothing is uploaded.
 */
@CapacitorPlugin(name = "PhoneSteps", permissions = @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION }))
public class PhoneStepsPlugin extends Plugin {

    private LocalRecordingClient client() {
        return FitnessLocal.getLocalRecordingClient(getContext());
    }

    private boolean supported() {
        return (
            GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(getContext(), LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) ==
            ConnectionResult.SUCCESS
        );
    }

    /** Before Android 10 there was no permission to ask for. */
    private boolean allowed() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || getPermissionState("activity") == PermissionState.GRANTED;
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (!supported()) call.reject("Step counting needs an up-to-date Google Play services", "UNAVAILABLE");
        else if (allowed()) subscribe(call);
        else requestPermissionForAlias("activity", call, "permissionDone");
    }

    @PermissionCallback
    private void permissionDone(PluginCall call) {
        if (allowed()) subscribe(call);
        else call.reject("Physical activity permission was refused", "DENIED");
    }

    /** Starts from zero: any earlier subscription is dropped first, so old steps are never counted twice. */
    private void subscribe(PluginCall call) {
        client()
            .unsubscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
            .addOnCompleteListener((done) ->
                client()
                    .subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
                    .addOnSuccessListener((ok) -> call.resolve())
                    .addOnFailureListener((e) -> call.reject(e.getMessage(), "UNAVAILABLE"))
            );
    }

    @PluginMethod
    public void stop(PluginCall call) {
        client().unsubscribe(LocalDataType.TYPE_STEP_COUNT_DELTA).addOnCompleteListener((done) -> call.resolve());
    }

    /** Totals for each local calendar day. Read by the hour so days stay right when daylight saving changes. */
    @PluginMethod
    public void days(PluginCall call) {
        if (!allowed()) {
            call.reject("Physical activity permission is off", "DENIED");
            return;
        }
        ZoneId zone = ZoneId.systemDefault();
        long end = Instant.now().getEpochSecond();
        long start = Instant.now().atZone(zone).toLocalDate().minusDays(9).atStartOfDay(zone).toEpochSecond();
        LocalDataReadRequest request = new LocalDataReadRequest.Builder()
            .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
            .bucketByTime(1, TimeUnit.HOURS)
            .setTimeRange(start, end, TimeUnit.SECONDS)
            .build();
        client()
            .readData(request)
            .addOnSuccessListener((response) -> {
                Map<String, Integer> totals = new TreeMap<>();
                for (LocalBucket bucket : response.getBuckets()) {
                    String day = Instant.ofEpochSecond(bucket.getStartTime(TimeUnit.SECONDS)).atZone(zone).toLocalDate().toString();
                    for (LocalDataSet set : bucket.getDataSets()) {
                        for (LocalDataPoint point : set.getDataPoints()) {
                            totals.merge(day, point.getValue(LocalField.FIELD_STEPS).asInt(), Integer::sum);
                        }
                    }
                }
                JSObject days = new JSObject();
                for (Map.Entry<String, Integer> e : totals.entrySet()) days.put(e.getKey(), e.getValue().intValue());
                JSObject result = new JSObject();
                result.put("days", days);
                call.resolve(result);
            })
            .addOnFailureListener((e) -> call.reject(e.getMessage(), "UNAVAILABLE"));
    }
}
