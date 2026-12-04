import { describe, expect, it } from 'vitest';
import { calculateEstimatedCo2AndCoins, EMISSIONS_ASSUMPTIONS } from './co2Calculator';

describe('Member 3 CO2 & Reward Calculator', () => {
  it('computes higher CO2 savings for EV shared rides than petrol rides', () => {
    const ev = calculateEstimatedCo2AndCoins({
      distanceMeters: 10000,
      vehicleType: 'ev',
      passengerCount: 2,
      routeEfficiencyBonus: true,
    });
    const petrol = calculateEstimatedCo2AndCoins({
      distanceMeters: 10000,
      vehicleType: 'petrol',
      passengerCount: 2,
      routeEfficiencyBonus: false,
    });

    expect(ev.distanceKm).toBe(10);
    expect(ev.co2SavedKg).toBeCloseTo(10 * 2 * EMISSIONS_ASSUMPTIONS.displacedSavingsPerPassengerKm.ev, 3);
    expect(ev.co2SavedKg).toBeGreaterThan(petrol.co2SavedKg);
    expect(ev.driverDemoCoins).toBe(30 + 20 + 40 + 15);
  });
});
