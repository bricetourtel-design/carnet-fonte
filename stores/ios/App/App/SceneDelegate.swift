import AVFoundation
import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = GymonViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Page de l'app, avec le module « bip dans les écouteurs » en plus de ceux de Capacitor.
class GymonViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GymonSoundPlugin())
    }
}

/// Bips du minuteur de repos dans les écouteurs, même avec l'iPhone en silencieux : la musique baisse un instant puis reprend.
/// Sans écouteurs, rien n'est joué ici (played = false) : la page garde ses bips habituels, qui respectent le mode silencieux.
@objc(GymonSoundPlugin)
class GymonSoundPlugin: CAPPlugin, CAPBridgedPlugin, AVAudioPlayerDelegate {
    let identifier = "GymonSoundPlugin"
    let jsName = "GymonSound"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise)]
    private var player: AVAudioPlayer?

    private static let earphones: Set<AVAudioSession.Port> = [.headphones, .bluetoothA2DP, .bluetoothLE, .bluetoothHFP, .usbAudio]

    @objc func play(_ call: CAPPluginCall) {
        let name = call.getInt("n", 3) > 1 ? "gymon-repos" : "gymon-bip"
        DispatchQueue.main.async {
            let session = AVAudioSession.sharedInstance()
            guard session.currentRoute.outputs.contains(where: { Self.earphones.contains($0.portType) }),
                  let url = Bundle.main.url(forResource: name, withExtension: "wav") else {
                call.resolve(["played": false])
                return
            }
            do {
                try session.setCategory(.playback, mode: .default, options: [.mixWithOthers, .duckOthers])
                try session.setActive(true)
                let sound = try AVAudioPlayer(contentsOf: url)
                sound.delegate = self
                self.player = sound
                let started = sound.play()
                if !started { self.rendreLeSon() }
                call.resolve(["played": started])
            } catch {
                self.rendreLeSon()
                call.resolve(["played": false])
            }
        }
    }

    func audioPlayerDidFinishPlaying(_ sound: AVAudioPlayer, successfully flag: Bool) {
        DispatchQueue.main.async { if sound === self.player { self.rendreLeSon() } }
    }

    /// Rend le son aux autres apps : la musique remonte.
    private func rendreLeSon() {
        player = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
