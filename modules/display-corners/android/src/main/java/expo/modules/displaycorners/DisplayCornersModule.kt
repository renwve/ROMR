package expo.modules.displaycorners

import android.os.Build
import android.view.RoundedCorner
import io.github.expo.modules.v2.ExpoModule
import io.github.expo.modules.v2.JS
import io.github.expo.modules.v2.Module
import io.github.expo.modules.v2.react.currentActivity

// The radius of the screen's own rounded corners, which Android reports to
// apps (Android 12+) but React Native doesn't pass on. Account's and Explore's
// full-screen edges use it to follow the phone's corners.
@ExpoModule("DisplayCorners")
class DisplayCornersModule : Module() {
  // The bottom-left corner's radius in points (dp), or 0 if the phone doesn't
  // say (older Android, or square corners).
  @JS
  fun getBottomCornerRadius(): Double {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return 0.0
    val activity = currentActivity ?: return 0.0
    val insets = activity.window?.decorView?.rootWindowInsets ?: return 0.0
    val corner = insets.getRoundedCorner(RoundedCorner.POSITION_BOTTOM_LEFT) ?: return 0.0
    return corner.radius / activity.resources.displayMetrics.density.toDouble()
  }
}
