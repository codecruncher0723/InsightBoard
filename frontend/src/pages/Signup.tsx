import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import api, { TOKEN_KEY, USER_KEY } from "../api/axios";

export default function Signup() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data } = await api.post("/auth/signup", {
        name,
        email,
        password,
        organizationName
      });

      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(
        USER_KEY,
        JSON.stringify({
          userId: data.userId,
          organizationId: data.organizationId,
          role: data.role
        })
      );

      navigate("/clients", { replace: true });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (!err.response) {
          setError("Cannot reach the server. Please try again.");
        } else {
          // Backend validation errors: { message, errors: [{ field, message }] }
          const first = err.response.data?.errors?.[0];

          setError(
            first
              ? `${first.field}: ${first.message}`
              : err.response.data?.message || "Signup failed"
          );
        }
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>Create your workspace</h1>

        <input
          placeholder="Your name"
          autoComplete="name"
          value={name}
          onChange={e => setName(e.target.value)}
          minLength={2}
          maxLength={100}
          required
        />

        <input
          type="email"
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Password (8 to 72 characters)"
          autoComplete="new-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          minLength={8}
          maxLength={72}
          required
        />

        <input
          placeholder="Organization name"
          value={organizationName}
          onChange={e => setOrganizationName(e.target.value)}
          minLength={2}
          maxLength={100}
          required
        />

        {error && <p className="error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Create Account"}
        </button>

        <p>
          Already registered? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  );
}