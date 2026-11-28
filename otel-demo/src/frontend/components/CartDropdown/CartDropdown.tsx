// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): cart drawer with a close button, Escape to close and a clear next step.

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { CypressFields } from '../../utils/enums/CypressFields';
import { IProductCartItem } from '../../types/Cart';
import ProductPrice from '../ProductPrice';
import * as S from './CartDropdown.styled';

interface IProps {
  isOpen: boolean;
  onClose(): void;
  productList: IProductCartItem[];
}

const CartDropdown = ({ productList, isOpen, onClose }: IProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: Event) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    // Bind the event listeners
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);

    return () => {
      // Unbind the event listeners on clean up
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [ref, onClose]);

  const count = productList.reduce((acc, { quantity }) => acc + quantity, 0);

  return isOpen ? (
    <S.CartDropdown ref={ref} data-cy={CypressFields.CartDropdown} role="dialog" aria-label="Shopping cart">
      <S.Header>
        <S.Title>
          Your cart{!!count && <S.Count>{count} item{count === 1 ? '' : 's'}</S.Count>}
        </S.Title>
        <S.Close type="button" onClick={onClose} aria-label="Close cart">
          ×
        </S.Close>
      </S.Header>
      <S.ContentWrapper>
        <S.ItemList>
          {!productList.length && <S.EmptyCart>Your cart is empty. Find something for a clear night.</S.EmptyCart>}
          {productList.map(
            ({ quantity, product: { name, picture, id, priceUsd = { nanos: 0, currencyCode: 'USD', units: 0 } } }) => (
              <S.Item key={id} data-cy={CypressFields.CartDropdownItem}>
                {picture && <S.ItemImage src={'/images/products/' + picture} alt={name} />}
                <S.ItemDetails $fullWidth={!picture}>
                  <S.ItemName>{name}</S.ItemName>
                  <S.ItemMeta>
                    <ProductPrice price={priceUsd} />
                    <S.ItemQuantity>Qty {quantity}</S.ItemQuantity>
                  </S.ItemMeta>
                </S.ItemDetails>
              </S.Item>
            )
          )}
        </S.ItemList>
      </S.ContentWrapper>
      <S.Footer>
        {productList.length ? (
          <Link href="/cart" onClick={onClose}>
            <S.CartButton data-cy={CypressFields.CartGoToShopping}>View cart &amp; check out</S.CartButton>
          </Link>
        ) : (
          <Link href="/#hot-products" onClick={onClose}>
            <S.CartButton data-cy={CypressFields.CartGoToShopping}>Browse products</S.CartButton>
          </Link>
        )}
      </S.Footer>
    </S.CartDropdown>
  ) : null;
};

export default CartDropdown;
