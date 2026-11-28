// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): storefront palette.

import Link from 'next/link';
import styled from 'styled-components';

export const Container = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
  padding: 120px 20px;
`;

export const Code = styled.h1`
  font-size: ${({ theme }) => theme.sizes.dxLarge};
  font-weight: 400;
  letter-spacing: -0.045em;
  color: var(--ink);
  margin: 0;
`;

export const Message = styled.p`
  font-size: 18px;
  color: ${({ theme }) => theme.colors.muted};
  margin: 0;
`;

export const HomeLink = styled(Link)`
  margin-top: 10px;
  display: inline-flex;
  align-items: center;
  height: 50px;
  padding: 0 24px;
  border-radius: 7px;
  background-color: var(--btn);
  color: var(--btn-fg);
  font-weight: 500;
  font-size: 15px;
  text-decoration: none;
`;
