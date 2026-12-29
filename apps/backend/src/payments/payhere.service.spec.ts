import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import {
  PayHereService,
  computePayHereCheckoutHash,
  computePayHereNotifySignature,
  formatAmountForPayHere,
} from './payhere.service';

describe('PayHereService', () => {
  const merchantId = '1211149';
  const merchantSecret = 'test-merchant-secret-value';

  let prisma: any;
  let config: any;
  let audit: any;
  let service: PayHereService;

  beforeEach(() => {
    prisma = {
      payment: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      registration: {
        update: jest.fn(),
      },
      lead: {
        update: jest.fn(),
      },
      $transaction: jest.fn(async (fn: any) => fn(prisma)),
    };
    config = {
      get: jest.fn((key: string, fallback?: any) => {
        if (key === 'PAYHERE_MERCHANT_ID') return merchantId;
        if (key === 'PAYHERE_MERCHANT_SECRET') return merchantSecret;
        if (key === 'PAYHERE_SANDBOX') return true;
        return fallback;
      }),
    };
    audit = { record: jest.fn(async () => undefined) };
    service = new PayHereService(prisma, config, audit);
  });

  it('formats cents to 2-decimal LKR strings', () => {
    expect(formatAmountForPayHere(2500000)).toBe('25000.00');
    expect(formatAmountForPayHere(4500050)).toBe('45000.50');
  });

  it('computes deterministic uppercase MD5 checkout hashes', () => {
    const hash = computePayHereCheckoutHash({
      merchantId,
      orderId: 'RBEA-2026-0001-ABC',
      amountFormatted: '45000.00',
      currency: 'LKR',
      merchantSecret,
    });
    expect(hash).toMatch(/^[A-F0-9]{32}$/);
  });

  it('rejects a webhook with a tampered md5sig', async () => {
    await expect(
      service.handleNotify({
        merchant_id: merchantId,
        order_id: 'RBEA-2026-0001-ABC',
        payhere_amount: '45000.00',
        payhere_currency: 'LKR',
        status_code: '2',
        md5sig: '00000000000000000000000000000000',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('verifies a valid webhook and marks payment, registration, and lead as paid', async () => {
    const orderId = 'RBEA-2026-0001-ABC';
    const sig = computePayHereNotifySignature({
      merchantId,
      orderId,
      payhereAmount: '45000.00',
      payhereCurrency: 'LKR',
      statusCode: '2',
      merchantSecret,
    });

    prisma.payment.findUnique.mockResolvedValue({
      id: 'pay_1',
      registrationId: 'reg_1',
      amountCents: 4500000,
      currency: 'LKR',
      status: PaymentStatus.INITIATED,
      registration: { id: 'reg_1', leadId: 'lead_1' },
    });

    const res = await service.handleNotify({
      merchant_id: merchantId,
      order_id: orderId,
      payment_id: 'PH_999',
      payhere_amount: '45000.00',
      payhere_currency: 'LKR',
      status_code: '2',
      md5sig: sig,
    });

    expect(res).toEqual({ ok: true });
    expect(prisma.payment.update).toHaveBeenCalled();
    expect(prisma.registration.update).toHaveBeenCalled();
    expect(prisma.lead.update).toHaveBeenCalledWith({
      where: { id: 'lead_1' },
      data: { status: 'PAID' },
    });
  });

  it('rejects a webhook whose amount does not match the registration price', async () => {
    const orderId = 'RBEA-2026-0001-ABC';
    const sig = computePayHereNotifySignature({
      merchantId,
      orderId,
      payhereAmount: '100.00',
      payhereCurrency: 'LKR',
      statusCode: '2',
      merchantSecret,
    });

    prisma.payment.findUnique.mockResolvedValue({
      id: 'pay_1',
      registrationId: 'reg_1',
      amountCents: 4500000,
      currency: 'LKR',
      status: PaymentStatus.INITIATED,
      registration: { id: 'reg_1', leadId: null },
    });

    await expect(
      service.handleNotify({
        merchant_id: merchantId,
        order_id: orderId,
        payhere_amount: '100.00',
        payhere_currency: 'LKR',
        status_code: '2',
        md5sig: sig,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
