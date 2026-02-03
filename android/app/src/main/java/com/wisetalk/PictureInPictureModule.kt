package com.wisetalk

import android.app.Activity
import android.app.PictureInPictureParams
import android.content.pm.PackageManager
import android.os.Build
import android.util.Rational
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

class PictureInPictureModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "PictureInPictureModule"
    }

    /**
     * Emit event to React Native
     */
    private fun emitEvent(eventName: String, params: com.facebook.react.bridge.WritableMap) {
        try {
            reactApplicationContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(eventName, params)
        } catch (e: Exception) {
            android.util.Log.e("PictureInPictureModule", "Error emitting event: $eventName", e)
        }
    }

    /**
     * Check if Picture-in-Picture is supported on this device
     */
    @ReactMethod
    fun isSupported(promise: Promise) {
        try {
            val activity = currentActivity
            if (activity == null) {
                android.util.Log.w("PictureInPictureModule", "Activity is null when checking PiP support")
                // Don't reject, just return false - activity might be available later
                promise.resolve(false)
                return
            }

            val sdkVersion = Build.VERSION.SDK_INT
            android.util.Log.d("PictureInPictureModule", "Checking PiP support - SDK: $sdkVersion")

            val isSupported = if (sdkVersion >= Build.VERSION_CODES.N) {
                val hasFeature = activity.packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)
                android.util.Log.d("PictureInPictureModule", "PiP system feature check: $hasFeature")
                hasFeature
            } else {
                android.util.Log.w("PictureInPictureModule", "PiP not supported on Android < 7.0 (SDK: $sdkVersion)")
                false
            }

            android.util.Log.d("PictureInPictureModule", "PiP support result: $isSupported")
            promise.resolve(isSupported)
        } catch (e: Exception) {
            android.util.Log.e("PictureInPictureModule", "Error checking PiP support", e)
            promise.reject("PIP_ERROR", "Failed to check PiP support: ${e.message}", e)
        }
    }

    /**
     * Enter Picture-in-Picture mode
     */
    @ReactMethod
    fun enterPictureInPictureMode(params: ReadableMap?, promise: Promise) {
        try {
            val activity = currentActivity as? Activity
            if (activity == null) {
                android.util.Log.e("PictureInPictureModule", "Activity is null, cannot enter PiP")
                promise.reject("PIP_ERROR", "Activity is null")
                return
            }

            android.util.Log.d("PictureInPictureModule", "Attempting to enter PiP mode")
            android.util.Log.d("PictureInPictureModule", "SDK version: ${Build.VERSION.SDK_INT}")
            android.util.Log.d("PictureInPictureModule", "Activity state - isFinishing: ${activity.isFinishing}, hasWindowFocus: ${activity.hasWindowFocus()}")

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                // Android 8.0+ - Use PictureInPictureParams
                val width = params?.getInt("width") ?: 16
                val height = params?.getInt("height") ?: 9
                val aspectRatio = Rational(width, height)

                android.util.Log.d("PictureInPictureModule", "Creating PiP params with aspect ratio: $width:$height")

                val pipParams = PictureInPictureParams.Builder()
                    .setAspectRatio(aspectRatio)
                    .build()

                val result = activity.enterPictureInPictureMode(pipParams)
                android.util.Log.d("PictureInPictureModule", "Entered PiP mode (Android 8.0+): $result")
                promise.resolve(result)
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                // Android 7.0 - Use basic PiP
                android.util.Log.d("PictureInPictureModule", "Using basic PiP for Android 7.0")
                val result = activity.enterPictureInPictureMode()
                android.util.Log.d("PictureInPictureModule", "Entered PiP mode (Android 7.0): $result")
                promise.resolve(result)
            } else {
                android.util.Log.w("PictureInPictureModule", "PiP not supported on Android < 7.0")
                promise.reject("PIP_ERROR", "Picture-in-Picture not supported on Android < 7.0")
            }
        } catch (e: IllegalStateException) {
            android.util.Log.e("PictureInPictureModule", "IllegalStateException entering PiP: ${e.message}", e)
            promise.reject("PIP_ERROR", "IllegalStateException: ${e.message}. Activity may not be in correct state.", e)
        } catch (e: Exception) {
            android.util.Log.e("PictureInPictureModule", "Failed to enter PiP mode", e)
            promise.reject("PIP_ERROR", "Failed to enter PiP mode: ${e.message}", e)
        }
    }

    /**
     * Check if currently in Picture-in-Picture mode
     */
    @ReactMethod
    fun isInPictureInPictureMode(promise: Promise) {
        try {
            val activity = currentActivity as? Activity
            if (activity == null) {
                promise.resolve(false)
                return
            }

            val isInPip = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                activity.isInPictureInPictureMode
            } else {
                false
            }

            promise.resolve(isInPip)
        } catch (e: Exception) {
            promise.reject("PIP_ERROR", "Failed to check PiP mode: ${e.message}", e)
        }
    }

    /**
     * Enable or disable automatic Picture-in-Picture when user leaves the activity
     */
    @ReactMethod
    fun setAutoEnterPictureInPicture(enabled: Boolean, promise: Promise) {
        try {
            val activity = currentActivity as? com.wisetalk.MainActivity
            if (activity == null) {
                promise.reject("PIP_ERROR", "Activity is null")
                return
            }

            com.wisetalk.MainActivity.setShouldEnterPipOnUserLeave(enabled)
            android.util.Log.d("PictureInPictureModule", "Auto-enter PiP set to: $enabled")
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("PIP_ERROR", "Failed to set auto-enter PiP: ${e.message}", e)
        }
    }
}
