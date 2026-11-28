// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): hairline footer in the Spanlift design.

import styled from 'styled-components';
import { monoLabel } from '../../styles/Label';

export const Footer = styled.footer`
  margin-top: 56px;
  border-top: 1px solid var(--line);
  background: var(--bg);
  color: var(--muted);
`;

export const Inner = styled.div`
  display: flex;
  flex-direction: column;
  gap: 22px;
  max-width: ${({ theme }) => theme.layout.maxWidth};
  margin: 0 auto;
  padding: 32px 20px;
  padding-bottom: max(32px, env(safe-area-inset-bottom));

  ${({ theme }) => theme.breakpoints.desktop} {
    flex-direction: row;
    justify-content: space-between;
    align-items: flex-end;
    padding: 40px 32px;
  }
`;

export const Brand = styled.div`
  max-width: 440px;
`;

export const BrandName = styled.p`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 500;
  letter-spacing: -0.03em;
  color: var(--ink);
`;

export const Note = styled.p`
  margin: 0;
  font-size: 13.5px;
  line-height: 1.55;
`;

export const Meta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  ${monoLabel}
  font-size: 10.5px;

  ${({ theme }) => theme.breakpoints.desktop} {
    align-items: flex-end;
    text-align: right;
  }

  a {
    color: var(--ink);
  }
`;

export const Session = styled.span`
  overflow-wrap: anywhere;
`;
