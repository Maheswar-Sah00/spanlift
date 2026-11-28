// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): restyled form fields with a visible focus ring.

import styled, { css } from 'styled-components';

const field = css`
  width: 100%;
  height: 46px;
  padding: 0 14px;
  outline: none;
  font-size: 16px;
  font-weight: 400;
  color: var(--ink);
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.colors.paper};
  border: 1px solid ${({ theme }) => theme.colors.line2};
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.faint};
  }

  &:focus {
    border-color: ${({ theme }) => theme.colors.ink};
    box-shadow: 0 0 0 3px var(--ring);
  }

  &:user-invalid {
    border-color: ${({ theme }) => theme.colors.bad};
  }
`;

export const Input = styled.input`
  ${field}
`;

export const InputLabel = styled.label`
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: ${({ theme }) => theme.colors.ink2};
  margin: 0;
  margin-bottom: 6px;
`;

export const Select = styled.select`
  ${field}
  padding-right: 32px;
  cursor: pointer;
`;

export const InputRow = styled.div`
  position: relative;
  margin-bottom: 14px;
  min-width: 0;
`;

export const Arrow = styled.img.attrs({
  src: '/icons/Chevron.svg',
  alt: '',
})`
  position: absolute;
  right: 14px;
  width: 10px;
  height: 10px;
  bottom: 18px;
  pointer-events: none;

  [data-theme='dark'] & {
    filter: invert(1);
  }
`;
