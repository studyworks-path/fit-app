package io.github.studyworkspath.responderfit;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Asks other apps to turn their music down (or pause it) for a moment, then gives the sound back so it carries on. */
@CapacitorPlugin(name = "SoundFocus")
public class SoundFocusPlugin extends Plugin {

    private AudioFocusRequest held;

    private AudioManager audio() {
        return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    private synchronized void drop() {
        if (held != null) audio().abandonAudioFocusRequest(held);
        held = null;
    }

    @PluginMethod
    public synchronized void hold(PluginCall call) {
        drop();
        boolean pause = Boolean.TRUE.equals(call.getBoolean("pause", false));
        held = new AudioFocusRequest.Builder(pause ? AudioManager.AUDIOFOCUS_GAIN_TRANSIENT : AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
            )
            .setOnAudioFocusChangeListener((change) -> {})
            .build();
        audio().requestAudioFocus(held);
        call.resolve();
    }

    @PluginMethod
    public void release(PluginCall call) {
        drop();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        drop();
    }
}
