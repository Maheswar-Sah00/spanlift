// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): sticky, compact header in the Spanlift design that fits a phone.

import Link from 'next/link';
import styled from 'styled-components';

export const Header = styled.header`
  position: sticky;
  top: 0;
  z-index: 50;
  /* Solid on purpose: a backdrop-filter would trap the phone cart sheet (position: fixed) inside the header. */
  background: var(--bg);
  border-bottom: 1px solid var(--line);
  transition: background-color 0.3s ease;
`;

export const NavBar = styled.nav`
  height: 60px;

  ${({ theme }) => theme.breakpoints.desktop} {
    height: 64px;
  }
`;

export const Container = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  max-width: ${({ theme }) => theme.layout.maxWidth};
  height: 100%;
  margin: 0 auto;
  padding: 0 14px;

  ${({ theme }) => theme.breakpoints.desktop} {
    gap: 10px;
    padding: 0 32px;
  }
`;

export const NavBarBrand = styled(Link)`
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  margin-right: auto;
  color: var(--ink);
  text-decoration: none;
`;

export const BrandText = styled.span`
  font-weight: 500;
  font-size: 17px;
  letter-spacing: -0.03em;
  white-space: nowrap;

  @media (max-width: 359px) {
    display: none;
  }
`;

export const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;

  ${({ theme }) => theme.breakpoints.desktop} {
    gap: 8px;
  }
`;

export const AssistantSlot = styled.div`
  display: flex;

  @media (max-width: 479px) {
    display: none;
  }
`;
