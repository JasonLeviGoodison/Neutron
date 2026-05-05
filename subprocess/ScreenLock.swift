import Foundation

func stopScreenLock() -> AppResponse {
    let inputUnblocked = InputBlocker.shared.stopBlocking()
    let sleepAllowed = SleepPreventer.shared.allowSleep()
    
    if inputUnblocked && sleepAllowed {
        return AppResponse(success: true, result: "Screen lock deactivated", error: nil)
    } else {
        return AppResponse(success: false, result: nil, error: "Failed to fully deactivate screen lock")
    }
}


