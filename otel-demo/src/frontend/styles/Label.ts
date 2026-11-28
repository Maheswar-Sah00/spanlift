// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Added by Spanlift (2026): the Spanlift label (Geist Mono, uppercase, wide tracking).

import { css } from 'styled-components';

export const monoLabel = css`
  font: 400 11.5px/1.3 var(--mono);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
`;
