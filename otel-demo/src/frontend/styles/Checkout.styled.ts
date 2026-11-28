// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): restyled order confirmation.

import styled from 'styled-components';
import { monoLabel } from './Label';

export const Checkout = styled.div`
  width: 100%;
  max-width: ${({ theme }) => theme.layout.maxWidth};
  margin: 0 auto;
  padding: 24px 16px 0;

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 48px 32px 0;
  }
`;

export const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 24px;
  animation: rise 0.35s ease-out both;

  ${({ theme }) => theme.breakpoints.desktop} {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
    grid-template-areas:
      'left right'
      'items right'
      'button button';
    gap: 24px 40px;
    align-items: start;
  }
`;

export const LeftColumn = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;

  ${({ theme }) => theme.breakpoints.desktop} {
    grid-area: left;
    align-items: flex-start;
    text-align: left;
  }
`;

export const Tick = styled.div`
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 10px;
  margin-bottom: 8px;
  border: 1px solid var(--good-line);
  background: var(--good-bg);
  color: var(--good);
`;

export const SectionTitle = styled.h4`
  margin: 0 0 10px 0;
  ${monoLabel}
`;

export const RightColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 18px 20px;
  background-color: ${({ theme }) => theme.colors.canvas};
  border-radius: ${({ theme }) => theme.radii.card};

  ${({ theme }) => theme.breakpoints.desktop} {
    grid-area: right;
  }
`;

export const ItemsSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;

  ${({ theme }) => theme.breakpoints.desktop} {
    grid-area: items;
  }
`;

export const Title = styled.h1`
  margin: 0;
  font-size: 34px;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 52px;
  }
`;

export const Subtitle = styled.p`
  margin: 0;
  font-size: 15px;
  color: ${({ theme }) => theme.colors.muted};

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 17px;
  }
`;

export const OrderInfo = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 6px;

  ${({ theme }) => theme.breakpoints.desktop} {
    justify-content: flex-start;
  }
`;

export const InfoLabel = styled.span`
  ${monoLabel}
`;

export const InfoValue = styled.span`
  font: 400 12.5px/1.4 var(--mono);
  padding: 3px 8px;
  border: 1px solid var(--line2);
  border-radius: 4px;
  color: var(--ink);
  overflow-wrap: anywhere;
`;

export const AddressText = styled.p`
  margin: 2px 0;
  font-size: 15px;
`;

export const ItemList = styled.div`
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.paper};
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: ${({ theme }) => theme.radii.card};
  padding: 0 16px;
`;

export const OrderItem = styled.div`
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid ${({ theme }) => theme.colors.line};

  &:last-child {
    border-bottom: 0;
  }
`;

export const ItemImage = styled.img`
  width: 64px;
  height: 64px;
  padding: 6px;
  object-fit: contain;
  background: #fff;
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: 8px;
  flex-shrink: 0;
`;

export const ItemDetails = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

export const ItemName = styled.h5`
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  letter-spacing: -0.015em;
`;

export const ItemQuantity = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.muted};
`;

export const ItemPrice = styled.div`
  font: 400 14px/1.4 var(--mono);
  color: var(--ink);
  text-align: right;
  white-space: nowrap;
`;

export const OrderSummary = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px;
  background-color: ${({ theme }) => theme.colors.canvas};
  border-radius: ${({ theme }) => theme.radii.card};
`;

export const SummaryRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 15px;
  color: ${({ theme }) => theme.colors.ink2};
`;

export const TotalRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 10px;
  border-top: 1px solid ${({ theme }) => theme.colors.line2};
`;

export const TotalLabel = styled.span`
  font-size: 17px;
  font-weight: 500;
  color: var(--ink);
`;

export const TotalAmount = styled.span`
  font: 400 17px/1.2 var(--mono);
  color: var(--ink);
`;

export const ButtonContainer = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;

  ${({ theme }) => theme.breakpoints.desktop} {
    grid-area: button;
    justify-content: flex-start;
  }
`;

export const DataRow = styled.div`
  display: grid;
  width: 100%;
  justify-content: space-between;
  grid-template-columns: 1fr 1fr;
  padding: 10px 0;
  border-top: solid 1px ${({ theme }) => theme.colors.line};

  span:last-of-type {
    text-align: right;
  }
`;
