// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): Spanlift-style hero: label, headline, two actions, photo in the gradient frame.

import Link from 'next/link';
import { useAssistantUrl } from '../AskAssistant';
import * as S from './Banner.styled';

const Banner = () => {
  const assistantUrl = useAssistantUrl();

  return (
    <S.Banner>
      <S.Inner>
        <S.TextContainer>
          <S.Eyebrow>Astronomy Shop · telescopes, binoculars, accessories</S.Eyebrow>
          <S.Title>The best telescopes to see the world closer.</S.Title>
          <S.Lead>From your first refractor to the kit that keeps it sharp.</S.Lead>
          <S.Actions>
            <Link href="#hot-products">
              <S.GoShoppingButton>Go Shopping</S.GoShoppingButton>
            </Link>
            <S.SecondaryLink href={assistantUrl || undefined}>Ask an expert →</S.SecondaryLink>
          </S.Actions>
        </S.TextContainer>
        <S.ImageContainer>
          <S.Frame>
            <S.BannerImg alt="A child looking through a telescope" />
          </S.Frame>
        </S.ImageContainer>
      </S.Inner>
    </S.Banner>
  );
};

export default Banner;
