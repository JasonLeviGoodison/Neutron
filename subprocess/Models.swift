import Foundation

struct AppResponse: Codable {
    let success: Bool
    let result: String?
    let error: String?
}

struct ClickEvent: Codable {
    let x: Double
    let y: Double
    let timestamp: Double
    let button: String
    let type: String
}


