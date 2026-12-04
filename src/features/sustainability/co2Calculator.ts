import type { VehicleType } from './types';

/**
 * Disclosed emissions assumptions (hackathon reference baselines):
 * - Average displaced single-occupancy passenger car: 0.175 kg CO2/km (175 g/km)
 * - Tailpipe / grid-adjusted per-vehicle occupancy emissions:
 *   - EV (grid-charged): 0.030 kg CO2/km (saves 0.145 kg/km per displaced car)
 *   - Hybrid: 0.065 kg CO2/km (saves 0.110 kg/km per displaced car)
 *   - Diesel shared ride: 0.080 kg CO2/km marginal share (saves 0.095 kg/km)
 *   - Petrol shared ride: 0.090 kg CO2/km marginal share (saves 0.085 kg/km)
 */
export const EMISSIONS_ASSUMPTIONS = {
  baselineSoloCarKgPerKm: 0.175,
  vehicleEmissionKgPerKm: {
    ev: 0.03,
    hybrid: 0.065,
    diesel: 0.08,
    petrol: 0.09,
  } satisfies Record<VehicleType, number>,
  displacedSavingsPerPassengerKm: {
    ev: 0.145,
    hybrid: 0.11,
    diesel: 0.095,
    petrol: 0.085,
  } satisfies Record<VehicleType, number>,
} as const;

export interface Co2EstimateInput {
  distanceMeters: number | null | undefined;
  vehicleType?: VehicleType;
  passengerCount: number;
  routeEfficiencyBonus?: boolean;
}

export interface Co2EstimateResult {
  distanceKm: number;
  vehicleType: VehicleType;
  passengerCount: number;
  co2SavedKg: number;
  driverDemoCoins: number;
  passengerDemoCoins: number;
  assumptionsNote: string;
}

export const REWARD_RATES = {
  driverBaseCoins: 30,
  driverCoinsPerKm: 2,
  driverMaxDistanceCoins: 60,
  sharedPassengerBonusCoins: 20,
  efficiencyBonusCoins: 15,
  passengerBaseCoins: 25,
  passengerCoinsPerKm: 1.5,
  passengerMaxDistanceCoins: 45,
} as const;

export function calculateEstimatedCo2AndCoins(input: Co2EstimateInput): Co2EstimateResult {
  const distanceKm = Math.max(0.5, (input.distanceMeters ?? 5000) / 1000);
  const vehicleType: VehicleType = input.vehicleType ?? 'ev';
  const passengers = Math.max(1, Math.round(input.passengerCount || 1));

  const factor = EMISSIONS_ASSUMPTIONS.displacedSavingsPerPassengerKm[vehicleType];
  const co2SavedKg = Number((distanceKm * passengers * factor).toFixed(3));

  const distanceDriverCoins = Math.min(
    REWARD_RATES.driverMaxDistanceCoins,
    Math.round(distanceKm * REWARD_RATES.driverCoinsPerKm)
  );
  const sharedBonus = passengers * REWARD_RATES.sharedPassengerBonusCoins;
  const effBonus = input.routeEfficiencyBonus ? REWARD_RATES.efficiencyBonusCoins : 0;
  const driverDemoCoins = REWARD_RATES.driverBaseCoins + distanceDriverCoins + sharedBonus + effBonus;

  const distancePaxCoins = Math.min(
    REWARD_RATES.passengerMaxDistanceCoins,
    Math.round(distanceKm * REWARD_RATES.passengerCoinsPerKm)
  );
  const passengerDemoCoins = REWARD_RATES.passengerBaseCoins + distancePaxCoins;

  return {
    distanceKm: Number(distanceKm.toFixed(2)),
    vehicleType,
    passengerCount: passengers,
    co2SavedKg,
    driverDemoCoins,
    passengerDemoCoins,
    assumptionsNote: `Assumes ${EMISSIONS_ASSUMPTIONS.baselineSoloCarKgPerKm * 1000} g/km solo-car baseline vs ${EMISSIONS_ASSUMPTIONS.vehicleEmissionKgPerKm[vehicleType] * 1000} g/km (${vehicleType.toUpperCase()}) across ${passengers} shared rider(s).`,
  };
}
