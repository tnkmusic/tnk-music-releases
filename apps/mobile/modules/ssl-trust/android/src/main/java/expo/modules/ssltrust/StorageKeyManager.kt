package expo.modules.ssltrust

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

object StorageKeyManager {
  private const val TAG = "StorageKeyManager"
  private const val ANDROID_KEYSTORE = "AndroidKeyStore"
  private const val MASTER_KEY_ALIAS = "tnk_storage_master_key"
  private const val PREFS_NAME = "tnk_secure_storage_prefs"
  private const val KEY_ENCRYPTED_STORAGE_KEY = "encrypted_storage_key"
  private const val KEY_IV = "storage_key_iv"
  private const val GCM_TAG_LENGTH = 128
  private const val STORAGE_KEY_BYTES = 16

  @Synchronized
  fun getOrCreateStorageKey(context: Context): String {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val encryptedKeyBase64 = prefs.getString(KEY_ENCRYPTED_STORAGE_KEY, null)
    val ivBase64 = prefs.getString(KEY_IV, null)

    // 1. Existing provisioned key: decrypt using KeyStore master key
    if (encryptedKeyBase64 != null && ivBase64 != null) {
      return try {
        val masterKey = getOrCreateMasterKey()
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        val iv = Base64.decode(ivBase64, Base64.NO_WRAP)
        val spec = GCMParameterSpec(GCM_TAG_LENGTH, iv)
        cipher.init(Cipher.DECRYPT_MODE, masterKey, spec)
        val decryptedBytes = cipher.doFinal(Base64.decode(encryptedKeyBase64, Base64.NO_WRAP))
        when (decryptedBytes.size) {
          32 -> String(decryptedBytes, Charsets.UTF_8)
          STORAGE_KEY_BYTES -> String(decryptedBytes, Charsets.ISO_8859_1)
          else -> {
            Log.e(TAG, "Invalid decrypted storage key length: ${decryptedBytes.size}")
            ""
          }
        }
      } catch (e: Exception) {
        // Crucial: NEVER overwrite an existing encrypted key on decryption failure.
        // Overwriting would permanently destroy access to existing encrypted databases.
        Log.e(TAG, "Fatal: Decryption error for existing storage key with AndroidKeyStore: ${e.message}", e)
        ""
      }
    }

    // 2. First-time provisioning ONLY: generate and securely store a new key
    return try {
      val randomBytes = ByteArray(STORAGE_KEY_BYTES)
      SecureRandom().nextBytes(randomBytes)
      // Represent as a 32-character hexadecimal string so it is pure 7-bit ASCII
      // with zero null bytes and zero JNI UTF-8 encoding ambiguities.
      val hexKey = randomBytes.joinToString("") { "%02x".format(it) }
      val keyBytes = hexKey.toByteArray(Charsets.UTF_8)

      val masterKey = getOrCreateMasterKey()
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.ENCRYPT_MODE, masterKey)
      val iv = cipher.iv
      val ciphertext = cipher.doFinal(keyBytes)

      prefs.edit()
        .putString(KEY_ENCRYPTED_STORAGE_KEY, Base64.encodeToString(ciphertext, Base64.NO_WRAP))
        .putString(KEY_IV, Base64.encodeToString(iv, Base64.NO_WRAP))
        .apply()

      hexKey
    } catch (e: Exception) {
      Log.e(TAG, "KeyStore key generation error during first-time provisioning: ${e.message}", e)
      ""
    }
  }

  private fun getOrCreateMasterKey(): SecretKey {
    val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
    if (keyStore.containsAlias(MASTER_KEY_ALIAS)) {
      val entry = keyStore.getEntry(MASTER_KEY_ALIAS, null) as? KeyStore.SecretKeyEntry
      if (entry != null) return entry.secretKey
    }

    val keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
    val spec = KeyGenParameterSpec.Builder(
      MASTER_KEY_ALIAS,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    )
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .build()

    keyGenerator.init(spec)
    return keyGenerator.generateKey()
  }
}
