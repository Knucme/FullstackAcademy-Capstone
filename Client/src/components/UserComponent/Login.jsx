import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, Link } from "react-router-dom";

import { setSession } from "../../features/auth/authSlice";
import api from "../../lib/api";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!email || password.length < 4) {
      setError("Enter a valid email and password.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/users/login", {
        Email: email,
        Password: password,
      });
      dispatch(setSession({ token: data.token, user: data.user }));
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.userMessage || "Login failed.");
      setPassword("");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h2>Login</h2>
      <form className="form" onSubmit={handleSubmit}>
        <label>
          Email:{" "}
          <input
            type="email"
            autoComplete="email"
            onChange={(e) => setEmail(e.target.value)}
            value={email}
          />
        </label>
        <label>
          Password:{" "}
          <input
            type="password"
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            value={password}
          />
        </label>
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Submit"}
        </button>
        <Link to="/passwordreset">Forgot password?</Link>
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}

export default Login;
