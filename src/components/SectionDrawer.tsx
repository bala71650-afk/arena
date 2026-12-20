import { ChevronRight, Compass, Layers, X } from 'lucide-react';
import { SHOW_DATES, TIER_META, TIER_ORDER } from '../data/arenaData';
import type { SectionInfo, ShowDate, TierId } from '../types/booking';

interface SectionDrawerProps {
  open: boolean;
  onToggle: () => void;
  selectedShow: ShowDate;
  onSelectShow: (show: ShowDate) => void;
  sections: SectionInfo[];
  activeTierFilter: TierId | null;
  onJumpToSection: (sectionId: string) => void;
  onQuickSeatTour: () => void;
  tourStepLabel: string;
}

export function SectionDrawer({
  open,
  onToggle,
  selectedShow,
  onSelectShow,
  sections,
  activeTierFilter,
  onJumpToSection,
  onQuickSeatTour,
  tourStepLabel,
}: SectionDrawerProps) {
  if (!open) {
    return (
      <div className="section-drawer-toggle">
        <button type="button" className="glass-pill" onClick={onToggle}>
          <Layers size={14} />
          <span>Explore Venue</span>
        </button>
      </div>
    );
  }

  const visibleSections = sections
    .filter((s) => (activeTierFilter ? s.tier === activeTierFilter : true))
    .slice(0, 28);

  return (
    <aside className="section-drawer" aria-label="Venue sections and dates">
      <div className="drawer-header">
        <span className="drawer-title">Caldera Arena · Explorer</span>
        <button type="button" className="icon-btn" onClick={onToggle} aria-label="Close panel">
          <X size={14} />
        </button>
      </div>

      <div className="drawer-scroll">
        <button type="button" className="tour-btn" onClick={onQuickSeatTour}>
          <Compass size={14} />
          <span>{tourStepLabel}</span>
        </button>

        <div>
          <div className="drawer-section-label">Select Date</div>
          <div className="show-date-list">
            {SHOW_DATES.map((show) => (
              <button
                key={show.id}
                type="button"
                className={`show-card ${selectedShow.id === show.id ? 'active' : ''}`}
                onClick={() => onSelectShow(show)}
              >
                <div className="show-card-top">
                  <span>{show.label}</span>
                  <span style={{ color: show.accentHex }}>{show.time}</span>
                </div>
                <div className="show-card-sub">
                  Doors {show.doors} · {show.status}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="drawer-section-label">
            Sections ({activeTierFilter ? TIER_META[activeTierFilter].name : 'All Tiers'})
          </div>
          <div className="section-list">
            {visibleSections.map((sec) => {
              const meta = TIER_META[sec.tier];
              return (
                <button
                  key={sec.id}
                  type="button"
                  className="section-row"
                  onClick={() => onJumpToSection(sec.id)}
                >
                  <div className="section-row-left">
                    <span
                      className="tier-dot"
                      style={{ background: meta.accentColor, width: 7, height: 7 }}
                    />
                    <div>
                      <div className="section-row-name">{sec.name}</div>
                      <div className="section-row-meta">
                        {sec.availableCount} open · View {sec.viewQuality}%
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span className="section-row-price">${sec.price}</span>
                    <ChevronRight size={13} color="rgba(255,255,255,0.4)" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="drawer-section-label">Tier Guide</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {TIER_ORDER.map((tid) => {
              const m = TIER_META[tid];
              return (
                <div
                  key={tid}
                  style={{
                    fontSize: 11,
                    color: 'rgba(220,224,236,0.72)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span className="tier-dot" style={{ background: m.accentColor, flexShrink: 0 }} />
                  <span>
                    <strong style={{ color: '#f5f6fa' }}>{m.shortName}:</strong> ${m.fromPrice}–${m.maxPrice}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
