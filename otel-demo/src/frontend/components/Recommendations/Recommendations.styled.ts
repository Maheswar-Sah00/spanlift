// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): same card grid as the home page.

import styled from 'styled-components';

export const Recommendations = styled.section`
  margin: 44px 0 12px;

  ${({ theme }) => theme.breakpoints.desktop} {
    margin: 72px 0 24px;
  }
`;

export const ProductList = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  ${({ theme }) => theme.breakpoints.desktop} {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 20px;
  }
`;

export const TitleContainer = styled.div`
  padding-top: 28px;
  margin-bottom: 16px;
  border-top: 1px solid ${({ theme }) => theme.colors.line};
`;

export const Title = styled.h3`
  margin: 0;
  font-size: 26px;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 32px;
  }
`;
