import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";

import { setSession } from "../../features/auth/authSlice";
import api from "../../lib/api";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3MB - matches server limit headroom

function Register() {
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    zipCode: "",
  });
  const [previewSource, setPreviewSource] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image must be smaller than 3MB.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setPreviewSource(reader.result);
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    const { firstName, lastName, email, password, zipCode } = formData;

    if (!firstName || !lastName || !email || !password || !zipCode) {
      setError("All fields are required.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/users/register", {
        FirstName: firstName,
        LastName: lastName,
        Email: email,
        Password: password,
        ZipCode: zipCode,
        image: previewSource || undefined,
      });
      dispatch(setSession({ token: data.token, user: data.user }));
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.userMessage || "Registration failed.");
      setFormData((prev) => ({ ...prev, password: "" }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h2>Register</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={handleSubmit} className="form">
        <label>
          First Name:{" "}
          <input
            type="text"
            name="firstName"
            value={formData.firstName}
            onChange={handleChange}
            autoComplete="given-name"
          />
        </label>
        <label>
          Last Name:{" "}
          <input
            type="text"
            name="lastName"
            value={formData.lastName}
            onChange={handleChange}
            autoComplete="family-name"
          />
        </label>
        <label>
          Email:{" "}
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
          />
        </label>
        <label>
          Password:{" "}
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            autoComplete="new-password"
            minLength={8}
          />
        </label>
        <label>
          Zip Code:{" "}
          <input
            type="text"
            name="zipCode"
            value={formData.zipCode}
            onChange={handleChange}
            inputMode="numeric"
            pattern="\d{5}"
            autoComplete="postal-code"
          />
        </label>
        <label>
          Profile Picture:{" "}
          <input
            type="file"
            accept=".png,.jpeg,.jpg"
            onChange={handleFile}
          />
        </label>
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Registering..." : "Register"}
        </button>
        {previewSource && (
          <img
            src={previewSource}
            alt="profile preview"
            height={200}
            width={200}
          />
        )}
      </form>
    </div>
  );
}

export default Register;
