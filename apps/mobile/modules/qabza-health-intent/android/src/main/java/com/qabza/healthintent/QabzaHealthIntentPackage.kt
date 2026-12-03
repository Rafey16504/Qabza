package com.qabza.healthintent

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/**
 * Health Connect opens the app with its "privacy policy" (permissions rationale) and "permission usage" intents,
 * which carry no URL, so the router would show the start screen. Rewrite them, in place and before JS reads the
 * intent, into a deep link to the in-app privacy page.
 */
class QabzaHealthIntentPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context?): List<ReactActivityLifecycleListener> =
    listOf(PrivacyIntentListener)
}

private object PrivacyIntentListener : ReactActivityLifecycleListener {
  private val privacyActions = setOf(
    "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE",
    "android.intent.action.VIEW_PERMISSION_USAGE",
  )
  private val privacyPage: Uri = Uri.parse("qabza://legal/privacy")

  override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
    rewrite(activity.intent)
  }

  override fun onNewIntent(intent: Intent?): Boolean {
    rewrite(intent)
    return false
  }

  private fun rewrite(intent: Intent?) {
    if (intent?.action !in privacyActions) return
    intent!!.action = Intent.ACTION_VIEW
    intent.data = privacyPage
  }
}
