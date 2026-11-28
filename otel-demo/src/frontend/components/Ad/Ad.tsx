// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): readable deal card instead of white text on yellow.

import { CypressFields } from '../../utils/enums/CypressFields';
import { useAd } from '../../providers/Ad.provider';
import * as S from './Ad.styled';

const Ad = () => {
  const { adList } = useAd();
  // eslint-disable-next-line react-hooks/purity -- a different ad on every render is intended
  const { text, redirectUrl } = adList[Math.floor(Math.random() * adList.length)] || { text: '', redirectUrl: '' };

  if (!text) {
    return <S.Ad data-cy={CypressFields.Ad} $empty />;
  }

  return (
    <S.Ad data-cy={CypressFields.Ad}>
      <S.Link href={redirectUrl}>
        <S.Tag>Deal</S.Tag>
        <S.Text>{text}</S.Text>
        <S.Arrow aria-hidden="true">→</S.Arrow>
      </S.Link>
    </S.Ad>
  );
};

export default Ad;
