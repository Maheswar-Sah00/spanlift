// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): palette, radii, shadows and layout tokens for the restyled storefront.

import 'styled-components';

declare module 'styled-components' {
  export interface DefaultTheme {
    colors: {
      ink: string;
      ink2: string;
      muted: string;
      faint: string;
      canvas: string;
      paper: string;
      line: string;
      line2: string;
      accent: string;
      accentSoft: string;
      accentInk: string;
      good: string;
      goodSoft: string;
      bad: string;
      badSoft: string;
      otelBlue: string;
      otelYellow: string;
      otelGray: string;
      otelRed: string;
      backgroundGray: string;
      lightBorderGray: string;
      borderGray: string;
      textGray: string;
      textLightGray: string;
      white: string;
    };
    sizes: {
      mLarge: string;
      mxLarge: string;
      mMedium: string;
      mSmall: string;
      dLarge: string;
      dxLarge: string;
      dMedium: string;
      dSmall: string;
      nano: string;
    };
    breakpoints: {
      desktop: string;
      wide: string;
    };
    fonts: {
      bold: string;
      regular: string;
      semiBold: string;
      light: string;
    };
    radii: {
      card: string;
      control: string;
      pill: string;
    };
    shadows: {
      card: string;
      pop: string;
    };
    layout: {
      maxWidth: string;
    };
  }
}
