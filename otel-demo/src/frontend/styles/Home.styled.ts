// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): centred layout, section header, category filter chips.

import styled from 'styled-components';
import { monoLabel } from './Label';

export const Container = styled.div`
  width: 100%;
  max-width: ${({ theme }) => theme.layout.maxWidth};
  margin: 0 auto;
  padding: 0 16px;

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 0 32px;
  }
`;

export const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  width: 100%;
`;

export const Content = styled.div`
  width: 100%;
  margin-top: 32px;

  ${({ theme }) => theme.breakpoints.desktop} {
    margin-top: 64px;
  }
`;

export const HotProducts = styled.div`
  margin-bottom: 24px;
  scroll-margin-top: 80px;

  ${({ theme }) => theme.breakpoints.desktop} {
    margin-bottom: 64px;
  }
`;

export const SectionHead = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
`;

export const HotProductsTitle = styled.h2`
  margin: 0;
  font-size: 30px;
  scroll-margin-top: 90px;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 40px;
  }
`;

export const Count = styled.span`
  ${monoLabel}
`;

export const Filters = styled.div`
  display: flex;
  gap: 8px;
  overflow-x: auto;
  margin: 0 -16px 20px;
  padding: 2px 16px;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  ${({ theme }) => theme.breakpoints.desktop} {
    flex-wrap: wrap;
    overflow: visible;
    margin: 0 0 28px;
    padding: 0;
  }
`;

export const Filter = styled.button`
  flex: none;
  height: 34px;
  padding: 0 13px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--muted);
  font: 500 14px/1 var(--font);
  text-transform: capitalize;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;

  &:hover {
    color: var(--ink);
    border-color: var(--line2);
  }

  &[aria-pressed='true'] {
    background: var(--sunken);
    border-color: var(--line2);
    color: var(--ink);
  }
`;

export const Loading = styled.p`
  margin: 40px 0;
  color: ${({ theme }) => theme.colors.muted};
`;

export const Home = styled.div``;
