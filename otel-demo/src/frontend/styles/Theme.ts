// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): the Spanlift design (design/tokens.css). Colours are CSS variables, so the
// light/dark theme switches on <html data-theme> without re-rendering.

import { DefaultTheme } from 'styled-components';

const Theme: DefaultTheme = {
  colors: {
    // Spanlift tokens
    ink: 'var(--ink)',
    ink2: 'var(--text)',
    muted: 'var(--muted)',
    faint: 'var(--faint)',
    canvas: 'var(--sunken)',
    paper: 'var(--surface)',
    line: 'var(--line)',
    line2: 'var(--line2)',
    accent: 'var(--ink)',
    accentSoft: 'var(--sunken)',
    accentInk: 'var(--muted)',
    good: 'var(--good)',
    goodSoft: 'var(--good-bg)',
    bad: 'var(--bad)',
    badSoft: 'var(--bad-bg)',
    // Original keys, mapped onto the tokens so untouched components still fit
    otelBlue: 'var(--ink)',
    otelYellow: 'var(--warn)',
    otelGray: 'var(--ink)',
    otelRed: 'var(--bad)',
    backgroundGray: 'var(--sunken)',
    lightBorderGray: 'var(--line)',
    borderGray: 'var(--line2)',
    textGray: 'var(--ink)',
    textLightGray: 'var(--muted)',
    white: 'var(--surface)',
  },
  breakpoints: {
    desktop: '@media (min-width: 768px)',
    wide: '@media (min-width: 1100px)',
  },
  sizes: {
    mxLarge: '22px',
    mLarge: '20px',
    mMedium: '14px',
    mSmall: '12px',
    dxLarge: '58px',
    dLarge: '40px',
    dMedium: '18px',
    dSmall: '16px',
    nano: '8px',
  },
  fonts: {
    bold: '600',
    regular: '400',
    semiBold: '500',
    light: '300',
  },
  radii: {
    card: '10px',
    control: '7px',
    pill: '7px',
  },
  shadows: {
    card: 'var(--shadow)',
    pop: 'var(--shadow)',
  },
  layout: {
    maxWidth: '1200px',
  },
};

export default Theme;
