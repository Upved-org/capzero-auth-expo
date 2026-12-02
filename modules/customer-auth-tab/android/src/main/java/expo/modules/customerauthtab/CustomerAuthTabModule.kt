package expo.modules.customerauthtab

import android.content.Intent
import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.browser.auth.AuthTabIntent
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

// AndroidX returns the verified HTTPS redirect directly, even when logout needs no browser interaction.
class CustomerAuthTabModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CustomerAuthTab")
    AsyncFunction("open") { url: String, callback: String, promise: Promise ->
      val start = Uri.parse(url)
      val target = Uri.parse(callback)
      require(start.scheme == "https" && target.scheme == "https" && start.authority == target.authority)
      require(target.userInfo == null && target.query == null && target.fragment == null)
      val activity = appContext.currentActivity as? ComponentActivity ?: error("No foreground activity")
      activity.runOnUiThread {
        var launcher: ActivityResultLauncher<Intent>? = null
        try {
          launcher = activity.activityResultRegistry.register(
            "customer-auth-" + UUID.randomUUID(),
            AuthTabIntent.AuthenticateUserResultContract(),
          ) { result ->
            launcher?.unregister()
            if (result.resultCode == AuthTabIntent.RESULT_OK && result.resultUri != null) {
              promise.resolve(result.resultUri.toString())
            } else {
              promise.reject("ERR_AUTH_RETURN", "The browser did not verify the HTTPS return.", null)
            }
          }
          AuthTabIntent.Builder().build().launch(launcher, start, requireNotNull(target.host), requireNotNull(target.path))
        } catch (error: Exception) {
          launcher?.unregister()
          promise.reject("ERR_AUTH_TAB", "Unable to launch Android Auth Tab.", error)
        }
      }
    }
  }
}
