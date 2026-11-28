// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): white card, square image frame, shimmer while the image loads.

import styled from 'styled-components';
import { monoLabel } from '../../styles/Label';
import RouterLink from 'next/link';

export const Link = styled(RouterLink)`
  display: block;
  height: 100%;
  text-decoration: none;
  border-radius: ${({ theme }) => theme.radii.card};
`;

export const ProductCard = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  background: ${({ theme }) => theme.colors.paper};
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: ${({ theme }) => theme.radii.card};
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.35s var(--ease), box-shadow 0.35s var(--ease), border-color 0.2s ease;

  @media (hover: hover) {
    &:hover {
      transform: translateY(-2px);
      border-color: var(--line2);
      box-shadow: var(--shadow);
    }
  }
`;

export const ImageFrame = styled.div`
  aspect-ratio: 1 / 1;
  padding: 14px;
  background: var(--photo);
  border-bottom: 1px solid ${({ theme }) => theme.colors.line};

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 22px;
  }
`;

export const Image = styled.div<{ $src: string }>`
  width: 100%;
  height: 100%;
  border-radius: 6px;
  ${({ $src, theme }) =>
    $src
      ? `background: url("${$src}") no-repeat center / contain; mix-blend-mode: multiply;`
      : `background: linear-gradient(90deg, ${theme.colors.canvas} 25%, var(--shimmer) 50%, ${theme.colors.canvas} 75%) 0 0 / 200% 100%;
         animation: shimmer 1.4s linear infinite;`}
`;

export const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  padding: 12px 14px 14px;

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 14px 18px 18px;
  }
`;

export const Category = styled.span`
  ${monoLabel}
  font-size: 10.5px;
  margin-bottom: 4px;
`;

export const ProductName = styled.p`
  margin: 0;
  font-size: 14.5px;
  font-weight: 500;
  letter-spacing: -0.015em;
  color: var(--ink);
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 15px;
  }
`;

export const ProductPrice = styled.p`
  margin: auto 0 0;
  padding-top: 6px;
  font: 400 13.5px/1 var(--mono);
  letter-spacing: 0.02em;
  color: var(--text);

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 14px;
  }
`;
