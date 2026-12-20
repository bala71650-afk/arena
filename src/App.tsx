import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomActionBar } from './components/BottomActionBar';
import { CheckoutModal } from './components/CheckoutModal';
import { HudOverlay } from './components/HudOverlay';
import { SeatTooltip } from './components/SeatTooltip';
import { SectionDrawer } from './components/SectionDrawer';
import { generateArenaData, LIGHTING_MOODS, SHOW_DATES } from './data/arenaData';
import { ArenaScene } from './scene/ArenaScene';
import type {
  BookingConfirmation,
  CameraMode,
  HoveredInfo,
  LightingMood,
  SeatData,
  ShowDate,
  TierId,
} from './types/booking';

export function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ArenaScene | null>(null);

  const [selectedShow, setSelectedShow] = useState<ShowDate>(SHOW_DATES[0]);
  const [mood, setMood] = useState<LightingMood>(LIGHTING_MOODS[0]);
  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const [activeTierFilter, setActiveTierFilter] = useState<TierId | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoveredInfo | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [focusedSeat, setFocusedSeat] = useState<SeatData | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [tourIndex, setTourIndex] = useState(0);

  // Build deterministic arena dataset per show date
  const arenaData = useMemo(() => {
    const seed = selectedShow.id === 'fri-nov14' ? 20261114 : selectedShow.id === 'sat-nov15' ? 20261115 : 20261116;
    return generateArenaData(seed);
  }, [selectedShow.id]);

  // Ref for latest selectedIds so Three.js click callback stays fresh without recreating scene
  const selectedIdsRef = useRef<Set<string>>(new Set());
  selectedIdsRef.current = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);

  const handleSeatClick = useCallback(
    (seat: SeatData, isOverviewJump: boolean) => {
      if (isOverviewJump) {
        setFocusedSeat(seat);
        sceneRef.current?.flyToSection(seat.sectionId);
        return;
      }

      // Clicking a seat in section or seat view selects/toggles it
      setFocusedSeat(seat);
      if (seat.status === 'sold') {
        // Still allow inspecting view from neighboring sold seat
        return;
      }

      setSelectedSeatIds((prev) =>
        prev.includes(seat.id) ? prev.filter((id) => id !== seat.id) : [...prev, seat.id]
      );
    },
    []
  );

  // Initialize Three.js scene
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const engine = new ArenaScene(host, arenaData, mood, {
      onHoverChange: (info) => setHoverInfo(info),
      onSeatClick: handleSeatClick,
      onCameraModeChange: (mode) => setCameraMode(mode),
    });
    sceneRef.current = engine;

    // Pre-apply current tier filter if any
    engine.setTierFilter(activeTierFilter);

    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arenaData]);

  // Sync selected seats & focus marker into 3D scene
  useEffect(() => {
    sceneRef.current?.updateSelectedSeats(new Set(selectedSeatIds), focusedSeat);
  }, [selectedSeatIds, focusedSeat]);

  // Sync tier filter into 3D scene
  useEffect(() => {
    sceneRef.current?.setTierFilter(activeTierFilter);
  }, [activeTierFilter]);

  // Sync lighting mood
  const handleSelectMood = useCallback((nextMood: LightingMood) => {
    setMood(nextMood);
    sceneRef.current?.applyMood(nextMood);
  }, []);

  // ESC key returns smoothly to overview
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (checkoutOpen) {
          setCheckoutOpen(false);
        } else {
          sceneRef.current?.flyToOverview();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [checkoutOpen]);

  const selectedSeats = useMemo(
    () =>
      selectedSeatIds
        .map((id) => arenaData.seats.find((s) => s.id === id))
        .filter((s): s is SeatData => Boolean(s)),
    [selectedSeatIds, arenaData.seats]
  );

  const handleSelectShow = (show: ShowDate) => {
    if (show.id === selectedShow.id) return;
    setSelectedShow(show);
    setSelectedSeatIds([]);
    setFocusedSeat(null);
    setCameraMode('overview');
  };

  const handleViewFromSeat = () => {
    const target =
      focusedSeat ||
      selectedSeats[selectedSeats.length - 1] ||
      arenaData.defaultFeaturedSeats[1] ||
      arenaData.seats.find((s) => s.status === 'available');
    if (target) {
      setFocusedSeat(target);
      sceneRef.current?.flyToSeatView(target);
    }
  };

  const handleQuickSeatTour = () => {
    const list = arenaData.defaultFeaturedSeats;
    if (list.length === 0) return;
    const seat = list[tourIndex % list.length];
    setTourIndex((i) => i + 1);
    setFocusedSeat(seat);
    sceneRef.current?.flyToSeatView(seat);
  };

  const nextTourTier =
    arenaData.defaultFeaturedSeats.length > 0
      ? arenaData.defaultFeaturedSeats[tourIndex % arenaData.defaultFeaturedSeats.length].tier.toUpperCase()
      : 'SEAT';

  const hoveredSection = hoverInfo
    ? arenaData.sectionMap.get(hoverInfo.seat.sectionId)
    : undefined;

  return (
    <main className="app-shell">
      <div ref={hostRef} className="canvas-host" />
      <div className="vignette-overlay" />

      <HudOverlay
        selectedShow={selectedShow}
        mood={mood}
        onSelectMood={handleSelectMood}
        selectedCount={selectedSeatIds.length}
        onOpenCheckout={() => {
          setConfirmation(null);
          setCheckoutOpen(true);
        }}
        cameraMode={cameraMode}
      />

      <SectionDrawer
        open={drawerOpen}
        onToggle={() => setDrawerOpen((o) => !o)}
        selectedShow={selectedShow}
        onSelectShow={handleSelectShow}
        sections={arenaData.sections}
        activeTierFilter={activeTierFilter}
        onJumpToSection={(sectionId) => {
          sceneRef.current?.flyToSection(sectionId);
        }}
        onQuickSeatTour={handleQuickSeatTour}
        tourStepLabel={`Preview ${nextTourTier} Seat View`}
      />

      <SeatTooltip
        hover={hoverInfo}
        cameraMode={cameraMode}
        isSelected={hoverInfo ? selectedSeatIds.includes(hoverInfo.seat.id) : false}
        sectionFromPrice={hoveredSection?.price}
        sectionAvail={hoveredSection?.availableCount}
      />

      <BottomActionBar
        cameraMode={cameraMode}
        activeTierFilter={activeTierFilter}
        onFilterTier={setActiveTierFilter}
        focusedSeat={focusedSeat}
        selectedSeats={selectedSeats}
        onOverview={() => sceneRef.current?.flyToOverview()}
        onStageView={() => sceneRef.current?.flyToStageView()}
        onViewFromSeat={handleViewFromSeat}
        onResetSeatAngle={() => sceneRef.current?.resetSeatViewAngle()}
        onOpenCheckout={() => {
          setConfirmation(null);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        show={selectedShow}
        selectedSeats={selectedSeats}
        onRemoveSeat={(id) => setSelectedSeatIds((prev) => prev.filter((x) => x !== id))}
        onPreviewSeat={(seat) => {
          setFocusedSeat(seat);
          sceneRef.current?.flyToSeatView(seat);
        }}
        onConfirmBooking={(conf) => setConfirmation(conf)}
        confirmation={confirmation}
        onDoneAfterConfirm={() => {
          setConfirmation(null);
          setSelectedSeatIds([]);
          setFocusedSeat(null);
          setCheckoutOpen(false);
          sceneRef.current?.flyToOverview();
        }}
      />
    </main>
  );
}

export default App;
