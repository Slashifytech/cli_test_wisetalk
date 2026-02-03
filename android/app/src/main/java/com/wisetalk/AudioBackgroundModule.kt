package com.wisetalk

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise

class AudioBackgroundModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    
    override fun getName(): String {
        return "AudioBackgroundModule"
    }
    
    @ReactMethod
    fun startBackgroundService(promise: Promise) {
        try {
            AudioBackgroundService.startService(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("START_SERVICE_ERROR", "Failed to start background service", e)
        }
    }
    
    @ReactMethod
    fun stopBackgroundService(promise: Promise) {
        try {
            AudioBackgroundService.stopService(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("STOP_SERVICE_ERROR", "Failed to stop background service", e)
        }
    }
    
    @ReactMethod
    fun setAudioMode(mode: String, promise: Promise) {
        try {
            val audioManager = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager

            when (mode) {
                "call" -> {
                    audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
                    audioManager.isSpeakerphoneOn = false
                    // Ensure microphone is not muted
                    audioManager.isMicrophoneMute = false
                }
                "speaker" -> {
                    audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
                    audioManager.isSpeakerphoneOn = true
                    // Ensure microphone is not muted
                    audioManager.isMicrophoneMute = false
                }
                "normal" -> {
                    audioManager.mode = AudioManager.MODE_NORMAL
                    audioManager.isSpeakerphoneOn = false
                    audioManager.isMicrophoneMute = false
                }
                "media" -> {
                    audioManager.mode = AudioManager.MODE_NORMAL
                    audioManager.isMicrophoneMute = false
                }
            }

            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("AUDIO_MODE_ERROR", "Failed to set audio mode", e)
        }
    }
    
    @ReactMethod
    fun requestAudioFocus(promise: Promise) {
        try {
            val audioManager = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager

            // First, ensure we're in the right audio mode
            audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
            audioManager.isMicrophoneMute = false
            audioManager.isSpeakerphoneOn = false

            val focusChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
                android.util.Log.d("AudioBackgroundModule", "Audio focus change: $focusChange")
                when (focusChange) {
                    AudioManager.AUDIOFOCUS_LOSS -> {
                        android.util.Log.d("AudioBackgroundModule", "Audio focus lost - attempting recovery")
                        // Try to regain focus immediately
                        audioManager.requestAudioFocus(
                            null,
                            AudioManager.STREAM_VOICE_CALL,
                            AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
                        )
                    }
                    AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
                        android.util.Log.d("AudioBackgroundModule", "Audio focus lost temporarily")
                    }
                    AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
                        android.util.Log.d("AudioBackgroundModule", "Audio focus lost but can duck")
                    }
                    AudioManager.AUDIOFOCUS_GAIN -> {
                        android.util.Log.d("AudioBackgroundModule", "Audio focus gained")
                        // Ensure microphone is not muted when we regain focus
                        audioManager.isMicrophoneMute = false
                        audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
                    }
                }
            }

            val result = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                // For Android 8.0+, use AudioFocusRequest for better microphone handling
                val audioAttributes = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()

                val focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(audioAttributes)
                    .setAcceptsDelayedFocusGain(true)
                    .setWillPauseWhenDucked(false)
                    .setOnAudioFocusChangeListener(focusChangeListener)
                    .build()

                audioManager.requestAudioFocus(focusRequest)
            } else {
                // Fallback for older Android versions
                audioManager.requestAudioFocus(
                    focusChangeListener,
                    AudioManager.STREAM_VOICE_CALL,
                    AudioManager.AUDIOFOCUS_GAIN
                )
            }

            android.util.Log.d("AudioBackgroundModule", "Audio focus requested with microphone support, result: $result")
            promise.resolve(result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED)
        } catch (e: Exception) {
            android.util.Log.e("AudioBackgroundModule", "Failed to request audio focus", e)
            promise.reject("AUDIO_FOCUS_ERROR", "Failed to request audio focus", e)
        }
    }
    
    @ReactMethod
    fun abandonAudioFocus(promise: Promise) {
        try {
            val audioManager = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            audioManager.abandonAudioFocus(null)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("AUDIO_FOCUS_ERROR", "Failed to abandon audio focus", e)
        }
    }

    @ReactMethod
    fun setVideoCallMode(promise: Promise) {
        try {
            val audioManager = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            // For video calls, use communication mode and ensure microphone is active
            audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
            audioManager.isSpeakerphoneOn = false
            // Explicitly ensure microphone is not muted
            audioManager.isMicrophoneMute = false

            // Request audio focus for video call with aggressive settings
            val focusChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
                android.util.Log.d("AudioBackgroundModule", "Video call focus change: $focusChange")
                when (focusChange) {
                    AudioManager.AUDIOFOCUS_LOSS -> {
                        // Immediately try to regain focus for video calls
                        android.util.Log.d("AudioBackgroundModule", "Video call focus lost - emergency recovery")
                        audioManager.requestAudioFocus(
                            null,
                            AudioManager.STREAM_VOICE_CALL,
                            AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE
                        )
                        audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
                        audioManager.isMicrophoneMute = false
                    }
                    AudioManager.AUDIOFOCUS_GAIN -> {
                        audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
                        audioManager.isMicrophoneMute = false
                    }
                }
            }

            val result = audioManager.requestAudioFocus(
                focusChangeListener,
                AudioManager.STREAM_VOICE_CALL,
                AudioManager.AUDIOFOCUS_GAIN
            )

            android.util.Log.d("AudioBackgroundModule", "Video call mode set, focus result: $result")
            promise.resolve(result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED)
        } catch (e: Exception) {
            android.util.Log.e("AudioBackgroundModule", "Failed to set video call mode", e)
            promise.reject("VIDEO_CALL_MODE_ERROR", "Failed to set video call mode", e)
        }
    }

    @ReactMethod
    fun maintainAudioForBackground(promise: Promise) {
        try {
            val audioManager = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager

            // Aggressive audio state maintenance for background
            audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
            audioManager.isMicrophoneMute = false
            audioManager.isSpeakerphoneOn = false

            // Force audio routing to communication
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val audioAttributes = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()

                val focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(audioAttributes)
                    .setAcceptsDelayedFocusGain(true)
                    .setWillPauseWhenDucked(false)
                    .setOnAudioFocusChangeListener { focusChange ->
                        android.util.Log.d("AudioBackgroundModule", "Background focus change: $focusChange")
                        when (focusChange) {
                            AudioManager.AUDIOFOCUS_LOSS -> {
                                // Emergency recovery for background
                                audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
                                audioManager.isMicrophoneMute = false
                            }
                        }
                    }
                    .build()

                val result = audioManager.requestAudioFocus(focusRequest)
                android.util.Log.d("AudioBackgroundModule", "Background audio focus requested: $result")
            } else {
                // Fallback for older Android versions
                val result = audioManager.requestAudioFocus(
                    null,
                    AudioManager.STREAM_VOICE_CALL,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE
                )
                android.util.Log.d("AudioBackgroundModule", "Legacy background audio focus: $result")
            }

            promise.resolve(true)
        } catch (e: Exception) {
            android.util.Log.e("AudioBackgroundModule", "Failed to maintain audio for background", e)
            promise.reject("MAINTAIN_AUDIO_ERROR", "Failed to maintain audio for background", e)
        }
    }

    @ReactMethod
    fun checkMicrophoneAccess(promise: Promise) {
        try {
            val result = mutableMapOf<String, Any>()

            // Check if microphone permission is granted
            val hasPermission = try {
                ContextCompat.checkSelfPermission(
                    reactApplicationContext,
                    android.Manifest.permission.RECORD_AUDIO
                ) == android.content.pm.PackageManager.PERMISSION_GRANTED
            } catch (e: Exception) {
                android.util.Log.w("AudioBackgroundModule", "Error checking microphone permission", e)
                false
            }
            result["hasMicrophonePermission"] = hasPermission

            // Check battery optimization status
            val isIgnoringBatteryOptimizations = try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    val powerManager = reactApplicationContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
                    powerManager?.isIgnoringBatteryOptimizations(reactApplicationContext.packageName) ?: false
                } else {
                    true // Not applicable for older versions
                }
            } catch (e: Exception) {
                android.util.Log.w("AudioBackgroundModule", "Error checking battery optimization status", e)
                false
            }
            result["isIgnoringBatteryOptimizations"] = isIgnoringBatteryOptimizations

            // Check if running in background - safely handle null currentActivity
            val isInBackground = try {
                val currentActivity = reactApplicationContext.currentActivity
                if (currentActivity != null) {
                    !currentActivity.hasWindowFocus()
                } else {
                    // If no activity, assume we're in background
                    true
                }
            } catch (e: Exception) {
                android.util.Log.w("AudioBackgroundModule", "Error checking background state", e)
                true // Default to background if we can't determine
            }
            result["isInBackground"] = isInBackground

            android.util.Log.d("AudioBackgroundModule", "Microphone access check: $result")
            
            // Convert mutableMap to WritableMap for React Native
            val writableMap = com.facebook.react.bridge.Arguments.createMap()
            writableMap.putBoolean("hasMicrophonePermission", hasPermission)
            writableMap.putBoolean("isIgnoringBatteryOptimizations", isIgnoringBatteryOptimizations)
            writableMap.putBoolean("isInBackground", isInBackground)
            
            promise.resolve(writableMap)
        } catch (e: Exception) {
            android.util.Log.e("AudioBackgroundModule", "Failed to check microphone access", e)
            promise.reject("CHECK_ACCESS_ERROR", "Failed to check microphone access: ${e.message}", e)
        }
    }

    @ReactMethod
    fun requestBatteryOptimizationExemption(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                    data = Uri.parse("package:" + reactApplicationContext.packageName)
                }
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactApplicationContext.startActivity(intent)
                promise.resolve(true)
            } else {
                promise.resolve(false) // Not needed for older versions
            }
        } catch (e: Exception) {
            android.util.Log.e("AudioBackgroundModule", "Failed to request battery optimization exemption", e)
            promise.reject("BATTERY_OPTIMIZATION_ERROR", "Failed to request battery optimization exemption", e)
        }
    }
}

