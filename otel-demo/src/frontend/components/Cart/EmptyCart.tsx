// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): restyled empty state.

import Link from 'next/link';
import Button from '../Button';
import { ShopMark } from '../Header/Header';
import * as S from '../../styles/Cart.styled';

const EmptyCart = () => {
  return (
    <S.EmptyCartContainer>
      <S.EmptyIcon aria-hidden="true">
        <ShopMark size={24} />
      </S.EmptyIcon>
      <S.Title>Your shopping cart is empty!</S.Title>
      <S.Subtitle>Items you add to your shopping cart will appear here.</S.Subtitle>

      <S.ButtonContainer>
        <Link href="/#hot-products">
          <Button type="button">Continue Shopping</Button>
        </Link>
      </S.ButtonContainer>
    </S.EmptyCartContainer>
  );
};

export default EmptyCart;
