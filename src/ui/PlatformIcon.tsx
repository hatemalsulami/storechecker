import type { Platform } from '../types';

const ICONS: Record<Platform, string> = {
  salla: '/assets/platforms/salla.svg',
  shopify: '/assets/platforms/shopify.svg',
  zid: '/assets/platforms/zid.svg',
  woocommerce: '/assets/platforms/woocommerce.svg',
  wordpress: '/assets/platforms/wordpress.svg',
  webflow: '/assets/platforms/webflow.svg',
  wix: '/assets/platforms/wix.svg',
  squarespace: '/assets/platforms/squarespace.svg',
  bigcommerce: '/assets/platforms/bigcommerce.svg',
  magento: '/assets/platforms/magento.svg',
  opencart: '/assets/platforms/opencart.svg',
  custom: '/assets/platforms/custom.svg',
  unknown: '/assets/platforms/unknown.svg',
};

export function PlatformIcon({ platform, size }: { platform: Platform; size: number }) {
  return <img src={ICONS[platform]} width={size} height={size} alt="" style={{ borderRadius: 6 }} />;
}
