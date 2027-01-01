import { describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { BuyerFinanceController } from './buyer-finance.controller.js';

const ORG = { id: '00000000-0000-4000-8000-000000000010', name: 'خریدار', role: 'OWNER' };
const ORDER_ID = '00000000-0000-4000-8000-000000000099';

function makeController() {
  const prisma = {
    order: { findFirst: vi.fn(), findMany: vi.fn() },
    paymentIntent: { findMany: vi.fn() },
  };
  const controller = new BuyerFinanceController(prisma as never);
  return { controller, prisma };
}

describe('BuyerFinanceController tenant isolation', () => {
  it('only loads an invoice scoped to the authenticated organization', async () => {
    const { controller, prisma } = makeController();
    prisma.order.findFirst.mockResolvedValue(null);

    await expect(controller.invoice(ORDER_ID, ORG)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.order.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: ORDER_ID, buyerOrganizationId: ORG.id } }),
    );
  });

  it('returns invoice totals and payment information for the owner organization', async () => {
    const { controller, prisma } = makeController();
    prisma.order.findFirst.mockResolvedValue({
      id: ORDER_ID,
      orderNumber: 'GN-20270101-ABC',
      status: 'CONFIRMED',
      currency: 'IRR',
      subtotalAmount: 100000n,
      discountAmount: 0n,
      shippingAmount: 5000n,
      taxAmount: 0n,
      totalAmount: 105000n,
      placedAt: new Date('2027-01-01T10:00:00Z'),
      confirmedAt: null,
      shippingAddressSnapshot: { city: 'تهران' },
      billingAddressSnapshot: null,
      buyerOrganization: { id: ORG.id, name: 'خریدار', legalName: null, nationalId: null, registrationNo: null, economicCode: null, email: null, phone: null },
      paymentIntent: {
        id: 'pi-1',
        status: 'SUCCEEDED',
        amountRials: 105000n,
        currency: 'IRR',
        succeededAt: new Date('2027-01-01T10:05:00Z'),
        attempts: [
          { status: 'SUCCEEDED', provider: 'ZARINPAL', providerReferenceId: 'REF-1', verifiedAt: new Date(), failureCode: null },
        ],
      },
      sellerOrders: [],
    });

    const result = await controller.invoice(ORDER_ID, ORG);

    expect(result.invoiceNumber).toBe('INV-GN-20270101-ABC');
    expect(result.payment).toMatchObject({ status: 'SUCCEEDED', reference: 'REF-1', amountRials: '105000' });
    expect(result.totals.totalRials).toBe('105000');
  });

  it('scopes payment listing to orders of the authenticated organization', async () => {
    const { controller, prisma } = makeController();
    prisma.paymentIntent.findMany.mockResolvedValue([
      {
        id: 'pi-1',
        status: 'SUCCEEDED',
        amountRials: 100000n,
        currency: 'IRR',
        succeededAt: new Date(),
        createdAt: new Date(),
        order: { id: ORDER_ID, orderNumber: 'GN-1', status: 'CONFIRMED', placedAt: new Date() },
        attempts: [],
      },
      {
        id: 'pi-2',
        status: 'PENDING',
        amountRials: 50000n,
        currency: 'IRR',
        succeededAt: null,
        createdAt: new Date(),
        order: { id: ORDER_ID, orderNumber: 'GN-2', status: 'PENDING_CONFIRMATION', placedAt: new Date() },
        attempts: [],
      },
    ]);

    const result = await controller.payments(ORG);

    expect(prisma.paymentIntent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { order: { buyerOrganizationId: ORG.id } } }),
    );
    expect(result.summary).toMatchObject({ total: 2, successful: 1, failed: 0, pending: 1, paidAmountRials: '100000' });
  });
});
