package eu.bulvhod.nativno

import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.FirebaseApp
import com.google.firebase.analytics.FirebaseAnalytics
import com.microsoft.identity.client.AcquireTokenParameters
import com.microsoft.identity.client.AuthenticationCallback
import com.microsoft.identity.client.IAuthenticationResult
import com.microsoft.identity.client.IMultipleAccountPublicClientApplication
import com.microsoft.identity.client.Prompt
import com.microsoft.identity.client.PublicClientApplication
import com.microsoft.identity.client.exception.MsalException
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.security.MessageDigest
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

private fun otkaz() = CodedException("OTKAZ", "Човекът се отказа.", null)
private fun greshka(e: Throwable) = CodedException("GRESHKA", e.message ?: e.javaClass.simpleName, e)

/** Влизане с профилите от телефона и статистика само след съгласие. Връща само подписания жетон; проверява го сървърът. */
class NativnoModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("BulVhodNativno")

    AsyncFunction("google") Coroutine { klient: String, nonce: String ->
      return@Coroutine google(appContext.throwingActivity, klient, nonce)
    }
    AsyncFunction("microsoft") Coroutine { klient: String ->
      return@Coroutine microsoft(appContext.throwingActivity, klient)
    }
    Function("imaStatistika") { FirebaseApp.getApps(context).isNotEmpty() }
    Function("statistika") { da: Boolean -> statistika(da) }
    Function("ekran") { ime: String -> ekran(ime) }
  }

  private suspend fun google(a: Activity, klient: String, nonce: String): String {
    val izbor = GetSignInWithGoogleOption.Builder(klient).setNonce(nonce).build()
    try {
      val r = CredentialManager.create(a).getCredential(a, GetCredentialRequest.Builder().addCredentialOption(izbor).build())
      return GoogleIdTokenCredential.createFrom(r.credential.data).idToken
    } catch (e: GetCredentialCancellationException) {
      // Незаписан ключ на приложението също идва като отказ, но с този текст.
      throw if (e.message?.contains("reauth", ignoreCase = true) == true) greshka(e) else otkaz()
    } catch (e: Exception) {
      throw greshka(e)
    }
  }

  private suspend fun microsoft(a: Activity, klient: String): String {
    try {
      val app = withContext(Dispatchers.IO) {
        val nastroyki = File(context.cacheDir, "msal.json")
        nastroyki.writeText(nastroykiMicrosoft(klient))
        PublicClientApplication.createMultipleAccountPublicClientApplication(context, nastroyki)
      }
      val r = vzemiZheton(app, a) ?: throw otkaz()
      val zheton = r.account.idToken
      // Телефонът не помни профила: сесията е на БулВход, а следващия път се избира наново.
      withContext(Dispatchers.IO) { runCatching { app.removeAccount(r.account) } }
      return zheton ?: throw IllegalStateException("Няма жетон.")
    } catch (e: CodedException) {
      throw e
    } catch (e: Exception) {
      throw greshka(e)
    }
  }

  private suspend fun vzemiZheton(app: IMultipleAccountPublicClientApplication, a: Activity): IAuthenticationResult? =
    suspendCancellableCoroutine { chaka ->
      app.acquireToken(
        AcquireTokenParameters.Builder()
          .startAuthorizationFromActivity(a)
          .withScopes(listOf("email"))
          .withPrompt(Prompt.SELECT_ACCOUNT)
          .withCallback(object : AuthenticationCallback {
            override fun onSuccess(r: IAuthenticationResult) { if (chaka.isActive) chaka.resume(r) }
            override fun onError(e: MsalException) { if (chaka.isActive) chaka.resumeWithException(e) }
            override fun onCancel() { if (chaka.isActive) chaka.resume(null) }
          })
          .build()
      )
    }

  /** Адресът за връщане носи отпечатъка на ключа, с който е подписано приложението: пробният и този на Google Play са различни. */
  private fun nastroykiMicrosoft(klient: String): String {
    val kade = "msauth://${context.packageName}/${Uri.encode(otpechatakNaKlyucha())}"
    val vsichki = JSONObject().put("type", "AAD").put("default", true).put("audience", JSONObject().put("type", "AzureADandPersonalMicrosoftAccount"))
    return JSONObject().put("client_id", klient).put("redirect_uri", kade).put("broker_redirect_uri_registered", true)
      .put("account_mode", "MULTIPLE").put("authorities", JSONArray().put(vsichki)).toString()
  }

  @Suppress("DEPRECATION")
  private fun otpechatakNaKlyucha(): String {
    val pm = context.packageManager
    val podpisi = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo?.apkContentsSigners
    } else {
      pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES).signatures
    }
    val p = podpisi?.firstOrNull() ?: throw IllegalStateException("Приложението не е подписано.")
    return Base64.encodeToString(MessageDigest.getInstance("SHA-1").digest(p.toByteArray()), Base64.NO_WRAP)
  }

  private fun statistika(da: Boolean) {
    if (FirebaseApp.getApps(context).isEmpty()) return
    val ne = FirebaseAnalytics.ConsentStatus.DENIED
    FirebaseAnalytics.getInstance(context).apply {
      setConsent(
        mapOf(
          FirebaseAnalytics.ConsentType.ANALYTICS_STORAGE to if (da) FirebaseAnalytics.ConsentStatus.GRANTED else ne,
          FirebaseAnalytics.ConsentType.AD_STORAGE to ne,
          FirebaseAnalytics.ConsentType.AD_USER_DATA to ne,
          FirebaseAnalytics.ConsentType.AD_PERSONALIZATION to ne
        )
      )
      setAnalyticsCollectionEnabled(da)
      if (!da) resetAnalyticsData()
    }
  }

  private fun ekran(ime: String) {
    if (FirebaseApp.getApps(context).isEmpty()) return
    FirebaseAnalytics.getInstance(context).logEvent(FirebaseAnalytics.Event.SCREEN_VIEW, Bundle().apply { putString(FirebaseAnalytics.Param.SCREEN_NAME, ime) })
  }
}
