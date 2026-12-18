package expo.modules.unityads

import android.content.Context
import android.view.ViewGroup
import com.unity3d.services.banners.BannerErrorInfo
import com.unity3d.services.banners.BannerView
import com.unity3d.services.banners.UnityBannerSize
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

class UnityBannerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  // Unity'nin banner görünümü sonradan eklendiği için Android yerleşimi kullanılır
  override val shouldUseAndroidLayout = true

  private val onAdLoaded by EventDispatcher()
  private val onAdFailed by EventDispatcher()
  private var banner: BannerView? = null
  private var placement: String? = null

  fun setPlacement(id: String) {
    if (id == placement) return
    placement = id
    banner?.destroy()
    removeAllViews()
    val activity = appContext.currentActivity ?: return
    val view = BannerView(activity, id, UnityBannerSize(320, 50))
    view.listener = object : BannerView.Listener() {
      override fun onBannerLoaded(bannerAdView: BannerView?) {
        onAdLoaded(mapOf("placementId" to id))
      }

      override fun onBannerFailedToLoad(bannerAdView: BannerView?, errorInfo: BannerErrorInfo?) {
        onAdFailed(mapOf("message" to (errorInfo?.errorMessage ?: "")))
      }
    }
    addView(view, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    banner = view
    view.load()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    banner?.destroy()
    banner = null
    placement = null
    removeAllViews()
  }
}
