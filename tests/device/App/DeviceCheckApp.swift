import SwiftUI
import WebKit

/// Opens the address in CHECK_URL. Its storage belongs to this app alone, and is emptied with CHECK_RESET.
@main
struct DeviceCheckApp: App {
    var body: some Scene {
        WindowGroup { Page().ignoresSafeArea(.container, edges: .bottom) }
    }
}

struct Page: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let view = WKWebView(frame: .zero)
        view.uiDelegate = context.coordinator
        view.navigationDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        let env = ProcessInfo.processInfo.environment
        guard let url = env["CHECK_URL"].flatMap(URL.init(string:)) else { return view }
        if env["CHECK_RESET"] == "1" {
            WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) {
                view.load(URLRequest(url: url))
            }
        } else {
            view.load(URLRequest(url: url))
        }
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate {
        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            completionHandler(true)
        }

        /// Shows a failed load as text, so a test can tell "no connection" from "a fault in the page".
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            webView.loadHTMLString("<h1>Could not open the address</h1><p>\(error.localizedDescription)</p>", baseURL: nil)
        }
    }
}
