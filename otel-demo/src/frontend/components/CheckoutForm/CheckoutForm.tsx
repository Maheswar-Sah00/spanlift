// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): grouped sections, order-in-progress state, visible errors, month 12 label fix.

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { CypressFields } from '../../utils/enums/CypressFields';
import Input from '../Input';
import * as S from './CheckoutForm.styled';

const currentYear = new Date().getFullYear();
const yearList = Array.from(new Array(20), (v, i) => i + currentYear);

export interface IFormData {
  email: string;
  streetAddress: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
  creditCardNumber: string;
  creditCardCvv: number;
  creditCardExpirationYear: number;
  creditCardExpirationMonth: number;
}

interface IProps {
  onSubmit(formData: IFormData): Promise<void> | void;
}

const CheckoutForm = ({ onSubmit }: IProps) => {
  const [
    {
      email,
      streetAddress,
      city,
      state,
      country,
      zipCode,
      creditCardCvv,
      creditCardExpirationMonth,
      creditCardExpirationYear,
      creditCardNumber,
    },
    setFormData,
  ] = useState<IFormData>({
    email: 'someone@example.com',
    streetAddress: '1600 Amphitheatre Parkway',
    city: 'Mountain View',
    state: 'CA',
    country: 'United States',
    zipCode: "94043",
    creditCardNumber: '4432-8015-6152-0454',
    creditCardCvv: 672,
    creditCardExpirationYear: 2030,
    creditCardExpirationMonth: 1,
  });

  const [isPlacing, setIsPlacing] = useState(false);
  const [error, setError] = useState('');

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(formData => ({
      ...formData,
      [e.target.name]: e.target.value,
    }));
  }, []);

  return (
    <S.CheckoutForm
      aria-busy={isPlacing}
      onSubmit={async (event: { preventDefault: () => void; }) => {
        event.preventDefault();
        // One order per click: a second tap while the first is in flight would place two.
        if (isPlacing) return;
        setIsPlacing(true);
        setError('');
        try {
          await onSubmit({
            email,
            streetAddress,
            city,
            state,
            country,
            zipCode,
            creditCardCvv,
            creditCardExpirationMonth,
            creditCardExpirationYear,
            creditCardNumber,
          });
        } catch (e) {
          const message = (e as Error)?.message || '';
          // The API's generic failure text says little to a shopper; payment declines come with their own advice.
          setError(!message || message === 'Failed to place order.' ? 'The shop couldn’t complete checkout.' : message);
          setIsPlacing(false);
        }
      }}
    >
      <S.Title>Checkout</S.Title>
      <S.Section>Contact</S.Section>

      <Input
        label="E-mail Address"
        type="email"
        id="email"
        name="email"
        value={email}
        required
        onChange={handleChange}
      />
      <S.Section>Shipping address</S.Section>
      <Input
        label="Street Address"
        type="text"
        name="streetAddress"
        id="street_address"
        value={streetAddress}
        onChange={handleChange}
        required
      />
      <S.StateRow>
        <Input
          label="Zip Code"
          type="text"
          name="zipCode"
          id="zip_code"
          value={zipCode}
          onChange={handleChange}
          required
        />
        <Input label="City" type="text" name="city" id="city" value={city} required onChange={handleChange} />
      </S.StateRow>

      <S.StateRow>
        <Input label="State" type="text" name="state" id="state" value={state} required onChange={handleChange} />
        <Input
          label="Country"
          type="text"
          id="country"
          placeholder="Country Name"
          name="country"
          value={country}
          onChange={handleChange}
          required
        />
      </S.StateRow>

      <S.Section>Payment</S.Section>

      <Input
        type="text"
        label="Credit Card Number"
        id="credit_card_number"
        name="creditCardNumber"
        placeholder="0000-0000-0000-0000"
        value={creditCardNumber}
        onChange={handleChange}
        required
        pattern="\d{4}-\d{4}-\d{4}-\d{4}"
      />

      <S.CardRow>
        <Input
          label="Month"
          name="creditCardExpirationMonth"
          id="credit_card_expiration_month"
          value={creditCardExpirationMonth}
          onChange={handleChange}
          type="select"
        >
          <option value="1">January</option>
          <option value="2">February</option>
          <option value="3">March</option>
          <option value="4">April</option>
          <option value="5">May</option>
          <option value="6">June</option>
          <option value="7">July</option>
          <option value="8">August</option>
          <option value="9">September</option>
          <option value="10">October</option>
          <option value="11">November</option>
          <option value="12">December</option>
        </Input>
        <Input
          label="Year"
          name="creditCardExpirationYear"
          id="credit_card_expiration_year"
          value={creditCardExpirationYear}
          onChange={handleChange}
          type="select"
        >
          {yearList.map(year => (
            <option value={year} key={year}>
              {year}
            </option>
          ))}
        </Input>
        <Input
          label="CVV"
          type="password"
          id="credit_card_cvv"
          name="creditCardCvv"
          value={creditCardCvv}
          required
          pattern="\d{3}"
          onChange={handleChange}
        />
      </S.CardRow>

      {!!error && (
        <S.Error role="alert">
          <strong>Your order wasn&apos;t placed.</strong> {error} Your cart is still here.
        </S.Error>
      )}

      <S.SubmitContainer>
        <S.CartButton data-cy={CypressFields.CheckoutPlaceOrder} type="submit" disabled={isPlacing}>
          {isPlacing ? 'Placing order…' : 'Place Order'}
        </S.CartButton>
        <Link href="/">
          <S.CartButton type="button" $type="link">Continue Shopping</S.CartButton>
        </Link>
      </S.SubmitContainer>
      <S.Fine>Demo shop: no real payment is taken and nothing ships.</S.Fine>
    </S.CheckoutForm>
  );
};

export default CheckoutForm;
