// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): restyled product page, add-to-cart progress state, link to the shop assistant.

import { NextPage } from 'next';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Ad from '../../../components/Ad';
import AskAssistant from '../../../components/AskAssistant';
import Layout from '../../../components/Layout';
import ProductPrice from '../../../components/ProductPrice';
import Recommendations from '../../../components/Recommendations';
import Select from '../../../components/Select';
import { CypressFields } from '../../../utils/enums/CypressFields';
import ApiGateway from '../../../gateways/Api.gateway';
import { Product } from '../../../protos/demo';
import AdProvider from '../../../providers/Ad.provider';
import { useCart } from '../../../providers/Cart.provider';
import * as S from '../../../styles/ProductDetail.styled';
import { useCurrency } from '../../../providers/Currency.provider';

const quantityOptions = new Array(10).fill(0).map((_, i) => i + 1);

const ProductDetail: NextPage = () => {
  const { push, query } = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const {
    addItem,
    cart: { items },
  } = useCart();
  const { selectedCurrency } = useCurrency();
  const productId = query.productId as string;

  const [quantityProductId, setQuantityProductId] = useState(productId);
  if (quantityProductId !== productId) {
    setQuantityProductId(productId);
    setQuantity(1);
    setIsAdding(false);
  }

  const {
    data: {
      name,
      picture,
      description,
      priceUsd = { units: 0, currencyCode: 'USD', nanos: 0 },
      categories,
    } = {} as Product,
    isPending,
  } = useQuery({
      queryKey: ['product', productId, 'selectedCurrency', selectedCurrency],
      queryFn: () => ApiGateway.getProduct(productId, selectedCurrency),
      enabled: !!productId,
    }
  ) as { data: Product; isPending: boolean };

  const showImage = !!picture || isPending;

  const onAddItem = useCallback(async () => {
    if (isAdding) return;
    setIsAdding(true);
    try {
      await addItem({
        productId,
        quantity,
      });
      push('/cart');
    } catch {
      setIsAdding(false);
    }
  }, [addItem, productId, quantity, push, isAdding]);

  return (
    <AdProvider
      productIds={[productId, ...items.map(({ productId }) => productId)]}
      contextKeys={[...new Set(categories)]}
    >
      <Head>
        <title>{name ? `${name} · Astronomy Shop` : 'Astronomy Shop'}</title>
      </Head>
      <Layout>
        <S.ProductDetail data-cy={CypressFields.ProductDetail}>
          <S.Back>
            <Link href="/#hot-products">← All products</Link>
          </S.Back>
          <S.Container>
            {showImage ? (
              <S.ImageFrame>
                <S.Image
                  $src={picture ? `/images/products/${picture}` : ''}
                  data-cy={CypressFields.ProductPicture}
                  role="img"
                  aria-label={name || 'Product photo'}
                />
              </S.ImageFrame>
            ) : null}
            {isPending ? <S.DetailsPlaceholder /> : (
              <S.Details $fullWidth={!showImage}>
                {!!categories?.length && (
                  <S.Categories>
                    {categories.map(c => (
                      <span key={c}>{c}</span>
                    ))}
                  </S.Categories>
                )}
                <S.Name data-cy={CypressFields.ProductName}>{name}</S.Name>
                <S.ProductPrice>
                  <ProductPrice price={priceUsd} />
                </S.ProductPrice>
                <S.Description data-cy={CypressFields.ProductDescription}>{description}</S.Description>
                <S.BuyRow>
                  <S.QuantityField>
                    <S.QuantityLabel htmlFor="quantity">Quantity</S.QuantityLabel>
                    <Select
                      id="quantity"
                      data-cy={CypressFields.ProductQuantity}
                      onChange={event => setQuantity(+event.target.value)}
                      value={quantity}
                    >
                      {quantityOptions.map(option => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </Select>
                  </S.QuantityField>
                  <S.AddToCart data-cy={CypressFields.ProductAddToCart} onClick={onAddItem} disabled={isAdding}>
                    <Image src="/icons/Cart.svg" height="16" width="16" alt="" /> {isAdding ? 'Adding…' : 'Add To Cart'}
                  </S.AddToCart>
                </S.BuyRow>
                <AskAssistant productId={productId} />
              </S.Details>
            )}
          </S.Container>
          <Recommendations />
        </S.ProductDetail>
        <Ad />
      </Layout>
    </AdProvider>
  );
};

export default ProductDetail;
