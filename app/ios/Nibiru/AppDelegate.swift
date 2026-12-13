import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Pozele mâncării vin din CDN. Le ținem pe disc, ca să apară imediat și pe rețeaua slabă de la festival.
    URLCache.shared = URLCache(memoryCapacity: 32 * 1024 * 1024, diskCapacity: 256 * 1024 * 1024, directory: nil)
    // Push APNs: tokenul ajunge în NSUserDefaults, de unde îl citește JS-ul (Settings.get("nibiruApnsToken"))
    // și îl trimite la server. Fără capabilitatea Push Notifications (cont Apple gratuit),
    // înregistrarea eșuează liniștit și aplicația merge cu notificări locale.
    application.registerForRemoteNotifications()
    return true
  }

  func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    let token = deviceToken.map { String(format: "%02x", $0) }.joined()
    UserDefaults.standard.set(token, forKey: "nibiruApnsToken")
    UserDefaults.standard.removeObject(forKey: "nibiruApnsError")
  }

  func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
    UserDefaults.standard.set(error.localizedDescription, forKey: "nibiruApnsError")
  }
}
