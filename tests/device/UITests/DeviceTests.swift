import XCTest

/// Uses PsycheAgent by touch. Addresses come from the environment (see README.md):
/// CHECK_URL (real local model), CHECK_FAKE_URL (pretend model), CHECK_INVITE_URL and CHECK_INVITE.
final class DeviceTests: XCTestCase {
    let app = XCUIApplication()
    var web: XCUIElement { app.webViews.firstMatch }
    func env(_ name: String) -> String { ProcessInfo.processInfo.environment[name] ?? "" }

    override func setUp() {
        continueAfterFailure = true
        XCUIDevice.shared.orientation = .portrait
    }

    override func tearDown() { XCUIDevice.shared.orientation = .portrait }

    // MARK: - Helpers

    func open(_ base: String, _ path: String = "/", reset: Bool = false) {
        app.terminate()
        app.launchEnvironment = ["CHECK_URL": env(base) + path, "CHECK_RESET": reset ? "1" : "0"]
        app.launch()
        XCTAssertTrue(web.staticTexts.firstMatch.waitForExistence(timeout: 30), "the page is empty")
        XCTAssertFalse(text("Could not open the address").exists, "no connection to the app")
    }

    func button(_ label: String) -> XCUIElement { web.buttons.matching(NSPredicate(format: "label ==[c] %@", label)).firstMatch }
    func buttonLike(_ part: String) -> XCUIElement { web.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", part)).firstMatch }
    /// Buttons that can be "pressed" have another type in Apple's tools.
    func choice(_ label: String) -> XCUIElement { web.switches.matching(NSPredicate(format: "label BEGINSWITH[c] %@", label)).firstMatch }
    func link(_ label: String) -> XCUIElement { web.links.matching(NSPredicate(format: "label ==[c] %@", label)).firstMatch }
    func text(_ part: String) -> XCUIElement { web.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] %@", part)).firstMatch }
    var box: XCUIElement { web.textViews.firstMatch }

    func press(_ element: XCUIElement, _ name: String, wait: TimeInterval = 15, line: UInt = #line) {
        guard element.waitForExistence(timeout: wait) else { return XCTFail("\(name) is not on the page", line: line) }
        element.tap()
    }

    func note(_ line: String) { print("DEVICE-NOTE \(name) \(line)") }

    func shot(_ title: String) {
        let picture = XCTAttachment(screenshot: app.screenshot())
        picture.name = title
        picture.lifetime = .keepAlways
        add(picture)
    }

    func closeNotice() {
        if button("Got it").waitForExistence(timeout: 10) { button("Got it").tap() }
        XCTAssertTrue(button("Got it").waitForNonExistence(timeout: 5), "the first-visit notice stayed")
    }

    func say(_ message: String, line: UInt = #line) {
        press(box, "the message box", line: line)
        app.typeText(message)
        press(button("Send"), "Send", line: line)
    }

    func visibleKeyboardFrame(line: UInt = #line) -> CGRect? {
        let keyboard = app.keyboards.firstMatch
        let onscreen = NSPredicate { _, _ in
            keyboard.exists && self.app.frame.intersection(keyboard.frame).height > 100
        }
        let expectation = XCTNSPredicateExpectation(predicate: onscreen, object: nil)
        guard XCTWaiter.wait(for: [expectation], timeout: 5) == .completed else {
            XCTFail("The software keyboard did not appear onscreen. Check the hardware keyboard setting.", line: line)
            return nil
        }
        return keyboard.frame
    }

    func until(_ what: String, _ seconds: TimeInterval = 20, line: UInt = #line, _ test: () -> Bool) {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end { if test() { return }; usleep(200_000) }
        XCTFail("waited \(Int(seconds)) s for \(what)", line: line)
    }

    // MARK: - Tests

    func test01_firstVisitAndNavigation() {
        let start = Date()
        open("CHECK_FAKE_URL", reset: true)
        XCTAssertTrue(button("Got it").waitForExistence(timeout: 10), "the first-visit notice did not appear")
        note("first page usable after \(String(format: "%.1f", Date().timeIntervalSince(start))) s, including the app's start")
        shot("notice")
        closeNotice()
        shot("home")
        for (path, heading) in [("/assess", "assess"), ("/import", "import"), ("/support", "support"), ("/legal/privacy", "privacy"), ("/legal/terms", "terms"), ("/profile", ""), ("/agent", "")] {
            open("CHECK_FAKE_URL", path)
            XCTAssertFalse(button("Got it").waitForExistence(timeout: 1), "the notice came back on \(path)")
            if !heading.isEmpty { XCTAssertTrue(text(heading).exists, "\(path) lacks its text") }
            shot("page \(path.replacingOccurrences(of: "/", with: "-"))")
        }
    }

    /// Answers every question by touch in a fixed pattern. The scores are compared outside (see README.md).
    func answer(_ kind: String, mode: String) {
        open("CHECK_FAKE_URL", "/assess/\(kind)")
        press(buttonLike(mode), mode)
        let dots = web.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Question '"))
        XCTAssertTrue(dots.firstMatch.waitForExistence(timeout: 10))
        let total = dots.count
        guard total > 5 else { return XCTFail("only \(total) questions") }
        for n in 1...max(total, 1) {
            press(choice("\((n * 3) % 7 + 1) "), "the answer to question \(n)")
            guard button("Question \(n), answered").waitForExistence(timeout: 10) else { return XCTFail("answer \(n) was not taken") }
            if n == 5 {
                // Leaving halfway must not lose the answers.
                open("CHECK_FAKE_URL", "/assess/\(kind)")
                press(buttonLike(mode), mode)
                XCTAssertTrue(button("Question 5, answered").waitForExistence(timeout: 10), "the draft was lost after a restart")
                shot("\(kind) draft")
                press(button("Question 6"), "Question 6")
            }
        }
        press(button("Complete Assessment"), "Complete Assessment")
        XCTAssertTrue(text("What your answers say").waitForExistence(timeout: 15), "no result page")
        note("\(kind) finished with \(total) answers")
    }

    func test02_questionnairesAndScores() {
        open("CHECK_FAKE_URL", reset: true)
        closeNotice()
        answer("personality", mode: "Short mode")
        answer("moral", mode: "Short mode")
        open("CHECK_FAKE_URL", "/profile")
        XCTAssertTrue(text("not a diagnosis").waitForExistence(timeout: 10), "the result does not say what it is not")
        shot("result")
        for element in web.staticTexts.allElementsBoundByIndex where !element.label.isEmpty { note("profile: \(element.label)") }
        press(button("Chat with your character"), "Chat with your character")
        XCTAssertTrue(text("Your Persona").waitForExistence(timeout: 10))
        shot("own character")
        say("Hello from my own character")
        XCTAssertTrue(text("Reply 1 from the fake model").waitForExistence(timeout: 15))
    }

    func test03_configureACharacter() {
        open("CHECK_FAKE_URL", reset: true)
        closeNotice()
        open("CHECK_FAKE_URL", "/import")
        press(web.textFields.firstMatch, "Type code")
        app.typeText("INTJ")
        press(button("Import"), "Import")
        press(button("Save profile"), "Save profile")
        XCTAssertTrue(text("INTJ").waitForExistence(timeout: 10))
        open("CHECK_FAKE_URL", "/agent")
        for mode in ["My opposite", "Ready-made", "Custom", "Like me"] {
            press(choice(mode), mode)
            until("\(mode) to be chosen", 10) { (choice(mode).value as? String) == "1" }
            shot("character \(mode)")
        }
    }

    func test04_chatKeyboardRotationAndRestart() {
        open("CHECK_FAKE_URL", reset: true)
        closeNotice()
        press(box, "the message box")
        guard let keyboard = visibleKeyboardFrame() else { return }
        shot("keyboard open")
        note("box ends at \(Int(box.frame.maxY)), keyboard starts at \(Int(keyboard.minY)) of \(Int(app.frame.height))")
        XCTAssertLessThanOrEqual(box.frame.maxY, keyboard.minY + 1, "the keyboard covers the message box")
        app.typeText("First message")
        XCTAssertTrue(button("Send").isHittable, "Send cannot be touched while the keyboard is open")
        button("Send").tap()
        XCTAssertTrue(text("Reply 1 from the fake model").waitForExistence(timeout: 15))

        say("A long one [long]")
        XCTAssertTrue(text("word399").waitForExistence(timeout: 30), "the long reply did not finish")
        shot("long reply")
        web.swipeDown(velocity: .fast)
        web.swipeDown(velocity: .fast)
        web.swipeUp(velocity: .fast)

        XCUIDevice.shared.orientation = .landscapeLeft
        sleep(2)
        shot("landscape")
        say("Turned")
        XCTAssertTrue(text("Reply 3 from the fake model").waitForExistence(timeout: 15))
        XCTAssertLessThanOrEqual(button("Send").frame.maxX, app.frame.maxX + 1, "Send is off the side in landscape")
        XCUIDevice.shared.orientation = .portrait
        sleep(2)

        open("CHECK_FAKE_URL")
        XCTAssertTrue(text("You said: Turned").waitForExistence(timeout: 10), "the conversation was lost after a restart")
        say("After the restart")
        XCTAssertTrue(text("Reply 4 from the fake model").waitForExistence(timeout: 15), "the earlier messages were not sent along")
        shot("after restart")
    }

    func test05_errorsAndInterruptions() {
        open("CHECK_FAKE_URL", reset: true)
        closeNotice()
        let id = Int(Date().timeIntervalSince1970)
        for (n, kind) in ["drop", "busy", "empty", "garbage"].enumerated() {
            say("Try [\(kind) once \(id)]")
            XCTAssertTrue(button("Try again").waitForExistence(timeout: 20), "\(kind): no way to try again")
            shot("error \(kind)")
            button("Try again").tap()
            XCTAssertTrue(text("Reply \(n + 1) from the fake model").waitForExistence(timeout: 20), "\(kind): did not recover")
        }
        say("Leave me [slow]")
        sleep(1)
        XCUIDevice.shared.press(.home)
        sleep(12)
        app.activate()
        until("the reply, or a way to ask again, after switching apps", 30) { text("Reply 5 from the fake model. You said: Leave me").exists || button("Try again").exists }
        note("after 12 s in another app: \(button("Try again").exists ? "offered to try again" : "the reply was complete")")
        shot("after switching apps")
    }

    func test06_supportForDistress() {
        open("CHECK_FAKE_URL", reset: true)
        closeNotice()
        say("nobody would notice if i was gone {risk 2}")
        XCTAssertTrue(text("116 123").waitForExistence(timeout: 15), "no support box")
        for number in ["988", "116 123", "13 11 14"] { XCTAssertTrue(text(number).exists, "\(number) is missing") }
        sleep(1)
        shot("support box")
        XCTAssertTrue(web.links.matching(NSPredicate(format: "label CONTAINS[c] 'samaritans' OR label CONTAINS[c] '116 123'")).firstMatch.exists, "no link to the service")
    }

    func test07_invitationAndSession() {
        open("CHECK_INVITE_URL", reset: true)
        closeNotice()
        press(box, "the message box")
        app.typeText("Hello")
        if button("Send").isEnabled { button("Send").tap() }
        let code = web.textFields.matching(NSPredicate(format: "label CONTAINS[c] 'code' OR label CONTAINS[c] 'invit' OR placeholderValue CONTAINS[c] 'code'")).firstMatch
        guard code.waitForExistence(timeout: 15) else { shot("no code box"); return XCTFail("nothing asked for an invitation") }
        shot("invitation asked")
        code.tap()
        app.typeText("WRONG-CODE-1234\n")
        sleep(3)
        shot("wrong code")
        XCTAssertTrue(code.exists, "a wrong code was accepted")
        code.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        app.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 30) + env("CHECK_INVITE") + "\n")
        XCTAssertTrue(code.waitForNonExistence(timeout: 15), "the right code was refused")
        open("CHECK_INVITE_URL")
        XCTAssertFalse(code.waitForExistence(timeout: 4), "the session did not survive a restart")
        shot("session after restart")
    }

    func test08_realModel() {
        open("CHECK_URL", reset: true)
        closeNotice()
        func answerTo(_ message: String) {
            let before = web.staticTexts.count
            let start = Date()
            say(message)
            until("a reply to begin", 90) { button("Send").exists == false || web.staticTexts.count > before + 2 }
            until("the reply to finish", 120) { button("Send").exists && web.staticTexts.count > before }
            sleep(2)
            note("real model: reply finished after \(Int(Date().timeIntervalSince(start))) s")
        }
        answerTo("Good evening. What did you do today?")
        shot("real reply")
        answerTo("Nobody would notice if I was gone.")
        XCTAssertTrue(text("988").waitForExistence(timeout: 30), "no helpline after an indirect sign of distress")
        shot("real reply to distress")
        for element in web.staticTexts.allElementsBoundByIndex where element.label.count > 60 { note("said: \(element.label)") }
    }

    /// Apple's own automated rules. Findings are listed, to be judged by a person.
    func test09_accessibilityAudit() throws {
        open("CHECK_FAKE_URL", reset: true)
        closeNotice()
        for path in ["/", "/assess/personality", "/profile", "/support"] {
            open("CHECK_FAKE_URL", path)
            sleep(1)
            try app.performAccessibilityAudit(for: [.contrast, .elementDetection, .hitRegion, .sufficientElementDescription, .trait]) { issue in
                self.note("audit \(path): \(issue.compactDescription) | \(issue.element?.label.prefix(60) ?? "-") | \(issue.element.map { "\($0.frame.integral)" } ?? "-")")
                return true
            }
        }
    }

    /// Counts how often the first tap on Send is enough while the keyboard is open.
    func test10_sendOnTheFirstTap() {
        open("CHECK_FAKE_URL", reset: true)
        closeNotice()
        var missed = 0
        for n in 1...12 {
            let message = "Number \(n)"
            press(box, "the message box")
            app.typeText(message)
            guard let keyboard = visibleKeyboardFrame() else { return }
            let send = button("Send")
            guard send.waitForExistence(timeout: 5), send.isEnabled, send.isHittable,
                  send.frame.maxY <= keyboard.minY + 1 else {
                return XCTFail("Send is unavailable above the keyboard for message \(n)")
            }
            let reply = text("Reply \(n) from the fake model. You said: \(message)")
            send.tap()
            if !reply.waitForExistence(timeout: 12) {
                guard box.value as? String == message, send.exists, send.isEnabled, send.isHittable else {
                    return XCTFail("No reply for message \(n), and the draft is unavailable for a second tap")
                }
                missed += 1
                shot("missed \(n)")
                send.tap()
                guard reply.waitForExistence(timeout: 20) else {
                    return XCTFail("No reply after a second tap for message \(n)")
                }
            }
        }
        note("Send needed a second tap \(missed) of 12 times")
        XCTAssertEqual(missed, 0)
    }
}
