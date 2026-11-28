// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): card layout with category label and an image placeholder while it loads.

import { CypressFields } from '../../utils/enums/CypressFields';
import { Product } from '../../protos/demo';
import ProductPrice from '../ProductPrice';
import * as S from './ProductCard.styled';
import { useState, useEffect } from 'react';
import { useNumberFlagValue } from '@openfeature/react-sdk';

interface IProps {
  product: Product;
}

async function getImageWithHeaders(requestInfo: Request) {
  const res = await fetch(requestInfo);
  return await res.blob();
}

const ProductCard = ({
  product: {
    id,
    picture,
    name,
    categories = [],
    priceUsd = {
      currencyCode: 'USD',
      units: 0,
      nanos: 0,
    },
  },
}: IProps) => {
  const imageSlowLoad = useNumberFlagValue('imageSlowLoad', 0);
  const [imageSrc, setImageSrc] = useState<string>('');

  if (!picture && imageSrc !== '') {
    setImageSrc('');
  }

  useEffect(() => {
    if (!picture) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;
    let cancelled = false;
    const headers = new Headers();
    headers.append('x-envoy-fault-delay-request', imageSlowLoad.toString());
    headers.append('Cache-Control', 'no-cache');
    const requestInit = {
      method: 'GET',
      headers: headers,
      signal: controller.signal,
    };
    const imageUrl = '/images/products/' + picture;
    const requestInfo = new Request(imageUrl, requestInit);
    getImageWithHeaders(requestInfo)
      .then(blob => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImageSrc(objectUrl);
      })
      .catch(err => {
        if (!cancelled && err.name !== 'AbortError') {
          setImageSrc('');
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imageSlowLoad, picture]);

  return (
    <S.Link href={`/product/${id}`}>
      <S.ProductCard data-cy={CypressFields.ProductCard}>
        <S.ImageFrame>
          <S.Image $src={imageSrc} role="img" aria-label={name} />
        </S.ImageFrame>
        <S.Body>
          {!!categories.length && <S.Category>{categories[0]}</S.Category>}
          <S.ProductName>{name}</S.ProductName>
          <S.ProductPrice>
            <ProductPrice price={priceUsd} />
          </S.ProductPrice>
        </S.Body>
      </S.ProductCard>
    </S.Link>
  );
};

export default ProductCard;
