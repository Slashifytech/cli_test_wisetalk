package com.wisetalk

import android.app.PictureInPictureParams
import android.content.res.Configuration
import android.os.Build
import android.util.Rational
import android.util.Log
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.facebook.react.bridge.Arguments
import com.facebook.react.modules.core.DeviceEventManagerModule

class MainActivity : ReactActivity() {

  companion object {
    private var shouldEnterPipOnUserLeave: Boolean = false
    private const val TAG = "MainActivity"
    
    fun setShouldEnterPipOnUserLeave(shouldEnter: Boolean) {
      shouldEnterPipOnUserLeave = shouldEnter
      Log.d(TAG, "Set shouldEnterPipOnUserLeave: $shouldEnter")
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "WiseTalk"

  /**
   * Returns the instance of the [ReactActivityDelegate]. Here we use a util class [DefaultReactActivityDelegate]
   * which allows you to easily enable Fabric and Concurrent React (aka React 18) with two boolean flags.
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  /**
   * Called when the user is leaving the activity (e.g., pressing home button)
   * This is the perfect time to enter Picture-in-Picture mode
   */
  override fun onUserLeaveHint() {
    super.onUserLeaveHint()
    
    Log.d(TAG, "onUserLeaveHint called, shouldEnterPip: $shouldEnterPipOnUserLeave, isInPip: $isInPictureInPictureMode")
    
    // Only enter PiP if flag is set (which means call is active) and not already in PiP
    if (shouldEnterPipOnUserLeave && !isInPictureInPictureMode) {
      Log.d(TAG, "User leaving activity during active call, attempting to enter PiP mode")
      enterPictureInPictureModeIfSupported()
    } else {
      if (!shouldEnterPipOnUserLeave) {
        Log.d(TAG, "Skipping PiP entry - no active call (shouldEnterPipOnUserLeave is false)")
      } else {
        Log.d(TAG, "Skipping PiP entry - already in PiP mode")
      }
    }
  }

  /**
   * Called when activity is paused - use as fallback for PiP entry
   */
  override fun onPause() {
    super.onPause()
    
    Log.d(TAG, "onPause called, shouldEnterPip: $shouldEnterPipOnUserLeave, isInPip: $isInPictureInPictureMode")
    
    // Only try PiP if:
    // 1. Flag is set (call is active)
    // 2. Not already in PiP
    // 3. Activity is not finishing
    if (shouldEnterPipOnUserLeave && !isInPictureInPictureMode && !isFinishing) {
      Log.d(TAG, "Activity paused during active call, attempting to enter PiP mode as fallback")
      // Use a small delay to ensure onUserLeaveHint had a chance first
      window.decorView.postDelayed({
        // Double-check flag is still set (call is still active) before entering PiP
        if (!isInPictureInPictureMode && shouldEnterPipOnUserLeave && !isFinishing) {
          Log.d(TAG, "Entering PiP from onPause fallback (call is active)")
          enterPictureInPictureModeIfSupported()
        } else {
          Log.d(TAG, "Skipping PiP from onPause - call ended or already in PiP")
        }
      }, 100)
    } else {
      if (!shouldEnterPipOnUserLeave) {
        Log.d(TAG, "Skipping PiP from onPause - no active call")
      }
    }
  }

  /**
   * Enter Picture-in-Picture mode if supported
   */
  private fun enterPictureInPictureModeIfSupported() {
    try {
      // Check if already in PiP
      if (isInPictureInPictureMode) {
        Log.d(TAG, "Already in Picture-in-Picture mode, skipping")
        return
      }

      // Check if activity is finishing
      if (isFinishing) {
        Log.w(TAG, "Activity is finishing, cannot enter PiP")
        return
      }

      // Check if activity has window focus (indicates it's visible)
      val hasFocus = hasWindowFocus()
      Log.d(TAG, "Entering PiP mode, Android version: ${Build.VERSION.SDK_INT}")
      Log.d(TAG, "Activity state - isFinishing: $isFinishing, hasWindowFocus: $hasFocus")

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        // Android 8.0+ - Use PictureInPictureParams with aspect ratio
        val aspectRatio = Rational(16, 9)
        val pipParams = PictureInPictureParams.Builder()
            .setAspectRatio(aspectRatio)
            .build()
        
        val entered = enterPictureInPictureMode(pipParams)
        Log.d(TAG, "Entered PiP mode (Android 8.0+): $entered")
        if (entered == false) {
          Log.w(TAG, "enterPictureInPictureMode returned false - Possible reasons:")
          Log.w(TAG, "  1. PiP disabled in system settings")
          Log.w(TAG, "  2. Activity not in correct state")
          Log.w(TAG, "  3. Device doesn't support PiP")
          Log.w(TAG, "  4. App doesn't have PiP permission")
        }
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        // Android 7.0 - Use basic PiP (returns void, not boolean)
        try {
          enterPictureInPictureMode()
          Log.d(TAG, "Entered PiP mode (Android 7.0) - method called successfully")
        } catch (e: Exception) {
          Log.e(TAG, "Failed to enter PiP mode (Android 7.0)", e)
        }
      } else {
        Log.w(TAG, "Picture-in-Picture not supported on Android < 7.0")
      }
    } catch (e: IllegalStateException) {
      Log.e(TAG, "IllegalStateException entering PiP - activity may not be in correct state: ${e.message}", e)
      Log.e(TAG, "Activity state at error: isFinishing=$isFinishing, hasWindowFocus=${hasWindowFocus()}")
    } catch (e: Exception) {
      Log.e(TAG, "Failed to enter Picture-in-Picture mode", e)
    }
  }

  /**
   * Handle Picture-in-Picture mode changes
   */
  override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: Configuration) {
    super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
    
    Log.d(TAG, "Picture-in-Picture mode changed: $isInPictureInPictureMode")
    
    // Send event to React Native
    try {
      val reactInstanceManager = reactInstanceManager
      if (reactInstanceManager != null) {
        val reactContext = reactInstanceManager.currentReactContext
        if (reactContext != null) {
          val params = Arguments.createMap()
          params.putBoolean("isInPictureInPictureMode", isInPictureInPictureMode)
          
          reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("pictureInPictureModeChanged", params)
        }
      }
    } catch (e: Exception) {
      Log.e(TAG, "Error emitting PiP mode change event", e)
    }
  }
}
