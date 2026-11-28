// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): Spanlift-style hero; short photo on phones so products show sooner.

import styled from 'styled-components';
import Button from '../Button';
import { monoLabel } from '../../styles/Label';

export const Banner = styled.section`
  border-bottom: 1px solid var(--line);
`;

export const Inner = styled.div`
  display: flex;
  flex-direction: column;
  gap: 26px;
  max-width: ${({ theme }) => theme.layout.maxWidth};
  margin: 0 auto;
  padding: 28px 16px 32px;

  ${({ theme }) => theme.breakpoints.desktop} {
    flex-direction: row;
    align-items: center;
    gap: 56px;
    padding: 72px 32px 80px;
  }
`;

export const Frame = styled.div`
  padding: 10px;
  border-radius: 14px;
  background: var(--frame);

  ${({ theme }) => theme.breakpoints.desktop} {
    padding: 14px;
    border-radius: 18px;
  }
`;

export const BannerImg = styled.img.attrs({
  src: '/images/Banner.png',
})`
  display: block;
  width: 100%;
  height: 190px;
  object-fit: cover;
  object-position: 60% 35%;
  border-radius: 8px;

  ${({ theme }) => theme.breakpoints.desktop} {
    height: 400px;
    border-radius: 10px;
  }
`;

export const ImageContainer = styled.div`
  ${({ theme }) => theme.breakpoints.desktop} {
    flex: 1 1 52%;
    min-width: 0;
  }
`;

export const TextContainer = styled.div`
  animation: rise 0.5s var(--ease) both;

  ${({ theme }) => theme.breakpoints.desktop} {
    flex: 1 1 48%;
  }
`;

export const Eyebrow = styled.p`
  margin: 0 0 18px;
  ${monoLabel}
`;

export const Title = styled.h1`
  margin: 0;
  font-size: 38px;
  line-height: 1.04;
  letter-spacing: -0.045em;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 60px;
  }
`;

export const Lead = styled.p`
  margin: 16px 0 26px;
  font-size: 16px;
  color: var(--muted);
  max-width: 420px;

  ${({ theme }) => theme.breakpoints.desktop} {
    font-size: 18px;
    margin: 20px 0 32px;
  }
`;

export const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;

  > a:first-child {
    display: block;
  }
`;

export const GoShoppingButton = styled(Button)``;

export const SecondaryLink = styled.a`
  display: inline-flex;
  align-items: center;
  height: 46px;
  padding: 0 18px;
  border: 1px solid var(--line2);
  border-radius: 7px;
  background: var(--btn2);
  color: var(--btn2-fg);
  font: 500 14.5px/1 var(--font);
  text-decoration: none;
  white-space: nowrap;
  transition: border-color 0.2s ease;

  &:hover {
    border-color: var(--muted);
  }
`;
