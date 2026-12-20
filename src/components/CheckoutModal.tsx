import { CheckCircle2, Eye, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BookingConfirmation, SeatData, ShowDate } from '../types/booking';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  show: ShowDate;
  selectedSeats: SeatData[];
  onRemoveSeat: (seatId: string) => void;
  onPreviewSeat: (seat: SeatData) => void;
  onConfirmBooking: (conf: BookingConfirmation) => void;
  confirmation: BookingConfirmation | null;
  onDoneAfterConfirm: () => void;
}

export function CheckoutModal({
  open,
  onClose,
  show,
  selectedSeats,
  onRemoveSeat,
  onPreviewSeat,
  onConfirmBooking,
  confirmation,
  onDoneAfterConfirm,
}: CheckoutModalProps) {
  const [name, setName] = useState('Jordan Patel');
  const [email, setEmail] = useState('jordan@example.com');
  const [promo, setPromo] = useState('');
  const [discountApplied, setDiscountApplied] = useState(false);
  const [promoNote, setPromoNote] = useState('');

  const subtotal = useMemo(
    () => selectedSeats.reduce((s, seat) => s + seat.price, 0),
    [selectedSeats]
  );
  const serviceFee = useMemo(() => Math.round(selectedSeats.length * 14.5), [selectedSeats.length]);
  const discount = discountApplied ? Math.round(subtotal * 0.1) : 0;
  const total = Math.max(0, subtotal + serviceFee - discount);

  // Deterministic pseudo-QR matrix for digital pass
  const qrCells = useMemo(() => {
    const seedStr = confirmation?.orderId || 'CALDERA';
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const cells: boolean[] = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        // Finder corners
        const isCorner = (r < 2 && c < 2) || (r < 2 && c > 6) || (r > 6 && c < 2);
        if (isCorner) {
          cells.push(true);
        } else {
          h = Math.imul(h ^ (r * 31 + c * 17), 16777619);
          cells.push((h & 1) === 1);
        }
      }
    }
    return cells;
  }, [confirmation?.orderId]);

  if (!open) return null;

  const handleApplyPromo = () => {
    if (promo.trim().toUpperCase() === 'AFTERGLOW10') {
      setDiscountApplied(true);
      setPromoNote('10% tour presale discount applied!');
    } else {
      setDiscountApplied(false);
      setPromoNote('Try code AFTERGLOW10 for 10% off.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSeats.length === 0) return;
    const orderId = `CLD-${Math.floor(100000 + Math.random() * 900000)}`;
    onConfirmBooking({
      orderId,
      show,
      seats: [...selectedSeats],
      buyerName: name.trim() || 'Guest',
      buyerEmail: email.trim() || 'guest@example.com',
      total,
      timestamp: new Date().toLocaleString(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">
            {confirmation ? 'Booking Confirmed' : 'Your Tickets'}
          </span>
          <button type="button" className="icon-btn" onClick={confirmation ? onDoneAfterConfirm : onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          {confirmation ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#4ade80' }}>
                <CheckCircle2 size={20} />
                <span style={{ fontSize: 13.5, fontWeight: 500 }}>
                  Digital passes issued to {confirmation.buyerEmail}
                </span>
              </div>

              <div className="ticket-pass">
                <div className="ticket-pass-head">
                  <div>
                    <div className="ticket-brand">CALDERA ARENA · OFFICIAL PASS</div>
                    <div className="ticket-event">ELARA: AFTERGLOW</div>
                    <div style={{ fontSize: 12, color: 'rgba(220,224,236,0.72)', marginTop: 2 }}>
                      {confirmation.show.date} · {confirmation.show.time}
                    </div>
                  </div>
                  <div className="qr-grid" aria-label="Digital ticket QR code">
                    {qrCells.map((dark, i) => (
                      <div key={i} className={dark ? 'qr-cell-dark' : undefined} />
                    ))}
                  </div>
                </div>

                <div className="ticket-divider" />

                <div className="ticket-meta-grid">
                  <div>
                    <div className="ticket-meta-label">Order</div>
                    <div className="ticket-meta-val">{confirmation.orderId}</div>
                  </div>
                  <div>
                    <div className="ticket-meta-label">Guest</div>
                    <div className="ticket-meta-val">{confirmation.buyerName}</div>
                  </div>
                  <div>
                    <div className="ticket-meta-label">Total Paid</div>
                    <div className="ticket-meta-val" style={{ color: '#ffbd69' }}>
                      ${confirmation.total}
                    </div>
                  </div>
                </div>

                <div className="ticket-divider" />

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {confirmation.seats.map((s) => (
                    <span
                      key={s.id}
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        padding: '4px 9px',
                        borderRadius: 6,
                        background: 'rgba(255,189,105,0.16)',
                        color: '#ffbd69',
                        border: '1px solid rgba(255,189,105,0.28)',
                      }}
                    >
                      {s.sectionName} · {s.rowLabel}{s.seatNumber}
                    </span>
                  ))}
                </div>
              </div>

              <button type="button" className="submit-btn" onClick={onDoneAfterConfirm}>
                Return to Arena
              </button>
            </>
          ) : selectedSeats.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '26px 10px', color: 'var(--text-secondary)' }}>
              <p style={{ fontSize: 14, marginBottom: 6, color: 'var(--text-primary)' }}>
                No seats selected yet
              </p>
              <p style={{ fontSize: 12.5, lineHeight: 1.55 }}>
                Click any section in the 3D arena to zoom in, then pick your preferred seats and inspect their exact view of the stage.
              </p>
              <button
                type="button"
                className="bar-btn primary"
                style={{ marginTop: 18 }}
                onClick={onClose}
              >
                Explore 3D Seat Map
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
              <div>
                <div className="drawer-section-label">
                  {show.date} · {show.time}
                </div>
                <div className="seat-cart-list">
                  {selectedSeats.map((s) => (
                    <div key={s.id} className="seat-cart-item">
                      <div className="seat-cart-meta">
                        <span className="seat-cart-name">{s.sectionName}</span>
                        <span className="seat-cart-sub">
                          Row {s.rowLabel} · Seat {s.seatNumber} · View {s.viewScore}%
                        </span>
                      </div>
                      <div className="seat-cart-right">
                        <span className="price-tag">${s.price}</span>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Preview 3D view from seat"
                          onClick={() => {
                            onClose();
                            onPreviewSeat(s);
                          }}
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Remove seat"
                          onClick={() => onRemoveSeat(s.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="drawer-section-label">Promo Code</div>
                <div className="promo-row">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Try AFTERGLOW10"
                    value={promo}
                    onChange={(e) => setPromo(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="button" className="bar-btn" onClick={handleApplyPromo}>
                    Apply
                  </button>
                </div>
                {promoNote && (
                  <div style={{ fontSize: 11, color: discountApplied ? '#4ade80' : 'var(--text-muted)', marginTop: 4 }}>
                    {promoNote}
                  </div>
                )}
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="buyer-name">Full Name</label>
                  <input
                    id="buyer-name"
                    className="form-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="buyer-email">Email for Passes</label>
                  <input
                    id="buyer-email"
                    type="email"
                    className="form-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="summary-box">
                <div className="summary-line">
                  <span>Tickets ({selectedSeats.length})</span>
                  <span>${subtotal}</span>
                </div>
                <div className="summary-line">
                  <span>Venue & digital pass fees</span>
                  <span>${serviceFee}</span>
                </div>
                {discount > 0 && (
                  <div className="summary-line" style={{ color: '#4ade80' }}>
                    <span>Promo (AFTERGLOW10)</span>
                    <span>−${discount}</span>
                  </div>
                )}
                <div className="summary-line total">
                  <span>Total</span>
                  <span style={{ color: 'var(--accent-gold)' }}>${total}</span>
                </div>
              </div>

              <button type="submit" className="submit-btn">
                Confirm Reservation · ${total}
              </button>
              <div style={{ fontSize: 10.5, textAlign: 'center', color: 'var(--text-muted)' }}>
                Interactive demo checkout — no real payment is charged.
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
