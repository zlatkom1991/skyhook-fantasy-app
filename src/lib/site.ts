import * as WebBrowser from 'expo-web-browser';
import { useLocale } from 'use-intl';

import { SITE_URL } from '@/lib/config';

/** A page of the site (what the app doesn't show itself), in the app's browser, in its language. */
export function useOpenSite(): (href: string) => void {
  const locale = useLocale();
  return (href) => {
    const prefix = locale === 'en' ? '' : `/${locale}`;
    WebBrowser.openBrowserAsync(`${SITE_URL}${prefix}${href === '/' ? '' : href}`).catch(() => {});
  };
}
