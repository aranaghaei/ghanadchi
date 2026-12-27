import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CancelOrderController } from './cancel-order.controller.js';

const organization = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  role: 'BUYER',
};
const request = { auth: { user: { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' } } };
const orderId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('CancelOrderController', () => {
  it('blocks roles that cannot cancel buyer orders before calling the service', async () => {
    const cancel = { execute: vi.fn() };
    const controller = new CancelOrderController(cancel as never);
    await expect(controller.cancel(orderId, { ...organization, role: 'SELLER' } as never, request as never, { reason: 'requested' }))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(cancel.execute).not.toHaveBeenCalled();
  });

  it('requires a string cancellation reason', async () => {
    const cancel = { execute: vi.fn() };
    const controller = new CancelOrderController(cancel as never);
    await expect(controller.cancel(orderId, organization as never, request as never, { reason: 123 }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(cancel.execute).not.toHaveBeenCalled();
  });

  it('passes server-derived organization and actor IDs to the cancellation service', async () => {
    const cancel = { execute: vi.fn().mockResolvedValue({ id: orderId, status: 'CANCELLED' }) };
    const controller = new CancelOrderController(cancel as never);
    await controller.cancel(orderId, organization as never, request as never, { reason: 'requested' });
    expect(cancel.execute).toHaveBeenCalledWith({
      orderId,
      buyerOrganizationId: organization.id,
      actorUserId: request.auth.user.id,
      reason: 'requested',
    });
  });
});
