import Foundation

func runTerminalCommand(_ command: String) -> AppResponse {
    let blockedPatterns = [
        "rm -rf", "rm -r", "rm -f",
        "rmdir",
        "shred",
        "find .* -delete",
        ">.*dev/null"
    ]
    
    for pattern in blockedPatterns {
        if pattern == ">.*dev/null" {
            if command.range(of: "^[^2]>.*dev/null", options: .regularExpression) != nil {
                return AppResponse(
                    success: false,
                    result: nil,
                    error: "Command blocked for security: Redirecting to null is not allowed"
                )
            }
        } else if command.range(of: pattern, options: .regularExpression) != nil {
            return AppResponse(
                success: false,
                result: nil,
                error: "Command blocked for security: File deletion commands are not allowed"
            )
        }
    }

    let process = Process()
    process.launchPath = "/bin/zsh"
    process.arguments = ["-l", "-c", command]
    
    let outputPipe = Pipe()
    let errorPipe = Pipe()
    process.standardOutput = outputPipe
    process.standardError = errorPipe
    
    do {
        try process.run()
        process.waitUntilExit()
        
        let outputData = outputPipe.fileHandleForReading.readDataToEndOfFile()
        let errorData = errorPipe.fileHandleForReading.readDataToEndOfFile()
        
        let output = String(data: outputData, encoding: .utf8) ?? ""
        let errorOutput = String(data: errorData, encoding: .utf8) ?? ""
        
        let exitCode = process.terminationStatus
        
        if exitCode == 0 {
            let result = output.isEmpty ? "Command executed successfully" : output.trimmingCharacters(in: .whitespacesAndNewlines)
            return AppResponse(success: true, result: result, error: nil)
        } else {
            let error = errorOutput.isEmpty ? "Command failed with exit code \(exitCode)" : errorOutput.trimmingCharacters(in: .whitespacesAndNewlines)
            return AppResponse(success: false, result: output.trimmingCharacters(in: .whitespacesAndNewlines), error: error)
        }
    } catch {
        return AppResponse(success: false, result: nil, error: "Failed to execute command: \(error.localizedDescription)")
    }
}


