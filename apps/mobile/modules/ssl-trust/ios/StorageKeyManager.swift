import Foundation
import Security

public class StorageKeyManager {
  private static var service: String {
    Bundle.main.bundleIdentifier.map { "\($0).storageKey" } ?? "com.tnk.music.storageKey"
  }
  private static let account = "mmkvStorageKey"
  private static let keyLength = 16

  public static func getOrCreateStorageKey() -> String {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account,
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne
    ]

    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)
    if status == errSecSuccess, let data = item as? Data {
      if data.count == 32, let key = String(data: data, encoding: .utf8) {
        return key
      }
      if data.count == keyLength, let key = String(data: data, encoding: .isoLatin1) {
        return key
      }
    }

    // If item exists but could not be read (e.g. locked keychain), do NOT overwrite
    if status != errSecItemNotFound {
      NSLog("[StorageKeyManager] Keychain item exists but cannot be read (status: %d). Preserving existing key.", status)
      return ""
    }

    // First-time provisioning: generate and store in Keychain
    var bytes = [UInt8](repeating: 0, count: keyLength)
    let randomStatus = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
    guard randomStatus == errSecSuccess else {
      NSLog("[StorageKeyManager] SecRandomCopyBytes failed: %d", randomStatus)
      return ""
    }

    let hexKey = bytes.map { String(format: "%02x", $0) }.joined()
    guard let keyData = hexKey.data(using: .utf8) else {
      return ""
    }

    let addQuery: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account,
      kSecValueData as String: keyData,
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock
    ]
    let addStatus = SecItemAdd(addQuery as CFDictionary, nil)
    if addStatus != errSecSuccess {
      NSLog("[StorageKeyManager] SecItemAdd failed: %d", addStatus)
      return ""
    }

    return hexKey
  }
}
