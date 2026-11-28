// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): two cards per row on phones, up to four on wide screens.

import styled from 'styled-components';

export const ProductList = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  ${({ theme }) => theme.breakpoints.desktop} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
  }

  ${({ theme }) => theme.breakpoints.wide} {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 24px;
  }
`;
