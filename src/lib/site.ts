import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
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

/**
 * Where a link of the site's leads: what the app shows itself (a team,
 * a league, duels, mini leagues, the Cup) opens here, the rest on the site.
 */
export function useFollow(): (href: string) => void {
  const openSite = useOpenSite();
  return (href) => {
    const team = href.match(/^\/team\/(\d+)/);
    if (team) {
      router.push({ pathname: '/team/[id]', params: { id: team[1] } });
      return;
    }
    const league = href.match(/^\/leagues\/(\d+)(?:[?#]|$)/);
    if (league) {
      router.push({ pathname: '/leagues/[id]', params: { id: league[1] } });
      return;
    }
    const mini = href.match(/^\/mini-leagues(?:\/(\d+))?(?:[?#]|$)/);
    if (mini) {
      if (mini[1]) router.push({ pathname: '/mini-leagues/[id]', params: { id: mini[1] } });
      else router.push('/mini-leagues');
      return;
    }
    if (/^\/cup(?:[?#]|$)/.test(href)) {
      router.push('/cup');
      return;
    }
    if (/^\/duels(?:[?#]|$)/.test(href)) {
      router.push('/duels');
      return;
    }
    openSite(href);
  };
}
