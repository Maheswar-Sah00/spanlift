// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): checkout as a card with grouped sections and an error box.

import styled from 'styled-components';
import { monoLabel } from '../../styles/Label';
import Button from '../Button';

export const CheckoutForm = styled.form`
  background: ${({ theme }) => theme.colors.paper};
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: ${({ theme }) => theme.radii.card};
  padding: 20px 16px 22px;

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 26px 26px 28px;
  }

  ${({ theme }) => theme.breakpoints.wide} {
    box-shadow: ${({ theme }) => theme.shadows.card};
  }
`;

export const StateRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
`;

export const Title = styled.h1`
  margin: 0 0 2px;
  font-size: 26px;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 30px;
  }
`;

export const Section = styled.h2`
  margin: 22px 0 12px;
  ${monoLabel}
`;

export const CardRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 0.8fr);
  gap: 12px;
`;

export const Error = styled.div`
  margin: 4px 0 14px;
  padding: 12px 14px;
  border-radius: 7px;
  border: 1px solid var(--bad-line);
  background: var(--bad-bg);
  color: var(--bad);
  font-size: 14px;
  animation: rise 0.2s ease-out both;

  strong {
    font-weight: 500;
  }
`;

export const SubmitContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  margin-top: 8px;

  a {
    display: block;
  }
`;

export const CartButton = styled(Button)`
  width: 100%;
`;

export const Fine = styled.p`
  margin: 12px 0 0;
  ${monoLabel}
  font-size: 10px;
  text-align: center;
`;

export const EmptyCartButton = styled(Button)`
  font-weight: ${({ theme }) => theme.fonts.regular};
  color: ${({ theme }) => theme.colors.bad};
  width: 100%;

  ${({ theme }) => theme.breakpoints.desktop} {
    width: inherit;
  }
`;
