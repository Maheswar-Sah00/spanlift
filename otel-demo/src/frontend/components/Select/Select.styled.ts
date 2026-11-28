// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): restyled select.

import styled from 'styled-components';

export const Select = styled.select`
  -webkit-appearance: none;
  appearance: none;
  height: 46px;
  width: 92px;
  padding: 0 34px 0 16px;
  border: 1px solid ${({ theme }) => theme.colors.line2};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.colors.paper};
  font: 400 14px/1 var(--mono);
  color: var(--ink);
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.ink};
  }

  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.ink};
    box-shadow: 0 0 0 3px var(--ring);
  }
`;

export const SelectContainer = styled.div`
  position: relative;
  width: min-content;
`;

export const Arrow = styled.img.attrs({
  src: '/icons/Chevron.svg',
  alt: '',
})`
  position: absolute;
  right: 14px;
  top: 50%;
  width: 10px;
  height: 10px;
  transform: translateY(-50%);
  pointer-events: none;

  [data-theme='dark'] & {
    filter: invert(1);
  }
`;
