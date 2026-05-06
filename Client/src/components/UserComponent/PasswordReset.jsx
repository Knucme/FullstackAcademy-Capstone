import { useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../../lib/api";

const PHASES = { EMAIL: "email", OTP: "otp", PASSWORD: "password" };

function PasswordReset() {
  const [phase, setPhase] = useState(PHASES.EMAIL);
  const [resetToken, setResetToken] = useState("");
  const [Email, setEmail] = useState("");
  const [OTP, setOTP] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  async function sendEmail() {
    setError(null);
    try {
      // The server always returns a generic 200 here to prevent enumeration,
      // so we move forward unconditionally on a non-network success.
      await api.post("/users/otpgen", { Email });
      setPhase(PHASES.OTP);
    } catch (err) {
      setError(err.userMessage || "Could not send code.");
    }
  }

  async function verifyOTP() {
    setError(null);
    if (!/^\d{6}$/.test(OTP)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    try {
      const { data } = await api.post("/users/otpverify", { Email, OTP });
      if (data?.token) {
        setResetToken(data.token);
        setPhase(PHASES.PASSWORD);
      }
    } catch (err) {
      setError(err.userMessage || "Invalid or expired code.");
    }
  }

  async function submitPassword() {
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    try {
      await api.put(
        "/users/reset/password",
        { password },
        { headers: { Authorization: `Bearer ${resetToken}` } }
      );
      alert("Password reset complete. Please log in.");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.userMessage || "Could not reset password.");
    }
  }

  return (
    <div className="password_reset">
      <h1>Reset Password</h1>
      {error && <p className="error">{error}</p>}

      {phase === PHASES.EMAIL && (
        <div>
          <p>Enter the email associated with your account.</p>
          <label>Email: <input type="email" value={Email} onChange={(e) => setEmail(e.target.value)} /></label>
          <button className="btn" onClick={sendEmail}>Send code</button>
        </div>
      )}

      {phase === PHASES.OTP && (
        <div>
          <p>Enter the 6-digit code sent to {Email}.</p>
          <label>Code: <input type="text" inputMode="numeric" pattern="\d{6}" maxLength={6} value={OTP} onChange={(e) => setOTP(e.target.value)} /></label>
          <button className="btn" onClick={verifyOTP}>Verify</button>
        </div>
      )}

      {phase === PHASES.PASSWORD && (
        <div>
          <p>Choose a new password.</p>
          <label>Password: <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button className="btn" onClick={submitPassword}>Save</button>
        </div>
      )}
    </div>
  );
}

export default PasswordReset;
