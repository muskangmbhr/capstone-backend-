import { useEffect, useState } from 'react';
import { apiFetch } from '../utils/api';

export default function MyReservationsPage() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const load = () => {
    apiFetch('/reservations/my').then(setItems).catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCancel = async (id) => {
    try {
      await apiFetch(`/reservations/${id}/cancel`, { method: 'PATCH' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container">
      <h1>My Bookings</h1>
      {error && <p className="error-msg">{error}</p>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lot</th>
              <th>Slot</th>
              <th>Vehicle</th>
              <th>Window</th>
              <th>Status</th>
              <th>Fee</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r._id}>
                <td>{r.lot?.name}</td>
                <td>
                  {r.slot?.slotNumber} (Floor {r.slot?.floor})
                </td>
                <td>{r.vehicleNumber}</td>
                <td>
                  {new Date(r.startTime).toLocaleString()} →{' '}
                  {new Date(r.endTime).toLocaleString()}
                </td>
                <td>
                  <span className={`pill ${r.status}`}>{r.status}</span>
                </td>
                <td>{r.status === 'completed' ? `₹${r.totalFee}` : '—'}</td>
                <td>
                  {r.status === 'reserved' && (
                    <button onClick={() => handleCancel(r._id)} className="btn-danger">
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan="7" className="muted">
                  No reservations yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
