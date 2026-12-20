export type TierId = 'floor' | 'lower' | 'suite' | 'upper';

export type CameraMode = 'overview' | 'section' | 'seat' | 'stage';

export type SeatStatus = 'available' | 'sold' | 'selected' | 'held';

export interface ShowDate {
  id: string;
  label: string;
  date: string;
  time: string;
  doors: string;
  status: string;
  themeColor: string;
  accentHex: string;
}

export interface TierMeta {
  id: TierId;
  name: string;
  shortName: string;
  fromPrice: number;
  maxPrice: number;
  accentColor: string;
  seatBaseColor: string;
  description: string;
  ribbonText: string;
}

export interface SectionInfo {
  id: string;
  name: string;
  tier: TierId;
  price: number;
  rowCount: number;
  seatsPerRow: number;
  availableCount: number;
  center: [number, number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  viewQuality: number; // 0-100
  angleDeg: number; // angle around bowl center
}

export interface SeatData {
  index: number; // InstancedMesh instance index
  id: string; // e.g. "FL-A-04"
  sectionId: string;
  sectionName: string;
  tier: TierId;
  rowLabel: string;
  rowNumber: number;
  seatNumber: number;
  price: number;
  status: SeatStatus;
  position: [number, number, number]; // world floor pos of seat
  rotationY: number; // facing angle toward stage
  eyePosition: [number, number, number]; // first-person camera eye pos
  lookTarget: [number, number, number]; // look toward stage/runway
  viewScore: number; // 0-100
}

export interface HoveredInfo {
  seat: SeatData;
  screenX: number;
  screenY: number;
}

export interface LightingMood {
  id: 'afterglow' | 'obsidian' | 'cobalt' | 'amber';
  name: string;
  primary: string;
  secondary: string;
  haze: string;
  beamOpacity: number;
}

export interface BookingConfirmation {
  orderId: string;
  show: ShowDate;
  seats: SeatData[];
  buyerName: string;
  buyerEmail: string;
  total: number;
  timestamp: string;
}
