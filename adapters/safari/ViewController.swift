import SafariServices
import UIKit
import WebKit

/// Shows Main.html, tells it whether the extension is on in Safari, and opens
/// Safari's settings or a link when a button there asks for it.
class ViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    @IBOutlet var webView: WKWebView!
    private let extensionID = (Bundle.main.bundleIdentifier ?? "") + ".Extension"
    private let links = [
        "privacy": "https://short-stopper.vercel.app/privacy",
        "help": "https://github.com/Sappgulf/ShortStopper/issues"
    ]

    override func viewDidLoad() {
        super.viewDidLoad()
        webView.navigationDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        // The page's own background shows past its end, instead of white.
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.114, green: 0.29, blue: 0.216, alpha: 1)
        webView.configuration.userContentController.add(self, name: "controller")
        if let page = Bundle.main.url(forResource: "Main", withExtension: "html"), let folder = Bundle.main.resourceURL {
            webView.loadFileURL(page, allowingReadAccessTo: folder)
        }
        // Someone comes back from Settings: look again.
        NotificationCenter.default.addObserver(self, selector: #selector(showState), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        showState()
    }

    @objc private func showState() {
        // Before iOS 26.2 an app can't ask, so the page shows the steps alone.
        guard #available(iOS 26.2, *) else { return }
        SFSafariExtensionManager.getStateOfExtension(withIdentifier: extensionID) { [weak self] state, _ in
            guard let state else { return }
            let isOn = state.isEnabled
            DispatchQueue.main.async {
                self?.webView.evaluateJavaScript("show(\(isOn))", completionHandler: nil)
            }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let name = message.body as? String else { return }
        if name == "settings" {
            if #available(iOS 26.2, *) {
                SFSafariSettings.openExtensionsSettings(forIdentifiers: [extensionID], completionHandler: nil)
            }
        } else if let link = links[name], let url = URL(string: link) {
            UIApplication.shared.open(url)
        }
    }

    // Only the app's own page is ever shown in here.
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        decisionHandler(navigationAction.request.url?.isFileURL == true ? .allow : .cancel)
    }
}
