import { RecurringShipHistory, VesselCategory } from '../types/game';

export interface VesselGuideEntry {
  category: VesselCategory;
  title: string;
  profileNote: string;
  features: string[];
  guidanceNote: string;
}

export const SHIP_IDENTIFICATION_GUIDE: VesselGuideEntry[] = [
  {
    category: 'fishing',
    title: 'Coastal Fishing Boat',
    profileNote: 'Small timber or steel trawler with low freeboard and single aft wheelhouse.',
    features: [
      'Tall mast derrick & rigging lines forward or midship',
      'Slow cruising speed; agile turning radius near shoals',
      'Frequently operates near shallow rocks in poor weather',
    ],
    guidanceNote:
      'Vessel class never dictates the command alone — check heading, reefs, and daily orders.',
  },
  {
    category: 'cargo',
    title: 'Cargo / Merchant Vessel',
    profileNote: 'Long hull with raised bow, central cargo holds, and tall aft bridge superstructure.',
    features: [
      'Heavy inertia: requires early SLW or STP signals before hazards',
      'Wide turning arc when given LFT, RGT, or TRN',
      'Often requests clearance before crossing main shipping lanes',
    ],
    guidanceNote:
      'Account for stopping distance in rough seas and narrow channels.',
  },
  {
    category: 'naval',
    title: 'Naval Patrol Vessel',
    profileNote: 'Low grey-blue hull with angular bridge, radar mast, and twin deck fittings.',
    features: [
      'High cruising speed; crisp course changes',
      'Carries bright masthead signal lamp visible through rain',
      'Operates on strict government watch priorities',
    ],
    guidanceNote:
      'Verify priority notes on the government fax before clearing lanes.',
  },
  {
    category: 'submarine',
    title: 'Surfaced Submarine',
    profileNote: 'Very low dark hull profile with central conning tower and minimal deck silhouette.',
    features: [
      'Barely sits above wave crests; easily obscured in fog or rough swell',
      'Single amber/white conning light when running surfaced',
      'Requires unambiguous direction away from reef shelves',
    ],
    guidanceNote:
      'Watch waterlines closely during fog or night shifts.',
  },
  {
    category: 'rescue',
    title: 'Coastal Rescue Cutter',
    profileNote: 'Sturdy high-bow utility hull with forward cabin and searchlight mast.',
    features: [
      'Responds to distress traffic and coastal emergencies',
      'High-visibility deck beacon in storm conditions',
      'Reliable manoeuvrability in heavy swell',
    ],
    guidanceNote:
      'Coordinate SOS distress traffic cleanly so lanes stay unobstructed.',
  },
];

export const INITIAL_RECURRING_HISTORIES: Record<string, RecurringShipHistory> = {
  rec_kestrel: {
    shipId: 'rec_kestrel',
    name: 'F/V Kestrel',
    encountersCount: 0,
    lastOutcome: 'none',
    lastDaySeen: 0,
    notes: [],
  },
  rec_soren: {
    shipId: 'rec_soren',
    name: 'M/V Soren Tide',
    encountersCount: 0,
    lastOutcome: 'none',
    lastDaySeen: 0,
    notes: [],
  },
  rec_petrel: {
    shipId: 'rec_petrel',
    name: 'R/V Petrel',
    encountersCount: 0,
    lastOutcome: 'none',
    lastDaySeen: 0,
    notes: [],
  },
};
