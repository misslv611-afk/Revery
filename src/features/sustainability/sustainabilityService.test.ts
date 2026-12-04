import { describe, expect, it } from 'vitest';
import { applyPreviewRideReward, type PreviewSustainabilityState } from './sustainabilityService';

function makeEmptyState(): PreviewSustainabilityState {
  return {
    wallets: {},
    transactions: [],
    redemptions: [],
    userAchievements: [],
    friendships: [],
    avatarLoadouts: {},
    inventory: [],
    placements: {},
    plantingLedger: [],
    claimedChallenges: {},
    userStats: {},
  };
}

describe('Member 3 Reward Engine Duplicate Safeguards', () => {
  it('awards driver and passenger coins once and prevents duplicate rewards for the same ride', () => {
    const state = makeEmptyState();

    const first = applyPreviewRideReward(state, {
      rideId: 'ride-100',
      driverId: 'driver-a',
      passengerIds: ['pax-1', 'pax-2'],
      distanceMeters: 10000,
      vehicleType: 'ev',
      passengerCount: 2,
    });

    expect(first.duplicatePrevented).toBe(false);
    expect(first.driverCoinsAwarded).toBeGreaterThan(0);
    expect(first.co2SavedKg).toBeCloseTo(2.9, 2);
    expect(first.nextState.wallets['driver-a'].balance).toBe(180 + first.driverCoinsAwarded);
    expect(first.nextState.wallets['pax-1'].balance).toBeGreaterThan(180);

    const second = applyPreviewRideReward(first.nextState, {
      rideId: 'ride-100',
      driverId: 'driver-a',
      passengerIds: ['pax-1', 'pax-2'],
      distanceMeters: 10000,
      vehicleType: 'ev',
      passengerCount: 2,
    });

    expect(second.duplicatePrevented).toBe(true);
    expect(second.driverCoinsAwarded).toBe(0);
    expect(second.nextState.wallets['driver-a'].balance).toBe(180 + first.driverCoinsAwarded);
  });
});
