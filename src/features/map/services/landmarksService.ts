import type { Coordinates } from '../../rides/types';

export interface MapLandmark {
  id: string;
  name: string;
  category: 'campus' | 'transit' | 'civic';
  coords: Coordinates;
  description: string;
}

/**
 * Small curated set of accurately positioned real-world landmarks
 * (real OpenStreetMap coordinates in Bengaluru) used for map orientation.
 */
export const VERIFIED_LANDMARKS: MapLandmark[] = [
  {
    id: 'lm-iisc',
    name: 'IISc Bengaluru Main Gate',
    category: 'campus',
    coords: { lat: 13.0219, lng: 77.5671 },
    description: 'Indian Institute of Science campus hub',
  },
  {
    id: 'lm-majestic',
    name: 'Kempegowda Bus Station (Majestic)',
    category: 'transit',
    coords: { lat: 12.9767, lng: 77.5713 },
    description: 'Central metro & intermodal transit hub',
  },
  {
    id: 'lm-cubbon',
    name: 'Cubbon Park',
    category: 'civic',
    coords: { lat: 12.9763, lng: 77.5929 },
    description: 'Central Bengaluru civic green zone',
  },
  {
    id: 'lm-mg-road',
    name: 'MG Road Metro Station',
    category: 'transit',
    coords: { lat: 12.9756, lng: 77.6066 },
    description: 'Namma Metro Purple Line station',
  },
  {
    id: 'lm-indiranagar',
    name: 'Indiranagar Metro Station',
    category: 'transit',
    coords: { lat: 12.9784, lng: 77.6408 },
    description: 'East Bengaluru transit interchange',
  },
];
