// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): compact pill select that fits a phone header.

import styled from 'styled-components';

export const CurrencySwitcher = styled.div`
  display: flex;
  justify-content: flex-end;
`;

export const Container = styled.div`
  display: flex;
  align-items: center;
  position: relative;
  color: ${({ theme }) => theme.colors.ink};
`;

export const SelectedConcurrency = styled.span`
  position: absolute;
  left: 13px;
  font-size: 14px;
  font-weight: 500;
  pointer-events: none;

  @media (max-width: 639px) {
    display: none;
  }
`;

export const Arrow = styled.img.attrs({
  src: '/icons/Chevron.svg',
  alt: '',
})`
  position: absolute;
  right: 12px;
  width: 9px;
  height: 9px;
  pointer-events: none;

  [data-theme='dark'] & {
    filter: invert(1);
  }
`;

export const Select = styled.select`
  -webkit-appearance: none;
  appearance: none;
  cursor: pointer;
  background: var(--btn2);
  border: 1px solid var(--line2);
  border-radius: 7px;
  height: 36px;
  width: 92px;
  padding: 0 26px 0 30px;
  font: 400 12.5px/1 var(--mono);
  letter-spacing: 0.06em;
  transition: background-color 0.15s ease;

  &:hover {
    border-color: var(--muted);
  }

  @media (max-width: 639px) {
    width: 76px;
    padding-left: 13px;
  }
`;
