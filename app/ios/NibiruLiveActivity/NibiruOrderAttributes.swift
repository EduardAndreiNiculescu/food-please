// Datele comenzii afișate pe ecranul blocat și în Dynamic Island.
// Fișierul e compilat în ambele ținte (Nibiru și NibiruLiveActivity): ActivityKit leagă activitatea
// de structura asta după nume, deci trebuie să fie aceeași în aplicație și în extensie.
import ActivityKit
import Foundation

@available(iOS 16.1, *)
struct NibiruOrderAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// "kitchen" (se pregătește), "locker" (te așteaptă), "done" (ridicată).
    var phase: String
    /// Rândul mic de sus: „Gata în”, „Te așteaptă în lockerul”, „Poftă bună!”.
    var title: String
    /// Ce scriem când a trecut ora estimată și încă nu e în locker: „Aproape gata”.
    var lateTitle: String
    /// Rândul de jos: „Se pregătește · Patty Club”, „Ridică până la 19:42”.
    var detail: String
    /// Intervalul barei și al numărătorii: de la plasare la ora estimată, sau din locker până expiră.
    var startAt: Date
    var endAt: Date
    var lockerNo: Int?
  }

  var orderId: String
  var vendorName: String
  var code: String
}
