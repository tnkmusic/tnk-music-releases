package expo.modules.ssltrust

import android.util.Log
import java.security.cert.X509Certificate
import javax.net.ssl.HostnameVerifier
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLSession
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.X509TrustManager
import okhttp3.OkHttpClient

/**
 * Builds the OkHttpClient React Native uses for its networking (fetch / axios),
 * layering the pinned SSL socket factory + custom hostname verifier on top of
 * RN's own builder so its required `ReactCookieJarContainer` is preserved.
 *
 * Reached via a dynamic Proxy from [SslTrustStore.installCustomTrustManager];
 * this module does not compile-depend on react-android (RN is provided at
 * runtime), hence the reflection on `OkHttpClientProvider.createClientBuilder`.
 */
class CustomOkHttpClientFactory(
  private val sslSocketFactory: SSLSocketFactory,
  private val trustManager: X509TrustManager,
) {
  fun createNewNetworkModuleClient(): OkHttpClient {
    // Base on RN's own builder (carries ReactCookieJarContainer — a bare
    // OkHttpClient.Builder leaves CookieJar.NO_COOKIES, which RN then casts to
    // CookieJarContainer and crashes). createClientBuilder() does NOT consult
    // the factory, so no recursion.
    val builder = try {
      val providerClass =
        Class.forName("com.facebook.react.modules.network.OkHttpClientProvider")
      val createClientBuilder = providerClass.getMethod("createClientBuilder")
      createClientBuilder.invoke(null) as OkHttpClient.Builder
    } catch (e: Exception) {
      Log.w("SslTrustStore", "createClientBuilder() reflection failed: ${e.message}")
      OkHttpClient.Builder()
    }
    return builder
      .sslSocketFactory(sslSocketFactory, trustManager)
      .hostnameVerifier(CustomHostnameVerifier())
      .build()
  }

  /**
   * Accepts trusted hosts when the certificate fingerprint explicitly matches
   * the pinned fingerprint stored for that exact hostname.
   *
   * A certificate trusted for one host is NEVER accepted for a different host.
   */
  class CustomHostnameVerifier : HostnameVerifier {
    private val default = HttpsURLConnection.getDefaultHostnameVerifier()

    override fun verify(hostname: String, session: SSLSession): Boolean {
      // 1. Check standard platform hostname verification first (SAN / CN matching)
      val def = try {
        default.verify(hostname, session)
      } catch (e: Exception) {
        false
      }
      if (def) return true

      // 2. Strict TOFU check: must match the exact host AND the pinned fingerprint
      return try {
        val cert = session.peerCertificates.firstOrNull() as? X509Certificate ?: return false
        val fingerprint = SslTrustStore.getFingerprint(cert)
        SslTrustStore.isCertificateTrustedForHost(hostname, fingerprint)
      } catch (e: Exception) {
        false
      }
    }
  }
}
