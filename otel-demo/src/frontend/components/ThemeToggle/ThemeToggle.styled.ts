// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Added by Spanlift (2026): same switch as the Spanlift console.

import styled from 'styled-components';

export const Flag = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 9px;
  height: 36px;
  padding: 0 10px 0 11px;
  background: var(--btn2);
  border: 1px solid var(--line2);
  border-radius: 7px;
  cursor: pointer;
  font: 400 11.5px/1 var(--mono);
  letter-spacing: 0.06em;
  color: var(--muted);

  @media (max-width: 639px) {
    padding: 0 9px;
  }
`;

export const Key = styled.span`
  @media (max-width: 899px) {
    display: none;
  }
`;

export const Value = styled.span`
  color: var(--ink);
  min-width: 36px;
  text-align: left;

  @media (max-width: 899px) {
    display: none;
  }
`;

export const Switch = styled.span<{ $on: boolean }>`
  position: relative;
  width: 28px;
  height: 16px;
  border-radius: 8px;
  background: ${({ $on }) => ($on ? 'var(--good)' : 'var(--line2)')};
  transition: background 0.3s;

  i {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    transform: translateX(${({ $on }) => ($on ? '12px' : '0')});
    transition: transform 0.4s var(--ease);
  }
`;
