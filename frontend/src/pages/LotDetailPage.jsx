import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch } from '../utils/api';
import { useSocket } from '../context/SocketContext';

const toLocalInput = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

export default function LotDetailPage() {
  const { id } = useParams();
  const socket = useSocket();

  const now = new Date();
  const twoHoursLater = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  const [lot, setLot] = useState(null);
  const [slots, setSlots] = useState([]);
  const [startTime, setStartTime] = useState(toLocalInput(now));
  const [endTime, setEndTime] = useState(toLocalInput(twoHoursLater));
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const fetchLot = useCallback(() => {
    const query = `?startTime=${encodeURIComponent(
      new Date(startTime).toISOString()
    )}&endTime=${encodeURIComponent(new Date(endTime).toISOString())}`;

    apiFetch(`/lots/${id}${query}`)
      .then((data) => {
        setLot(data.lot);
        setSlots(data.slots);
      })
      .catch((err) => setError(err.message));
  }, [id, startTime, endTime]);

  useEffect(() => {
    fetchLot();
  }, [fetchLot]);

  useEffect(() => {
    if (!socket) return;
    socket.emit('joinLot', id);
    const handler = (payload) => {
      if (payload.lotId === id) fetchLot();
    };
    socket.on('slotUpdated', handler);
    return () => {
      socket.emit('leaveLot', id);
      socket.off('slotUpdated', handler);
    };
  }, [socket, id, fetchLot]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setError('');
    setMessage('');

    try {
      await apiFetch('/reservations', {
        method: 'POST',
        body: JSON.stringify({
          slotId: selectedSlot._id,
          vehicleNumber,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
        }),
      });
      setMessage(`Slot ${selectedSlot.slotNumber} reserved successfully!`);
      setSelectedSlot(null);
      setVehicleNumber('');
      fetchLot();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!lot) return <p className="center-msg">Loading lot...</p>;

  return (
    <div className="container">
      <h1>{lot.name}</h1>
      <p className="muted">
        {lot.address} • ₹{lot.hourlyRate}/hr
      </p>

      <div className="time-bar card">
        <div>
          <label>Start Time</label>
          <input
            type="datetime-local"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
        </div>
        <div>
          <label>End Time</label>
          <input
            type="datetime-local"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
          />
        </div>
        <div className="legend">
          <span className="pill available">Available</span>
          <span className="pill reserved">Reserved</span>
          <span className="pill occupied">Occupied</span>
          <span className="pill maintenance">Maintenance</span>
        </div>
      </div>

      {message && <p className="success-msg">{message}</p>}
      {error && <p className="error-msg">{error}</p>}

      <div className="slot-grid">
        {slots.map((slot) => {
          const isAvailable = slot.liveStatus === 'available';
          const isSelected = selectedSlot?._id === slot._id;
          return (
            <button
              key={slot._id}
              type="button"
              disabled={!isAvailable}
              onClick={() => setSelectedSlot(slot)}
              className={`slot-tile ${slot.liveStatus} ${isSelected ? 'selected' : ''}`}
            >
              <strong>{slot.slotNumber}</strong>
              <small>
                Floor {slot.floor} • {slot.type}
              </small>
              <span className="slot-state">{slot.liveStatus}</span>
            </button>
          );
        })}
      </div>

      {selectedSlot && (
        <form onSubmit={handleBook} className="card booking-box">
          <h3>Reserve Slot {selectedSlot.slotNumber}</h3>
          <label>Vehicle Registration Number</label>
          <input
            placeholder="e.g. KA01AB1234"
            value={vehicleNumber}
            onChange={(e) => setVehicleNumber(e.target.value)}
            required
          />
          <button type="submit" className="btn-primary">
            Confirm Reservation
          </button>
        </form>
      )}
    </div>
  );
}
