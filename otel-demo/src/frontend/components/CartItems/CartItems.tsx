// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): cart as a card with subtotal, shipping and total.

import { useMemo } from 'react';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import ApiGateway from '../../gateways/Api.gateway';
import { Address, Money } from '../../protos/demo';
import { useCurrency } from '../../providers/Currency.provider';
import { useCart } from '../../providers/Cart.provider';
import { IProductCartItem } from '../../types/Cart';
import ProductPrice from '../ProductPrice';
import CartItem from './CartItem';
import * as S from './CartItems.styled';

interface IProps {
  productList: IProductCartItem[];
  shouldShowPrice?: boolean;
}

const NANOS = 1000000000;

const CartItems = ({ productList, shouldShowPrice = true }: IProps) => {
  const { updateItemQuantity } = useCart();
  const { selectedCurrency } = useCurrency();
  const address: Address = {
    streetAddress: '1600 Amphitheatre Parkway',
    city: 'Mountain View',
    state: 'CA',
    country: 'United States',
    zipCode: '94043',
  };

  const queryKey = ['shipping', productList, selectedCurrency, address];
  const queryFn = () => ApiGateway.getShippingCost(productList, selectedCurrency, address);
  const queryOptions: UseQueryOptions<Money, Error> = {
    queryKey,
    queryFn,
  };
  const { data: shippingConst = { units: 0, currencyCode: 'USD', nanos: 0 }, isPending: isShippingPending } = useQuery(queryOptions);

  const subtotal = useMemo<Money>(() => {
    const nanoSum = productList.reduce(
      (acc, { product: { priceUsd: { nanos = 0 } = {} }, quantity }) => acc + Number(nanos) * quantity,
      0
    );
    const unitSum =
      productList.reduce((acc, { product: { priceUsd: { units = 0 } = {} }, quantity }) => acc + Number(units) * quantity, 0) +
      Math.floor(nanoSum / NANOS);

    return { units: unitSum, currencyCode: selectedCurrency, nanos: nanoSum % NANOS };
  }, [productList, selectedCurrency]);

  const total = useMemo<Money>(() => {
    const nanoSum = subtotal.nanos + (shippingConst?.nanos || 0);

    return {
      units: subtotal.units + (shippingConst?.units || 0) + Math.floor(nanoSum / NANOS),
      currencyCode: selectedCurrency,
      nanos: nanoSum % NANOS,
    };
  }, [subtotal, shippingConst?.units, shippingConst?.nanos, selectedCurrency]);

  return (
    <S.CartItems>
      {productList.map(({ productId, product, quantity }) => (
        <CartItem key={productId} product={product} quantity={quantity} onQuantityChange={updateItemQuantity} />
      ))}
      {shouldShowPrice && (
        <S.Summary>
          <S.DataRow>
            <span>Subtotal</span>
            <ProductPrice price={subtotal} />
          </S.DataRow>
          <S.DataRow>
            <span>Shipping</span>
            {isShippingPending ? <S.Pending>Calculating…</S.Pending> : <ProductPrice price={shippingConst} />}
          </S.DataRow>
          <S.TotalRow>
            <S.TotalText>Total</S.TotalText>
            <S.TotalText>
              {isShippingPending ? <S.Pending>Calculating…</S.Pending> : <ProductPrice price={total} />}
            </S.TotalText>
          </S.TotalRow>
        </S.Summary>
      )}
    </S.CartItems>
  );
};

export default CartItems;
