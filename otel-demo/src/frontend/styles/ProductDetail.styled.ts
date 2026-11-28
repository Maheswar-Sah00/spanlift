// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): restyled product page.

import styled from 'styled-components';
import { monoLabel } from './Label';
import Button from '../components/Button';

export const ProductDetail = styled.div`
  width: 100%;
  max-width: ${({ theme }) => theme.layout.maxWidth};
  margin: 0 auto;
  padding: 0 16px;

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 0 32px;
  }
`;

export const Back = styled.div`
  padding: 18px 0 14px;
  ${monoLabel}

  a {
    text-decoration: none;
    color: var(--muted);
  }

  a:hover {
    color: var(--ink);
  }

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 32px 0 22px;
  }
`;

export const Container = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;

  ${({ theme }) => theme.breakpoints.desktop} {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    gap: 48px;
    align-items: start;
  }
`;

export const ImageFrame = styled.div`
  background: var(--photo);
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: 8px;
  padding: 18px;
  aspect-ratio: 4 / 3;

  ${({ theme }) => theme.breakpoints.desktop} {
    aspect-ratio: 1 / 1;
    padding: 36px;
    position: sticky;
    top: 96px;
  }
`;

export const Image = styled.div<{ $src: string }>`
  width: 100%;
  height: 100%;
  background: ${({ $src }) => ($src ? `url("${$src}")` : 'none')} no-repeat center;
  background-size: contain;
  mix-blend-mode: multiply;
  animation: rise 0.35s ease-out both;
`;

export const Details = styled.div<{ $fullWidth?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 14px;
  animation: rise 0.35s ease-out both;
  ${({ $fullWidth }) => $fullWidth && 'grid-column: 1 / -1;'}

  ${({ theme }) => theme.breakpoints.desktop} {
    padding-top: 8px;
    gap: 18px;
  }
`;

export const DetailsPlaceholder = styled.div`
  min-height: 300px;
  border-radius: ${({ theme }) => theme.radii.card};
  background: linear-gradient(90deg, ${({ theme }) => theme.colors.canvas} 25%, var(--shimmer) 50%, ${({ theme }) => theme.colors.canvas} 75%) 0 0 / 200% 100%;
  animation: shimmer 1.4s linear infinite;
`;

export const Categories = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;

  span {
    ${monoLabel}
    font-size: 10.5px;
    padding: 4px 7px;
    border: 1px solid var(--line2);
    border-radius: 4px;
  }
`;

export const Name = styled.h1`
  font-size: 32px;
  line-height: 1.05;
  letter-spacing: -0.045em;
  margin: 0;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 48px;
  }
`;

export const Text = styled.p`
  margin: 0;
`;

export const Description = styled(Text)`
  color: var(--muted);
  font-size: 16px;
  line-height: 1.6;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 17px;
  }
`;

export const ProductPrice = styled(Text)`
  font: 400 20px/1 var(--mono);
  color: var(--ink);

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 24px;
  }
`;

export const BuyRow = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 12px;
  margin-top: 6px;
  padding-top: 18px;
  border-top: 1px solid ${({ theme }) => theme.colors.line};

  /* Phones: keep quantity + Add to cart in reach while reading the details. */
  @media (max-width: 767px) {
    position: sticky;
    bottom: 0;
    z-index: 5;
    margin: 6px -16px 0;
    padding: 12px 16px;
    padding-bottom: max(12px, env(safe-area-inset-bottom));
    background: var(--bg);
    box-shadow: 0 -12px 28px -20px rgba(8, 9, 10, 0.45);
  }
`;

export const QuantityField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const QuantityLabel = styled.label`
  ${monoLabel}
  font-size: 10.5px;
`;

export const AddToCart = styled(Button)`
  flex: 1;

  [data-theme='dark'] & img {
    filter: invert(1);
  }

  ${({ theme }) => theme.breakpoints.desktop} {
    flex: 0 1 260px;
  }
`;
