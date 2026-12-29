import { createHash, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LeadStatus,
  PaymentMethod,
  PaymentStatus,
  RegistrationPaymentStatus,
  RegistrationStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export interface PayHereCheckoutPayload {
  checkoutUrl: string;
  sandbox: boolean;
  fields: Record<string, string>;
}

export interface PayHereNotifyBody {
  merchant_id?: string;
  order_id?: string;
  payment_id?: string;
  payhere_amount?: string;
  payhere_currency?: string;
  status_code?: string;
  md5sig?: string;
  [key: string]: string | undefined;
}

export function md5Upper(input: string): string {
  return createHash('md5').update(input, 'utf8').digest('hex').toUpperCase();
}

export function formatAmountForPayHere(amountCents: number): string {
  return (amountCents / 100).toFixed(2);
}

export function computePayHereCheckoutHash(params: {
  merchantId: string;
  orderId: string;
  amountFormatted: string;
  currency: string;
  merchantSecret: string;
}): string {
  const secretHash = md5Upper(params.merchantSecret);
  return md5Upper(
    `${params.merchantId}${params.orderId}${params.amountFormatted}${params.currency}${secretHash}`,
  );
}

export function computePayHereNotifySignature(params: {
  merchantId: string;
  orderId: string;
  payhereAmount: string;
  payhereCurrency: string;
  statusCode: string;
  merchantSecret: string;
}): string {
  const secretHash = md5Upper(params.merchantSecret);
  return md5Upper(
    `${params.merchantId}${params.orderId}${params.payhereAmount}${params.payhereCurrency}${params.statusCode}${secretHash}`,
  );
}

@Injectable()
export class PayHereService {
  private readonly logger = new Logger(PayHereService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  private getCredentials(): {
    merchantId: string;
    merchantSecret: string;
    sandbox: boolean;
  } {
    const merchantId = this.config.get<string>('PAYHERE_MERCHANT_ID')?.trim();
    const merchantSecret = this.config
      .get<string>('PAYHERE_MERCHANT_SECRET')
      ?.trim();
    if (!merchantId || !merchantSecret) {
      throw new BadRequestException(
        'PayHere online payments are not configured yet. Please use Bank Transfer.',
      );
    }
    const rawSandbox = this.config.get<boolean | string>(
      'PAYHERE_SANDBOX',
      true,
    );
    const sandbox = rawSandbox === true || rawSandbox === 'true';
    return { merchantId, merchantSecret, sandbox };
  }

  async initiateCheckout(
    referenceCode: string,
  ): Promise<PayHereCheckoutPayload> {
    const { merchantId, merchantSecret, sandbox } = this.getCredentials();

    const reg = await this.prisma.registration.findFirst({
      where: { referenceCode, deletedAt: null },
      include: {
        package: { select: { name: true } },
        ceremony: { select: { name: true } },
      },
    });
    if (!reg) throw new NotFoundException('Registration not found');

    if (
      reg.paymentStatus === RegistrationPaymentStatus.PAID_ONLINE ||
      reg.paymentStatus === RegistrationPaymentStatus.VERIFIED
    ) {
      throw new BadRequestException('This registration is already paid');
    }

    const orderId = `${reg.referenceCode}-${Date.now().toString(36).toUpperCase()}`;
    const amountFormatted = formatAmountForPayHere(reg.packagePriceCents);
    const currency = reg.currency || 'LKR';

    await this.prisma.payment.create({
      data: {
        registrationId: reg.id,
        method: PaymentMethod.PAYHERE,
        amountCents: reg.packagePriceCents,
        currency,
        status: PaymentStatus.INITIATED,
        gatewayOrderId: orderId,
      },
    });

    const hash = computePayHereCheckoutHash({
      merchantId,
      orderId,
      amountFormatted,
      currency,
      merchantSecret,
    });

    const webUrl = this.config
      .get<string>('APP_WEB_URL', 'http://localhost:3000')
      .replace(/\/+$/, '');
    const apiPublicUrl = this.config
      .get<string>('API_PUBLIC_URL', 'http://localhost:9000')
      .replace(/\/+$/, '');
    const notifyUrl =
      this.config.get<string>('PAYHERE_NOTIFY_URL')?.trim() ||
      `${apiPublicUrl}/v1/public/payments/payhere/notify`;

    const nameParts = reg.fullName.trim().split(/\s+/);
    const firstName = nameParts[0] || reg.fullName;
    const lastName = nameParts.slice(1).join(' ') || '-';

    return {
      checkoutUrl: sandbox
        ? 'https://sandbox.payhere.lk/pay/checkout'
        : 'https://www.payhere.lk/pay/checkout',
      sandbox,
      fields: {
        merchant_id: merchantId,
        return_url: `${webUrl}/track/${encodeURIComponent(reg.referenceCode)}?payment=return`,
        cancel_url: `${webUrl}/track/${encodeURIComponent(reg.referenceCode)}?payment=cancel`,
        notify_url: notifyUrl,
        order_id: orderId,
        items: `${reg.ceremony.name} - ${reg.package.name}`,
        currency,
        amount: amountFormatted,
        first_name: firstName,
        last_name: lastName,
        email: reg.email || 'no-reply@rbea.lk',
        phone: reg.phone,
        address: reg.address,
        city: reg.city || 'Colombo',
        country: 'Sri Lanka',
        hash,
      },
    };
  }

  async handleNotify(body: PayHereNotifyBody): Promise<{ ok: true }> {
    const { merchantId, merchantSecret } = this.getCredentials();

    const {
      merchant_id,
      order_id,
      payment_id,
      payhere_amount,
      payhere_currency,
      status_code,
      md5sig,
    } = body;

    if (
      !merchant_id ||
      !order_id ||
      !payhere_amount ||
      !payhere_currency ||
      !status_code ||
      !md5sig
    ) {
      throw new BadRequestException('Missing required PayHere webhook fields');
    }

    if (merchant_id !== merchantId) {
      throw new UnauthorizedException('Merchant ID mismatch');
    }

    const expectedSig = computePayHereNotifySignature({
      merchantId,
      orderId: order_id,
      payhereAmount: payhere_amount,
      payhereCurrency: payhere_currency,
      statusCode: status_code,
      merchantSecret,
    });

    const received = Buffer.from(md5sig.toUpperCase(), 'utf8');
    const expected = Buffer.from(expectedSig, 'utf8');
    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      this.logger.warn(
        `Invalid PayHere webhook signature for order_id=${order_id}`,
      );
      throw new UnauthorizedException('Invalid PayHere signature');
    }

    const payment = await this.prisma.payment.findUnique({
      where: { gatewayOrderId: order_id },
      include: { registration: true },
    });
    if (!payment) {
      throw new NotFoundException(`Unknown PayHere order_id ${order_id}`);
    }

    const expectedAmount = formatAmountForPayHere(payment.amountCents);
    if (
      Number(payhere_amount).toFixed(2) !== expectedAmount ||
      payhere_currency.toUpperCase() !== payment.currency.toUpperCase()
    ) {
      this.logger.warn(
        `PayHere amount/currency mismatch for order=${order_id}: expected ${expectedAmount} ${payment.currency}, got ${payhere_amount} ${payhere_currency}`,
      );
      throw new BadRequestException('Amount or currency mismatch');
    }

    // Idempotent replay protection: if already succeeded, acknowledge cleanly.
    if (payment.status === PaymentStatus.SUCCEEDED && status_code === '2') {
      return { ok: true };
    }

    const nextPaymentStatus = this.mapPayHereStatus(status_code);

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: nextPaymentStatus,
          gatewayPaymentId: payment_id ?? payment.gatewayPaymentId,
          gatewayStatusCode: status_code,
          gatewayPayload: body as object,
        },
      });

      if (nextPaymentStatus === PaymentStatus.SUCCEEDED) {
        await tx.registration.update({
          where: { id: payment.registrationId },
          data: {
            paymentMethod: PaymentMethod.PAYHERE,
            paymentStatus: RegistrationPaymentStatus.PAID_ONLINE,
            registrationStatus: RegistrationStatus.CONFIRMED,
          },
        });
        if (payment.registration.leadId) {
          await tx.lead.update({
            where: { id: payment.registration.leadId },
            data: { status: LeadStatus.PAID },
          });
        }
      } else if (nextPaymentStatus === PaymentStatus.REJECTED) {
        await tx.registration.update({
          where: { id: payment.registrationId },
          data: { paymentStatus: RegistrationPaymentStatus.REFUNDED },
        });
      }
    });

    await this.audit.record({
      action: 'payments.payhere.notify',
      entity: 'Payment',
      entityId: payment.id,
      meta: { orderId: order_id, statusCode: status_code, nextPaymentStatus },
    });

    return { ok: true };
  }

  private mapPayHereStatus(statusCode: string): PaymentStatus {
    switch (statusCode) {
      case '2':
        return PaymentStatus.SUCCEEDED;
      case '0':
        return PaymentStatus.INITIATED;
      case '-1':
        return PaymentStatus.CANCELLED;
      case '-2':
        return PaymentStatus.FAILED;
      case '-3':
        return PaymentStatus.REJECTED;
      default:
        return PaymentStatus.FAILED;
    }
  }
}
