// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): two-column cart (items | checkout) on wide screens.

import styled from 'styled-components';
import Button from '../components/Button';

export const Cart = styled.div`
  width: 100%;
  max-width: ${({ theme }) => theme.layout.maxWidth};
  margin: 0 auto;
  padding: 20px 16px 0;

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 40px 32px 0;
  }
`;

export const Container = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;

  ${({ theme }) => theme.breakpoints.wide} {
    grid-template-columns: minmax(0, 1fr) 440px;
    gap: 40px;
    align-items: start;
  }
`;

export const ItemsColumn = styled.div`
  min-width: 0;
`;

export const CarTitle = styled.h1`
  margin: 0;
  font-size: 32px;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 44px;
  }
`;

export const Header = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
`;

export const Title = styled.h1`
  text-align: center;
  margin: 0;
  font-size: 28px;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 36px;
  }
`;

export const Subtitle = styled.p`
  text-align: center;
  margin: 0;
  font-size: 15px;
  color: ${({ theme }) => theme.colors.muted};

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 17px;
  }
`;

export const ButtonContainer = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 8px;
`;

export const EmptyIcon = styled.div`
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--panel);
  color: var(--ink);
`;

export const EmptyCartContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
  justify-content: center;
  padding: 48px 20px;
  margin: 8px 0 24px;
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: ${({ theme }) => theme.radii.card};
  background: ${({ theme }) => theme.colors.paper};
  animation: rise 0.3s ease-out both;
`;

export const EmptyCartButton = styled(Button)`
  font: 400 11.5px/1 var(--mono);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--bad);
`;
