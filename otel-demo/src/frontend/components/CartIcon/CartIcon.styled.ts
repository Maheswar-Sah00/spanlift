// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): round cart button with an accent count badge.

import Image from 'next/image';
import styled from 'styled-components';

export const CartIcon = styled.button`
  position: relative;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid ${({ theme }) => theme.colors.line2};
  border-radius: 7px;
  background: var(--btn2);
  cursor: pointer;
  transition: background-color 0.15s ease;

  &:hover {
    background: ${({ theme }) => theme.colors.canvas};
  }
`;

export const Icon = styled(Image).attrs({
  width: '18',
  height: '18',
})`
  [data-theme='dark'] & {
    filter: invert(1);
  }
`;

export const ItemsCount = styled.span`
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 500;
  border-radius: 999px;
  border: 2px solid var(--bg);
  color: var(--btn-fg);
  background: var(--btn);
  font-family: var(--mono);
`;
