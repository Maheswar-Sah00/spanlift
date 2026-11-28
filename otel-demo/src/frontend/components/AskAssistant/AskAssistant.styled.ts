// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Added by Spanlift (2026).

import styled from 'styled-components';
import { monoLabel } from '../../styles/Label';

export const NavLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--line2);
  border-radius: 7px;
  background: var(--btn2);
  color: var(--btn2-fg);
  text-decoration: none;
  font: 500 14px/1 var(--font);
  white-space: nowrap;
  transition: border-color 0.2s ease;

  &:hover {
    border-color: var(--muted);
  }
`;

export const Mark = styled.span`
  flex: none;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
`;

export const Pill = styled.a`
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px 12px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--panel);
  text-decoration: none;
  transition: border-color 0.2s ease;

  &:hover {
    border-color: var(--line2);
  }
`;

export const PillKicker = styled.span`
  display: block;
  margin-bottom: 3px;
  ${monoLabel}
  font-size: 10.5px;
`;

export const PillTitle = styled.span`
  display: block;
  font-weight: 500;
  font-size: 15px;
  color: var(--ink);
`;

export const Arrow = styled.span`
  margin-left: auto;
  font-size: 16px;
  color: var(--muted);
`;
