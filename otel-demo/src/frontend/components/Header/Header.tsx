// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): sticky header in the Spanlift design: wordmark, theme switch, link to the shop assistant.

import AskAssistant from '../AskAssistant';
import CartIcon from '../CartIcon';
import CurrencySwitcher from '../CurrencySwitcher';
import ThemeToggle from '../ThemeToggle';
import * as S from './Header.styled';

export const ShopMark = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="5.2" stroke="currentColor" strokeWidth="1.6" />
    <ellipse cx="12" cy="12" rx="10.4" ry="3.6" stroke="currentColor" strokeWidth="1.6" transform="rotate(-22 12 12)" />
  </svg>
);

const Header = () => {
  return (
    <S.Header>
      <S.NavBar>
        <S.Container>
          <S.NavBarBrand href="/" aria-label="Astronomy Shop home">
            <ShopMark />
            <S.BrandText>Astronomy Shop</S.BrandText>
          </S.NavBarBrand>
          <S.Controls>
            <ThemeToggle />
            <S.AssistantSlot>
              <AskAssistant variant="nav" />
            </S.AssistantSlot>
            <CurrencySwitcher />
            <CartIcon />
          </S.Controls>
        </S.Container>
      </S.NavBar>
    </S.Header>
  );
};

export default Header;
