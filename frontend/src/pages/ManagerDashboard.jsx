import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const socket = useSocket();

  const [lots, setLots] = useState([]);
  const [managers, setManagers] = useState([]);
  const [selectedLotId, setSelectedLotId] = useState('');
  const [slots, setSlots] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [msg, setMsg] = useState('');

  const [lotForm, setLotForm] = useState({
    name: '',
    address: '',
    hourlyRate: 40,
    managerId: '',
  });
  const [slotForm, setSlotForm] = useState({
    slotNumber: '',
    floor: 'G',
    type: 'standard',
  });

  const loadLots = useCallback(async () => {
    const query = user.role === 'lot_manager' ? '?mine=true' : '';
    const data = await apiFetch(`/lots${query}`);
    setLots(data);
    if (data.length && !selectedLotId) setSelectedLotId(data[0]._id);
  }, [user.role, selectedLotId]);

  const loadLotWorkspace = useCallback(async () => {
    if (!selectedLotId) return;
    const [detail, resList] = await Promise.all([
      apiFetch(`/lots/${selectedLotId}`),
      apiFetch(`/reservations/lot/${selectedLotId}`),
    ]);
    setSlots(detail.slots);
    setReservations(resList);
  }, [selectedLotId]);

  useEffect(() => {
    loadLots();
    if (user.role === 'admin') {
      apiFetch('/auth/managers').then(setManagers).catch(console.error);
    }
  }, [loadLots, user.role]);

  useEffect(() => {
    loadLotWorkspace();
  }, [loadLotWorkspace]);

  useEffect(() => {
    if (!socket || !selectedLotId) return;
    socket.emit('joinLot', selectedLotId);
    const handler = (p) => {
      if (p.lotId === selectedLotId) loadLotWorkspace();
    };
    socket.on('slotUpdated', handler);
    return () => {
      socket.emit('leaveLot', selectedLotId);
      socket.off('slotUpdated', handler);
    };
  }, [socket, selectedLotId, loadLotWorkspace]);

  const createLot = async (e) => {
    e.preventDefault();
    const created = await apiFetch('/lots', {
      method: 'POST',
      body: JSON.stringify({ ...lotForm, hourlyRate: Number(lotForm.hourlyRate) }),
    });
    setLotForm({ name: '', address: '', hourlyRate: 40, managerId: '' });
    await loadLots();
    setSelectedLotId(created._id);
    setMsg('Parking lot created');
  };

  const addSlot = async (e) => {
    e.preventDefault();
    await apiFetch(`/slots/lot/${selectedLotId}`, {
      method: 'POST',
      body: JSON.stringify(slotForm),
    });
    setSlotForm({ slotNumber: '', floor: 'G', type: 'standard' });
    loadLotWorkspace();
  };

  const toggleMaintenance = async (slot) => {
    const nextStatus = slot.status === 'maintenance' ? 'available' : 'maintenance';
    await apiFetch(`/slots/${slot._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadLotWorkspace();
  };

  const handleCheckIn = async (id) => {
    await apiFetch(`/reservations/${id}/check-in`, { method: 'PATCH' });
    loadLotWorkspace();
  };

  const handleCheckOut = async (id) => {
    const result = await apiFetch(`/reservations/${id}/check-out`, { method: 'PATCH' });
    setMsg(`Checked out! Duration: ${result.billableHours} hr(s), Fee: ₹${result.totalFee}`);
    loadLotWorkspace();
  };

  return (
    <div className="container">
      <h1>Lot & Slot Operations</h1>
      {msg && <p className="success-msg">{msg}</p>}

      <div className="two-col">
        <form onSubmit={createLot} className="card">
          <h3>Create New Parking Lot</h3>
          <label>Lot Name</label>
          <input
            value={lotForm.name}
            onChange={(e) => setLotForm({ ...lotForm, name: e.target.value })}
            required
          />
          <label>Address</label>
          <input
            value={lotForm.address}
            onChange={(e) => setLotForm({ ...lotForm, address: e.target.value })}
            required
          />
          <label>Hourly Rate (₹)</label>
          <input
            type="number"
            min="1"
            value={lotForm.hourlyRate}
            onChange={(e) => setLotForm({ ...lotForm, hourlyRate: e.target.value })}
            required
          />
          {user.role === 'admin' && (
            <>
              <label>Assign Manager</label>
              <select
                value={lotForm.managerId}
                onChange={(e) => setLotForm({ ...lotForm, managerId: e.target.value })}
              >
                <option value="">Self ({user.name})</option>
                {managers.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </>
          )}
          <button type="submit" className="btn-primary">
            Create Lot
          </button>
        </form>

        <div className="card">
          <h3>Select Active Lot</h3>
          <select value={selectedLotId} onChange={(e) => setSelectedLotId(e.target.value)}>
            <option value="">-- Choose a lot --</option>
            {lots.map((l) => (
              <option key={l._id} value={l._id}>
                {l.name} (₹{l.hourlyRate}/hr)
              </option>
            ))}
          </select>

          {selectedLotId && (
            <form onSubmit={addSlot} style={{ marginTop: '1rem' }}>
              <h4>Add Slot to Selected Lot</h4>
              <label>Slot Number (e.g. A1)</label>
              <input
                value={slotForm.slotNumber}
                onChange={(e) => setSlotForm({ ...slotForm, slotNumber: e.target.value })}
                required
              />
              <label>Floor</label>
              <input
                value={slotForm.floor}
                onChange={(e) => setSlotForm({ ...slotForm, floor: e.target.value })}
              />
              <label>Type</label>
              <select
                value={slotForm.type}
                onChange={(e) => setSlotForm({ ...slotForm, type: e.target.value })}
              >
                <option value="standard">Standard</option>
                <option value="compact">Compact</option>
                <option value="ev">EV Charging</option>
                <option value="handicapped">Handicapped</option>
              </select>
              <button type="submit" className="btn-primary">
                Add Slot
              </button>
            </form>
          )}
        </div>
      </div>

      {selectedLotId && (
        <>
          <h2 style={{ marginTop: '2rem' }}>Slots</h2>
          <div className="slot-grid">
            {slots.map((s) => (
              <div key={s._id} className={`slot-tile ${s.liveStatus}`}>
                <strong>{s.slotNumber}</strong>
                <small>
                  Floor {s.floor} • {s.type}
                </small>
                <span className="slot-state">{s.liveStatus}</span>
                {s.status !== 'occupied' && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => toggleMaintenance(s)}
                  >
                    {s.status === 'maintenance' ? 'Enable' : 'Maintenance'}
                  </button>
                )}
              </div>
            ))}
          </div>

          <h2 style={{ marginTop: '2rem' }}>Reservations (Check-In / Check-Out)</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Vehicle</th>
                  <th>Slot</th>
                  <th>Window</th>
                  <th>Status</th>
                  <th>Fee</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((r) => (
                  <tr key={r._id}>
                    <td>{r.user?.name}</td>
                    <td>{r.vehicleNumber}</td>
                    <td>{r.slot?.slotNumber}</td>
                    <td>
                      {new Date(r.startTime).toLocaleTimeString()} –{' '}
                      {new Date(r.endTime).toLocaleTimeString()}
                    </td>
                    <td>
                      <span className={`pill ${r.status}`}>{r.status}</span>
                    </td>
                    <td>{r.status === 'completed' ? `₹${r.totalFee}` : '—'}</td>
                    <td>
                      {r.status === 'reserved' && (
                        <button onClick={() => handleCheckIn(r._id)} className="btn-primary">
                          Check In
                        </button>
                      )}
                      {r.status === 'checked_in' && (
                        <button onClick={() => handleCheckOut(r._id)} className="btn-danger">
                          Check Out & Bill
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
