// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): full-height sheet on phones, popover card on wider screens.

import Image from 'next/image';
import styled from 'styled-components';
import { monoLabel } from '../../styles/Label';
import Button from '../Button';

export const CartDropdown = styled.div`
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.paper};
  z-index: 1000;
  animation: rise 0.18s ease-out;

  ${({ theme }) => theme.breakpoints.desktop} {
    position: absolute;
    inset: auto;
    top: calc(100% + 8px);
    right: max(16px, calc((100vw - ${({ theme }) => theme.layout.maxWidth}) / 2 + 32px));
    width: 400px;
    max-height: min(600px, calc(100vh - 100px));
    border: 1px solid ${({ theme }) => theme.colors.line};
    border-radius: ${({ theme }) => theme.radii.card};
    box-shadow: ${({ theme }) => theme.shadows.pop};
    overflow: hidden;
  }
`;

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 16px 12px 20px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.line};
`;

export const Title = styled.h5`
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 0px;
  font-size: 20px;
`;

export const Count = styled.span`
  ${monoLabel}
  font-size: 10.5px;
`;

export const Close = styled.button`
  width: 34px;
  height: 34px;
  border-radius: 7px;
  border: 1px solid ${({ theme }) => theme.colors.line2};
  background: ${({ theme }) => theme.colors.paper};
  font-size: 20px;
  line-height: 1;
  color: var(--ink);
  cursor: pointer;

  &:hover {
    background: ${({ theme }) => theme.colors.canvas};
  }
`;

export const ContentWrapper = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 20px;
`;

export const ItemList = styled.div``;

export const Item = styled.div`
  display: grid;
  grid-template-columns: 64px 1fr;
  gap: 14px;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid ${({ theme }) => theme.colors.line};

  &:last-child {
    border-bottom: 0;
  }
`;

export const ItemImage = styled(Image).attrs({
  width: '64',
  height: '64',
})`
  border-radius: 8px;
  object-fit: contain;
  background: #fff;
  border: 1px solid var(--line);
`;

export const ItemName = styled.p`
  margin: 0px;
  font-size: 15px;
  font-weight: 500;
  letter-spacing: -0.015em;
  line-height: 1.3;
  color: var(--ink);
`;

export const ItemDetails = styled.div<{ $fullWidth?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 4px;
  ${({ $fullWidth }) => $fullWidth && 'grid-column: 1 / -1;'}
`;

export const ItemMeta = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  font: 400 13px/1.3 var(--mono);
  color: var(--text);
`;

export const ItemQuantity = styled.span`
  color: var(--muted);
`;

export const Footer = styled.div`
  padding: 14px 20px 18px;
  padding-bottom: max(18px, env(safe-area-inset-bottom));
  border-top: 1px solid ${({ theme }) => theme.colors.line};

  a {
    display: block;
  }
`;

export const CartButton = styled(Button)`
  width: 100%;
`;

export const EmptyCart = styled.p`
  margin: 28px 0;
  font-size: 15px;
  color: ${({ theme }) => theme.colors.muted};
  text-align: center;
`;
