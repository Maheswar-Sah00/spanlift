// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): Spanlift footer; same demo notice, session id and source link.

import * as S from './Footer.styled';
import SessionGateway from '../../gateways/Session.gateway';
import { CypressFields } from '../../utils/enums/CypressFields';
import PlatformFlag from '../PlatformFlag';
import { ShopMark } from '../Header/Header';
import useClientValue from '../../utils/hooks/useClientValue';

const currentYear = new Date().getFullYear();

const { userId } = SessionGateway.getSession();

const Footer = () => {
  const sessionId = useClientValue(() => userId, '');

  return (
    <S.Footer>
      <S.Inner>
        <S.Brand>
          <S.BrandName>
            <ShopMark size={18} />
            Astronomy Shop
          </S.BrandName>
          <S.Note>The OpenTelemetry Demo store. Not an actual shop: no real orders, payments or deliveries.</S.Note>
        </S.Brand>
        <S.Meta>
          <S.Session data-cy={CypressFields.SessionId}>session-id: {sessionId}</S.Session>
          <span>
            © {currentYear} OpenTelemetry (<a href="https://github.com/open-telemetry/opentelemetry-demo">Source Code</a>)
          </span>
          <PlatformFlag />
        </S.Meta>
      </S.Inner>
    </S.Footer>
  );
};

export default Footer;
