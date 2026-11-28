// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): restyled cart rows and totals.

import Link from 'next/link';
import styled from 'styled-components';
import { monoLabel } from '../../styles/Label';

export const CartItems = styled.section`
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.paper};
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: ${({ theme }) => theme.radii.card};
  padding: 0 16px;

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 0 24px;
  }
`;

export const CartItem = styled.div`
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  gap: 14px;
  padding: 16px 0;
  align-items: start;
  border-bottom: 1px solid ${({ theme }) => theme.colors.line};
  animation: rise 0.25s ease-out both;

  ${({ theme }) => theme.breakpoints.desktop} {
    grid-template-columns: 104px minmax(0, 1fr) auto;
    gap: 20px;
    padding: 20px 0;
  }
`;

export const CartItemImage = styled.img`
  display: block;
  width: 72px;
  height: 72px;
  padding: 6px;
  object-fit: contain;
  background: #fff;
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: 8px;

  ${({ theme }) => theme.breakpoints.desktop} {
    width: 104px;
    height: 104px;
    padding: 10px;
  }
`;

export const Info = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

export const Name = styled(Link)`
  font-size: 15px;
  font-weight: 500;
  letter-spacing: -0.015em;
  color: var(--ink);
  line-height: 1.3;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 17px;
  }
`;

export const Unit = styled.span`
  font: 400 12.5px/1.4 var(--mono);
  color: var(--muted);
`;

export const QtyRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;

  select {
    height: 38px;
    width: 76px;
    font-size: 14px;
  }
`;

export const QtyLabel = styled.label`
  ${monoLabel}
  font-size: 10.5px;
`;

export const LineTotal = styled.div`
  font: 400 14px/1.4 var(--mono);
  color: var(--ink);
  white-space: nowrap;
`;

export const Summary = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 0 18px;
`;

export const DataRow = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 24px;
  font-size: 15px;
  color: var(--muted);

  > span:last-child {
    font-family: var(--mono);
    font-size: 14px;
    color: var(--text);
  }
`;

export const TotalRow = styled(DataRow)`
  margin-top: 6px;
  padding-top: 12px;
  border-top: 1px solid ${({ theme }) => theme.colors.line};
  color: ${({ theme }) => theme.colors.ink};
`;

export const Pending = styled.span`
  font-size: 14px;
  font-weight: 500;
  color: ${({ theme }) => theme.colors.faint};
`;

export const TotalText = styled.span`
  font-size: 17px;
  font-weight: 500;
  color: var(--ink);
`;
