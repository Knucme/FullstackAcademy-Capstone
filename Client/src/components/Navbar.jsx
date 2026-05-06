import { NavLink, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";

import { clearToken } from "../features/auth/authSlice";

const linkClass = ({ isActive, isPending }) =>
  isPending ? "pending" : isActive ? "active" : "not-active";

function Navbar() {
  const token = useSelector((state) => state.auth.token);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  function handleLogout() {
    dispatch(clearToken());
    navigate("/", { replace: true });
  }

  return (
    <header className="header">
      <NavLink className={linkClass} to="/">Home</NavLink>
      {token && (
        <span className="flex gap-6">
          <NavLink className={linkClass} to="/profile">Profile</NavLink>
          <NavLink className={linkClass} to="/createevent">Create Event</NavLink>
          <button className="logout" onClick={handleLogout}>Logout</button>
        </span>
      )}
      {!token && (
        <span className="flex gap-6">
          <NavLink className={linkClass} to="/login">Login</NavLink>
          <NavLink className={linkClass} to="/register">Register</NavLink>
        </span>
      )}
    </header>
  );
}

export default Navbar;
