// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): small hairline chip instead of a corner block.

import styled from 'styled-components';

export const Block = styled.div`
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border: 1px solid var(--line2);
  border-radius: 4px;
  font: 400 10.5px/1 var(--mono);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);

  ${({ theme }) => theme.breakpoints.desktop} {
    align-self: flex-end;
  }
`;
