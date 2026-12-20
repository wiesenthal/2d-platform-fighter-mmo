import Foundation
import FoundationModels

@Generable
struct Intention {
    @Guide(description: "Choose one next activity for this character.", .anyOf(["gather","visit","trade","guard","hunt","rest","patrol"]))
    var action: String
    @Guide(description: "A vivid reason for this choice, in the first person, under fifteen words.")
    var thought: String
}

struct Request: Decodable {
    var id: Int
    var role: String
    var prompt: String
    var words: Int
    var plan: Bool
}
struct Answer: Encodable {
    var id: Int
    var text: String
    var ok: Bool
}
func emit(_ id: Int, _ text: String, _ ok: Bool) {
    guard var data = try? JSONEncoder().encode(Answer(id: id, text: text, ok: ok)) else { return }
    data.append(10)
    FileHandle.standardOutput.write(data)
}
if SystemLanguageModel.default.isAvailable {
    emit(0,"Apple on-device model",true)
    while let line = readLine() {
        guard let request = try? JSONDecoder().decode(Request.self, from: Data(line.utf8)) else {continue}
        do {
            let session = LanguageModelSession(instructions: request.role)
            if request.plan {
                let result = try await session.respond(to: request.prompt, generating: Intention.self)
                emit(request.id, result.content.action + "|" + result.content.thought, true)
            } else {
                let result = try await session.respond(to: request.prompt, options: GenerationOptions(temperature: 0.45, maximumResponseTokens: request.words))
                emit(request.id, result.content, true)
            }
        } catch {
            emit(request.id, String(describing: error), false)
        }
    }
} else {
    emit(0,String(describing: SystemLanguageModel.default.availability),false)
}
