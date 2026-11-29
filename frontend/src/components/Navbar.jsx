import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="nav-brand">
        <Link to="/">ParkEasy</Link>
      </div>
      <div className="nav-links">
        {user ? (
          <>
            <Link to="/">Parking Lots</Link>
            <Link to="/my-reservations">My Bookings</Link>
            {(user.role === 'lot_manager' || user.role === 'admin') && (
              <>
                <Link to="/manager">Manage Lots</Link>
                <Link to="/reports">Reports</Link>
              </>
            )}
            <span className="role-badge">
              {user.name} ({user.role})
            </span>
            <button onClick={handleLogout} className="btn-secondary">
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}
