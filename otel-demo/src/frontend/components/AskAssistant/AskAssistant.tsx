// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Added by Spanlift (2026): links the storefront to the shop's AI product assistant (shop/assistant in the Spanlift repo).

import useClientValue from '../../utils/hooks/useClientValue';
import { useTheme, withTheme } from '../ThemeToggle';
import * as S from './AskAssistant.styled';

// The assistant runs next to the shop. Set ASSISTANT_URL on the frontend to point elsewhere;
// otherwise it is this host on port 7088 (the port Spanlift's compose override publishes).
// The link carries ?theme= so the assistant opens in the shop's theme.
export const useAssistantUrl = (productId?: string) => {
  const theme = useTheme();
  const base = useClientValue(() => {
    const configured = window.ENV?.NEXT_PUBLIC_ASSISTANT_URL || '';
    return (configured || `${window.location.protocol}//${window.location.hostname}:7088`).replace(/\/$/, '');
  }, '');
  if (!base) return '';
  return withTheme(productId ? `${base}/?product=${encodeURIComponent(productId)}` : `${base}/`, theme);
};

export const AssistantMark = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3.5l1.7 4.6 4.8 1.9-4.8 1.9L12 16.5l-1.7-4.6L5.5 10l4.8-1.9z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor" />
  </svg>
);

interface IProps {
  productId?: string;
  label?: string;
  variant?: 'pill' | 'nav';
}

const AskAssistant = ({ productId, label = 'Ask about this product', variant = 'pill' }: IProps) => {
  const href = useAssistantUrl(productId);

  if (variant === 'nav') {
    return (
      <S.NavLink href={href || undefined} title="Ask the shop assistant">
        <AssistantMark />
        <span>Ask an expert</span>
      </S.NavLink>
    );
  }

  return (
    <S.Pill href={href || undefined}>
      <S.Mark>
        <AssistantMark size={18} />
      </S.Mark>
      <span>
        <S.PillKicker>AI assistant</S.PillKicker>
        <S.PillTitle>{label}</S.PillTitle>
      </span>
      <S.Arrow aria-hidden="true">→</S.Arrow>
    </S.Pill>
  );
};

export default AskAssistant;
