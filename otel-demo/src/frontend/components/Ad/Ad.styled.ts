// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): readable deal card.

import styled from 'styled-components';
import { monoLabel } from '../../styles/Label';
import RouterLink from 'next/link';

export const Ad = styled.section<{ $empty?: boolean }>`
  width: 100%;
  max-width: ${({ theme }) => theme.layout.maxWidth};
  margin: 8px auto 0;
  padding: 0 16px;
  ${({ $empty }) => $empty && 'display: none;'}

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 0 32px;
  }
`;

export const Link = styled(RouterLink)`
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 20px;
  border-radius: ${({ theme }) => theme.radii.card};
  background: var(--panel);
  border: 1px solid var(--line);
  text-decoration: none;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: var(--line2);
  }
`;

export const Tag = styled.span`
  flex: none;
  padding: 4px 7px;
  border: 1px solid var(--line2);
  border-radius: 4px;
  ${monoLabel}
  font-size: 10.5px;
  color: var(--ink);
`;

export const Text = styled.p`
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  letter-spacing: -0.015em;
  color: var(--ink);

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 16px;
  }
`;

export const Arrow = styled.span`
  margin-left: auto;
  font-size: 16px;
  color: var(--muted);
`;
