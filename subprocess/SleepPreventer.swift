import Foundation
import IOKit.pwr_mgt

class SleepPreventer {
    static let shared = SleepPreventer()
    private var displaySleepAssertionID: IOPMAssertionID = 0
    private var systemSleepAssertionID: IOPMAssertionID = 0
    private var isPreventingDisplaySleep = false
    private var isPreventingSystemSleep = false
    
    private init() {}
    
    func preventSleep() -> Bool {
        let displayResult = preventDisplaySleep()
        let systemResult = preventSystemSleep()
        return displayResult && systemResult
    }
    
    func allowSleep() -> Bool {
        let displayResult = allowDisplaySleep()
        let systemResult = allowSystemSleep()
        return displayResult && systemResult
    }
    
    private func preventDisplaySleep() -> Bool {
        guard !isPreventingDisplaySleep else { return true }
        
        let result = IOPMAssertionCreateWithName(
            kIOPMAssertPreventUserIdleDisplaySleep as CFString,
            IOPMAssertionLevel(kIOPMAssertionLevelOn),
            "AI computer use - display sleep prevention" as CFString,
            &displaySleepAssertionID
        )
        
        if result == kIOReturnSuccess {
            isPreventingDisplaySleep = true
            return true
        }
        return false
    }
    
    private func allowDisplaySleep() -> Bool {
        guard isPreventingDisplaySleep else { return true }
        
        let result = IOPMAssertionRelease(displaySleepAssertionID)
        if result == kIOReturnSuccess {
            isPreventingDisplaySleep = false
            return true
        }
        return false
    }
    
    private func preventSystemSleep() -> Bool {
        guard !isPreventingSystemSleep else { return true }
        
        let result = IOPMAssertionCreateWithName(
            kIOPMAssertPreventUserIdleSystemSleep as CFString,
            IOPMAssertionLevel(kIOPMAssertionLevelOn),
            "AI computer use - system sleep prevention" as CFString,
            &systemSleepAssertionID
        )
        
        if result == kIOReturnSuccess {
            isPreventingSystemSleep = true
            return true
        }
        return false
    }
    
    private func allowSystemSleep() -> Bool {
        guard isPreventingSystemSleep else { return true }
        
        let result = IOPMAssertionRelease(systemSleepAssertionID)
        if result == kIOReturnSuccess {
            isPreventingSystemSleep = false
            return true
        }
        return false
    }
}


