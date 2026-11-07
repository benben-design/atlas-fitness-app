package expo.modules.atlasapp

import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The two app-window actions the Capacitor build took from @capacitor/app (AppPlugin.java),
// with the same Android calls, so leaving and minimizing behave exactly as before.
class AtlasAppModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AtlasApp")

    // App.exitApp(): finish the activity. The next launch is a cold start.
    AsyncFunction("exitApp") {
      appContext.currentActivity?.finish()
      Unit
    }.runOnQueue(Queues.MAIN)

    // App.minimizeApp(): send the task to the background and keep its state.
    AsyncFunction("minimizeApp") {
      appContext.currentActivity?.moveTaskToBack(true)
      Unit
    }.runOnQueue(Queues.MAIN)
  }
}
