import { Eye, LayoutGrid, RotateCcw, Sparkles, Ticket } from 'lucide-react';
import { TIER_META, TIER_ORDER } from '../data/arenaData';
import type { CameraMode, SeatData, TierId } from '../types/booking';

interface BottomActionBarProps {
  cameraMode: CameraMode;
  activeTierFilter: TierId | null;
  onFilterTier: (tier: TierId | null) => void;
  focusedSeat: SeatData | null;
  selectedSeats: SeatData[];
  onOverview: () => void;
  onStageView: () => void;
  onViewFromSeat: () => void;
  onResetSeatAngle: () => void;
  onOpenCheckout: () => void;
}

export function BottomActionBar({
  cameraMode,
  activeTierFilter,
  onFilterTier,
  focusedSeat,
  selectedSeats,
  onOverview,
  onStageView,
  onViewFromSeat,
  onResetSeatAngle,
  onOpenCheckout,
}: BottomActionBarProps) {
  const total = selectedSeats.reduce((sum, s) => sum + s.price, 0);

  return (
    <div className="bottom-bar-wrap">
      {/* Compact tier filter chips */}
      <div className="tier-strip" role="group" aria-label="Filter seating tiers">
        <button
          type="button"
          className={`tier-chip ${activeTierFilter === null ? 'active' : ''}`}
          onClick={() => onFilterTier(null)}
        >
          All Levels
        </button>
        {TIER_ORDER.map((tid) => {
          const meta = TIER_META[tid];
          return (
            <button
              key={tid}
              type="button"
              className={`tier-chip ${activeTierFilter === tid ? 'active' : ''}`}
              onClick={() => onFilterTier(activeTierFilter === tid ? null : tid)}
            >
              <span className="tier-dot" style={{ background: meta.accentColor }} />
              <span>{meta.shortName}</span>
              <span className="tier-price">${meta.fromPrice}+</span>
            </button>
          );
        })}
      </div>

      {/* Main glass action pill (signature UI from video) */}
      <div className="bottom-pill">
        <div className="bottom-info">
          {focusedSeat ? (
            <>
              <span className="bottom-info-title">
                {focusedSeat.sectionName} · Row {focusedSeat.rowLabel} · Seat {focusedSeat.seatNumber}
              </span>
              <span className="bottom-info-sub">
                ${focusedSeat.price} · View {focusedSeat.viewScore}%
                {selectedSeats.length > 0 ? ` · ${selectedSeats.length} in cart ($${total})` : ''}
              </span>
            </>
          ) : (
            <>
              <span className="bottom-info-title">
                {selectedSeats.length > 0
                  ? `${selectedSeats.length} Seat${selectedSeats.length > 1 ? 's' : ''} Selected`
                  : 'Select a Section or Seat'}
              </span>
              <span className="bottom-info-sub">
                {selectedSeats.length > 0
                  ? `Subtotal $${total} · Click seat to preview view`
                  : 'Hover to highlight · Click to dive in 3D'}
              </span>
            </>
          )}
        </div>

        <div className="bottom-actions">
          <button
            type="button"
            className={`bar-btn ${cameraMode === 'overview' ? 'active' : ''}`}
            onClick={onOverview}
          >
            <LayoutGrid size={13} />
            Overview
          </button>

          <button
            type="button"
            className={`bar-btn ${cameraMode === 'stage' ? 'active' : ''}`}
            onClick={onStageView}
          >
            <Sparkles size={13} />
            Stage
          </button>

          <button
            type="button"
            className={`bar-btn ${cameraMode === 'seat' ? 'active' : ''}`}
            onClick={cameraMode === 'seat' ? onResetSeatAngle : onViewFromSeat}
            title={cameraMode === 'seat' ? 'Re-center camera toward stage' : 'Experience 3D view from seat'}
          >
            {cameraMode === 'seat' ? <RotateCcw size={13} /> : <Eye size={13} />}
            {cameraMode === 'seat' ? 'Recenter' : 'View from seat'}
          </button>

          <button
            type="button"
            className="bar-btn primary"
            onClick={onOpenCheckout}
          >
            <Ticket size={13} />
            {selectedSeats.length > 0 ? `Checkout · $${total}` : 'Book Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
