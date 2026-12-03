// Opens SureWina Agent when the terminal powers on.
//
// Adds a BOOT_COMPLETED receiver that starts the app's main screen. Android
// 10+ only lets a receiver open a screen from the background when the app
// may "display over other apps" (SYSTEM_ALERT_WINDOW), which the agent
// allows once from Account > Start on power-on. Setting the app as the
// terminal's Home app (the app already offers itself as one) also brings
// it up on every boot, with no extra permission.

const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const RECEIVER = '.BootReceiver';

function receiverSource(pkg) {
  return `package ${pkg}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

// Added by plugins/with-boot-start.js: open the app when the device boots.
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action != Intent.ACTION_BOOT_COMPLETED &&
      action != "android.intent.action.QUICKBOOT_POWERON" &&
      action != "com.htc.intent.action.QUICKBOOT_POWERON"
    ) return

    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
    try {
      context.startActivity(launch)
    } catch (e: Exception) {
      Log.w("SureWinaBoot", "Could not open the app on boot", e)
    }
  }
}
`;
}

function withBootReceiverManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    AndroidConfig.Permissions.ensurePermissions(manifest, [
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ]);
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    app.receiver = (app.receiver ?? []).filter((r) => r.$['android:name'] !== RECEIVER);
    app.receiver.push({
      $: { 'android:name': RECEIVER, 'android:enabled': 'true', 'android:exported': 'true' },
      'intent-filter': [{
        action: [
          { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
          { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } },
          { $: { 'android:name': 'com.htc.intent.action.QUICKBOOT_POWERON' } },
        ],
      }],
    });
    return cfg;
  });
}

function withBootReceiverSource(config) {
  return withDangerousMod(config, ['android', async (cfg) => {
    const pkg = cfg.android?.package;
    if (!pkg) throw new Error('with-boot-start: android.package is required');
    const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/java', ...pkg.split('.'));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'BootReceiver.kt'), receiverSource(pkg));
    return cfg;
  }]);
}

module.exports = function withBootStart(config) {
  return withBootReceiverSource(withBootReceiverManifest(config));
};
