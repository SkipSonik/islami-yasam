import { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
} from 'react-native-google-mobile-ads';

import { UnityAds, UnityBanner } from '../../modules/unity-ads';
import { useColors } from '@/constants/theme';
import { IS_TV } from '@/lib/layout';
import { premiumStore } from '@/lib/premium-store';

// Reklamlar Unity Ads üzerinden (AdMob onayı gelene kadar).
// Google'ın izin formu (UMP) KVKK/GDPR izni için kullanılmaya devam ediyor.
const UNITY_GAME_ID = '800543211';
const PLACEMENTS = {
  banner: 'BP_Banner_Android',
  interstitial: 'BP_Interstitial_Android',
};

// Geçiş reklamı en fazla 4 dakikada bir, uygulama açıldıktan en az 2 dakika sonra.
const MIN_GAP = 4 * 60 * 1000;
const START_DELAY = 2 * 60 * 1000;

let ready = false;
let privacyRequired = false;
const readyListeners = new Set<() => void>();
let interstitialLoaded = false;
let loading = false;
let lastShown = 0;
const startedAt = Date.now();

function loadInterstitial() {
  if (!ready || loading || premiumStore.get().active) return;
  loading = true;
  interstitialLoaded = false;
  UnityAds.load(PLACEMENTS.interstitial)
    .then(() => {
      interstitialLoaded = true;
    })
    .catch(() => {
      setTimeout(loadInterstitial, 60 * 1000);
    })
    .finally(() => {
      loading = false;
    });
}

async function init() {
  try {
    // KVKK/GDPR: Avrupa'daki kullanıcılara Google'ın izin formu gösterilir.
    let consent = true;
    try {
      await AdsConsent.gatherConsent().catch(() => null);
      const info = await AdsConsent.getConsentInfo();
      privacyRequired = info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
      consent = info.canRequestAds;
    } catch {
      // izin bilgisi alınamazsa kişiselleştirilmemiş reklam
      consent = false;
    }
    await UnityAds.initialize(UNITY_GAME_ID, __DEV__, consent);
    ready = true;
    readyListeners.forEach((l) => l());
    loadInterstitial();
  } catch {
    // reklamlar yüklenemezse uygulama normal çalışmaya devam eder
  }
}

/** Uygulama açılışında bir kez çağrılır. Premium kullanıcıda hiçbir şey yapmaz. */
export function AdsBootstrap() {
  const premium = premiumStore.useValue().active;
  useEffect(() => {
    // Televizyonda reklam gösterilmez 
    if (premium || ready || IS_TV) return;
    // Premium durumu Play'den doğrulanana kadar kısa bir bekleme
    const id = setTimeout(() => {
      if (!premiumStore.get().active) init();
    }, 1500);
    return () => clearTimeout(id);
  }, [premium]);
  return null;
}

function useAdsReady() {
  const [r, setR] = useState(ready);
  useEffect(() => {
    const l = () => setR(true);
    readyListeners.add(l);
    return () => {
      readyListeners.delete(l);
    };
  }, []);
  return r;
}

/** Ekranın altına yerleşen uyarlanabilir banner. */
export function AdBanner() {
  const C = useColors();
  const premium = premiumStore.useValue().active;
  const isReady = useAdsReady();
  const [failed, setFailed] = useState(false);
  if (premium || !isReady || failed) return null;
  return (
    <View style={{ alignItems: 'center', backgroundColor: C.bgDeep }}>
      <UnityBanner
        placementId={PLACEMENTS.banner}
        style={{ width: 320, height: 50 }}
        onAdFailed={() => setFailed(true)}
      />
    </View>
  );
}

/** Uygun bir geçiş anında çağrılır; sıklık sınırına uyuyorsa geçiş reklamı gösterir. */
export function maybeShowInterstitial() {
  if (premiumStore.get().active || !ready || !interstitialLoaded) return;
  const now = Date.now();
  if (now - startedAt < START_DELAY || now - lastShown < MIN_GAP) return;
  interstitialLoaded = false;
  UnityAds.show(PLACEMENTS.interstitial)
    .then(() => {
      lastShown = Date.now();
    })
    .catch(() => null)
    .finally(loadInterstitial);
}

/** Avrupa'daki kullanıcılar için reklam izin tercihlerini yeniden açar. */
export async function showPrivacyOptions() {
  try {
    await AdsConsent.showPrivacyOptionsForm();
    return true;
  } catch {
    return false;
  }
}

export function usePrivacyOptionsRequired() {
  useAdsReady();
  return privacyRequired;
}
