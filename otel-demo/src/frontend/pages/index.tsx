// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): category filter and restyled product grid.

import { NextPage } from 'next';
import Head from 'next/head';
import { useMemo, useState } from 'react';
import Layout from '../components/Layout';
import ProductList from '../components/ProductList';
import * as S from '../styles/Home.styled';
import { useQuery } from '@tanstack/react-query';
import ApiGateway from '../gateways/Api.gateway';
import Banner from '../components/Banner';
import { CypressFields } from '../utils/enums/CypressFields';
import { useCurrency } from '../providers/Currency.provider';

const ALL = 'all';

const Home: NextPage = () => {
  const { selectedCurrency } = useCurrency();
  const { data: productList = [], isPending } = useQuery({
    queryKey: ['products', selectedCurrency],
    queryFn: () => ApiGateway.listProducts(selectedCurrency),
  });
  const [category, setCategory] = useState(ALL);

  // Every category the products carry, most common first.
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    productList.forEach(({ categories: cats = [] }) => cats.forEach(c => counts.set(c, (counts.get(c) || 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [productList]);

  const shown = useMemo(
    () => (category === ALL ? productList : productList.filter(({ categories: cats = [] }) => cats.includes(category))),
    [productList, category]
  );

  return (
    <Layout>
      <Head>
        <title>Astronomy Shop</title>
      </Head>
      <S.Home data-cy={CypressFields.HomePage}>
        <Banner />
        <S.Container>
          <S.Row>
            <S.Content>
              <S.HotProducts>
                <S.SectionHead>
                  <S.HotProductsTitle data-cy={CypressFields.HotProducts} id="hot-products">
                    Hot Products
                  </S.HotProductsTitle>
                  {!isPending && (
                    <S.Count>
                      {shown.length} product{shown.length === 1 ? '' : 's'}
                    </S.Count>
                  )}
                </S.SectionHead>
                {categories.length > 1 && (
                  <S.Filters role="group" aria-label="Filter by category">
                    {[ALL, ...categories].map(c => (
                      <S.Filter key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}>
                        {c === ALL ? 'All' : c}
                      </S.Filter>
                    ))}
                  </S.Filters>
                )}
                {isPending ? <S.Loading>Loading products…</S.Loading> : <ProductList productList={shown} />}
              </S.HotProducts>
            </S.Content>
          </S.Row>
        </S.Container>
      </S.Home>
    </Layout>
  );
};

export default Home;
