import { useEffect, useState } from 'react';
import { apiFetch } from '../utils/api';

export default function ReportsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/reports').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error-msg container">{error}</p>;
  if (!data) return <p className="center-msg">Loading aggregation reports...</p>;

  return (
    <div className="container">
      <h1>Occupancy & Revenue Reports</h1>
      <p className="muted">Computed live via MongoDB Aggregation Pipelines</p>

      <h2>Live Occupancy by Lot</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lot</th>
              <th>Total Slots</th>
              <th>Occupied</th>
              <th>Maintenance</th>
              <th>Occupancy %</th>
            </tr>
          </thead>
          <tbody>
            {data.occupancyByLot.map((row) => (
              <tr key={row.lotId}>
                <td>{row.lotName}</td>
                <td>{row.totalSlots}</td>
                <td>{row.occupiedSlots}</td>
                <td>{row.maintenanceSlots}</td>
                <td>
                  <strong>{row.occupancyRate}%</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 style={{ marginTop: '2rem' }}>Revenue by Lot</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lot</th>
              <th>Completed Bookings</th>
              <th>Avg Fee</th>
              <th>Total Revenue</th>
            </tr>
          </thead>
          <tbody>
            {data.revenueByLot.map((row) => (
              <tr key={row.lotId}>
                <td>{row.lotName}</td>
                <td>{row.completedBookings}</td>
                <td>₹{row.avgFee}</td>
                <td>
                  <strong>₹{row.totalRevenue}</strong>
                </td>
              </tr>
            ))}
            {data.revenueByLot.length === 0 && (
              <tr>
                <td colSpan="4" className="muted">
                  Complete at least one check-out to see revenue.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2 style={{ marginTop: '2rem' }}>Daily Revenue</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Completed Exits</th>
              <th>Revenue</th>
            </tr>
          </thead>
          <tbody>
            {data.dailyRevenue.map((d) => (
              <tr key={d._id}>
                <td>{d._id}</td>
                <td>{d.bookings}</td>
                <td>₹{d.revenue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
