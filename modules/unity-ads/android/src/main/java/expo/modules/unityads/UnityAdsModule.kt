package expo.modules.unityads

import com.unity3d.ads.IUnityAdsInitializationListener
import com.unity3d.ads.IUnityAdsLoadListener
import com.unity3d.ads.IUnityAdsShowListener
import com.unity3d.ads.UnityAds
import com.unity3d.ads.UnityAdsShowOptions
import com.unity3d.ads.metadata.MetaData
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class UnityAdsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("UnityAds")

    AsyncFunction("initialize") { gameId: String, testMode: Boolean, consent: Boolean, promise: Promise ->
      val ctx = appContext.reactContext
      if (ctx == null) {
        promise.reject("E_NO_CONTEXT", "Uygulama bağlamı yok", null)
        return@AsyncFunction
      }
      // KVKK/GDPR: kişiselleştirilmiş reklam izni
      MetaData(ctx).apply { set("gdpr.consent", consent); commit() }
      MetaData(ctx).apply { set("privacy.consent", consent); commit() }
      if (UnityAds.isInitialized) {
        promise.resolve(true)
        return@AsyncFunction
      }
      UnityAds.initialize(ctx, gameId, testMode, object : IUnityAdsInitializationListener {
        override fun onInitializationComplete() {
          promise.resolve(true)
        }

        override fun onInitializationFailed(error: UnityAds.UnityAdsInitializationError?, message: String?) {
          promise.reject("E_INIT", message ?: "Unity Ads başlatılamadı", null)
        }
      })
    }

    AsyncFunction("load") { placementId: String, promise: Promise ->
      UnityAds.load(placementId, object : IUnityAdsLoadListener {
        override fun onUnityAdsAdLoaded(id: String?) {
          promise.resolve(true)
        }

        override fun onUnityAdsFailedToLoad(id: String?, error: UnityAds.UnityAdsLoadError?, message: String?) {
          promise.reject("E_LOAD", message ?: "Reklam yüklenemedi", null)
        }
      })
    }

    AsyncFunction("show") { placementId: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject("E_NO_ACTIVITY", "Ekran yok", null)
        return@AsyncFunction
      }
      UnityAds.show(activity, placementId, UnityAdsShowOptions(), object : IUnityAdsShowListener {
        override fun onUnityAdsShowFailure(id: String?, error: UnityAds.UnityAdsShowError?, message: String?) {
          promise.reject("E_SHOW", message ?: "Reklam gösterilemedi", null)
        }

        override fun onUnityAdsShowStart(id: String?) {}

        override fun onUnityAdsShowClick(id: String?) {}

        override fun onUnityAdsShowComplete(id: String?, state: UnityAds.UnityAdsShowCompletionState?) {
          promise.resolve(state?.name ?: "COMPLETED")
        }
      })
    }.runOnQueue(Queues.MAIN)

    View(UnityBannerView::class) {
      Events("onAdLoaded", "onAdFailed")
      Prop("placementId") { view: UnityBannerView, id: String ->
        view.setPlacement(id)
      }
    }
  }
}
