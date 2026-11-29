import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../utils/api';
import { useSocket } from '../context/SocketContext';

export default function LotsPage() {
  const [lots, setLots] = useState([]);
  const [search, setSearch] = useState('');
  const socket = useSocket();

  const loadLots = () => {
    apiFetch('/lots').then(setLots).catch(console.error);
  };

  useEffect(() => {
    loadLots();
  }, []);

  useEffect(() => {
    if (!socket) return;
    socket.on('lotsSummaryUpdated', loadLots);
    return () => socket.off('lotsSummaryUpdated', loadLots);
  }, [socket]);

  const filtered = lots.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.address.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1>Available Parking Lots</h1>
          <p className="muted">Live slot counts update automatically via Socket.IO</p>
        </div>
        <input
          className="search-input"
          placeholder="Search by lot name or address..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid">
        {filtered.map((lot) => (
          <div key={lot._id} className="card">
            <h3>{lot.name}</h3>
            <p className="muted">{lot.address}</p>
            <div className="lot-stats">
              <span>
                <strong>{lot.availableSlots}</strong> / {lot.totalSlots} free now
              </span>
              <span>₹{lot.hourlyRate}/hr</span>
            </div>
            <Link to={`/lots/${lot._id}`} className="btn-primary block-btn">
              View Live Slots & Book
            </Link>
          </div>
        ))}
        {filtered.length === 0 && <p className="muted">No parking lots found.</p>}
      </div>
    </div>
  );
}
