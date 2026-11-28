// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): Spanlift buttons (black/white, 7px radius) with hover and disabled states.

import styled, { css } from 'styled-components';

const Button = styled.button<{ $type?: 'primary' | 'secondary' | 'link' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background-color: var(--btn);
  color: var(--btn-fg);
  border: solid 1px var(--btn);
  padding: 0 18px;
  height: 46px;
  font: 500 14.5px/1 var(--font);
  letter-spacing: -0.005em;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, transform 0.15s var(--ease);

  &:hover:not(:disabled) {
    opacity: 0.88;
  }

  &:active:not(:disabled) {
    transform: scale(0.99);
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }

  ${({ $type = 'primary' }) =>
    $type === 'secondary' &&
    css`
      background: var(--btn2);
      color: var(--btn2-fg);
      border-color: var(--line2);

      &:hover:not(:disabled) {
        opacity: 1;
        border-color: var(--muted);
      }
    `};

  ${({ $type = 'primary' }) =>
    $type === 'link' &&
    css`
      background: none;
      color: var(--ink);
      border: none;
      height: auto;
      padding: 4px 0;

      &:hover:not(:disabled) {
        opacity: 1;
        text-decoration: underline;
        text-underline-offset: 3px;
      }
    `};
`;

export default Button;
