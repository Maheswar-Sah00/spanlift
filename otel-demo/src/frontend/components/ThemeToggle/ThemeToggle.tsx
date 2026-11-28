// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Added by Spanlift (2026): the light/dark switch, shared with the Spanlift console and the shop assistant.
// The theme lives on <html data-theme> (set before first paint by pages/_document) and in
// localStorage["spanlift-theme"]. The console, the shop and the assistant run on different ports,
// so links between them carry it as ?theme=.

import { useSyncExternalStore } from 'react';
import * as S from './ThemeToggle.styled';

type Theme = 'light' | 'dark';
const KEY = 'spanlift-theme';

const read = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // Another tab of the shop changed the theme.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
      document.documentElement.dataset.theme = e.newValue;
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    observer.disconnect();
    window.removeEventListener('storage', onStorage);
  };
};

export const useTheme = (): Theme => useSyncExternalStore(subscribe, read, () => 'light');

/** Adds ?theme= to a link into another Spanlift page, so it opens in the same theme. */
export const withTheme = (url: string, theme: Theme) => {
  if (!url) return url;
  return `${url}${url.includes('?') ? '&' : '?'}theme=${theme}`;
};

const ThemeToggle = () => {
  const theme = useTheme();
  const dark = theme === 'dark';

  const toggle = () => {
    const next: Theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // private mode: the switch still works for this page
    }
  };

  return (
    <S.Flag type="button" role="switch" aria-checked={dark} aria-label="Dark theme" onClick={toggle} title="Light or dark">
      <S.Key>theme</S.Key>
      <S.Switch $on={dark}>
        <i />
      </S.Switch>
      <S.Value>{theme}</S.Value>
    </S.Flag>
  );
};

export default ThemeToggle;
