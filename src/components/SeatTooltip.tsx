import type { CameraMode, HoveredInfo } from '../types/booking';
import { TIER_META } from '../data/arenaData';

interface SeatTooltipProps {
  hover: HoveredInfo | null;
  cameraMode: CameraMode;
  isSelected: boolean;
  sectionFromPrice?: number;
  sectionAvail?: number;
}

export function SeatTooltip({
  hover,
  cameraMode,
  isSelected,
  sectionFromPrice,
  sectionAvail,
}: SeatTooltipProps) {
  if (!hover) return null;

  const { seat, screenX, screenY } = hover;
  const clampedX = Math.max(104, Math.min(window.innerWidth - 104, screenX));
  const clampedY = Math.max(96, screenY);

  const isOverview = cameraMode === 'overview';
  const tier = TIER_META[seat.tier];

  return (
    <div
      className="seat-tooltip"
      style={{
        left: clampedX,
        top: clampedY,
      }}
    >
      <div className="tooltip-top">
        <span className="tooltip-title">
          {isOverview ? seat.sectionName : `${seat.sectionName} · ${seat.rowLabel}${seat.seatNumber}`}
        </span>
        {isOverview ? (
          <span className="tooltip-price">${sectionFromPrice ?? seat.price}+</span>
        ) : seat.status === 'sold' ? (
          <span className="status-sold">Sold</span>
        ) : (
          <span className="tooltip-price">${seat.price}</span>
        )}
      </div>

      <div className="tooltip-sub">
        <span>{tier.name}</span>
        {isOverview ? (
          <span>{sectionAvail ?? 0} open</span>
        ) : (
          <span>View {seat.viewScore}%</span>
        )}
      </div>

      <div className="tooltip-hint">
        {isOverview
          ? 'Click to inspect section'
          : seat.status === 'sold'
            ? 'Unavailable · Try neighboring seat'
            : isSelected
              ? 'Selected · Click to remove'
              : 'Click to select seat'}
      </div>
    </div>
  );
}
