// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): compact row (photo | name, unit price, quantity | line total) that fits a phone.

import Link from 'next/link';
import { Product } from '../../protos/demo';
import ProductPrice from '../ProductPrice';
import Select from '../Select';
import * as S from './CartItems.styled';

const quantityOptions = new Array(10).fill(0).map((_, i) => i + 1);

interface IProps {
  product: Product;
  quantity: number;
  onQuantityChange(productId: string, newQuantity: number): void;
}

const CartItem = ({
  product: { id, name, picture, priceUsd = { units: 0, nanos: 0, currencyCode: 'USD' } },
  quantity,
  onQuantityChange,
}: IProps) => {
  const totalNanos = Number(priceUsd.nanos) * quantity;
  const linePrice = {
    units: Number(priceUsd.units) * quantity + Math.floor(totalNanos / 1_000_000_000),
    nanos: totalNanos % 1_000_000_000,
    currencyCode: priceUsd.currencyCode,
  };

  return (
    <S.CartItem>
      <Link href={`/product/${id}`} aria-label={name}>
        <S.CartItemImage alt="" src={picture ? '/images/products/' + picture : undefined} />
      </Link>
      <S.Info>
        <S.Name href={`/product/${id}`}>{name}</S.Name>
        <S.Unit>
          <ProductPrice price={priceUsd} /> each
        </S.Unit>
        <S.QtyRow>
          <S.QtyLabel htmlFor={`qty-${id}`}>Qty</S.QtyLabel>
          <Select id={`qty-${id}`} value={quantity} onChange={e => onQuantityChange(id, +e.target.value)}>
            {quantityOptions.map(o => (
              <option key={o} value={o}>{o}</option>
            ))}
          </Select>
        </S.QtyRow>
      </S.Info>
      <S.LineTotal>
        <ProductPrice price={linePrice} />
      </S.LineTotal>
    </S.CartItem>
  );
};

export default CartItem;
