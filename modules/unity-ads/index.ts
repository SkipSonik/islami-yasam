import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';
import { requireNativeModule, requireNativeView } from 'expo';

type UnityAdsNative = {
  initialize(gameId: string, testMode: boolean, consent: boolean): Promise<boolean>;
  load(placementId: string): Promise<boolean>;
  show(placementId: string): Promise<string>;
};

export const UnityAds = requireNativeModule<UnityAdsNative>('UnityAds');

export type UnityBannerProps = ViewProps & {
  placementId: string;
  onAdLoaded?: () => void;
  onAdFailed?: (e: { nativeEvent: { message: string } }) => void;
};

export const UnityBanner: ComponentType<UnityBannerProps> = requireNativeView('UnityAds');
