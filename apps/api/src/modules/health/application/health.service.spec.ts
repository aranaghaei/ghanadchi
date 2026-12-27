import { HealthService } from './health.service.js';

describe('HealthService', () => {
  let healthService: HealthService;

  beforeEach(() => {
    healthService = new HealthService();
  });

  it('should report API as healthy', () => {
    const result = healthService.getStatus();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('ghanadchi-api');
    expect(result.timestamp).toEqual(expect.any(String));
    expect(result.uptimeSeconds).toEqual(expect.any(Number));
  });
});