import React, { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext";
import { ShieldCheck } from "lucide-react";

export const LoginScreen: React.FC = () => {
  const { loginWithGoogleCredential, loginWithGoogle, loginWithEmail } = useAuth();
  const [email, setEmail] = useState("oliver.brown@domain.io");
  const [password, setPassword] = useState("password123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogleSuccess = async (credentialResponse: any) => {
    setLoading(true);
    setError("");
    try {
      if (credentialResponse.credential) {
        await loginWithGoogleCredential(credentialResponse.credential);
      } else {
        throw new Error("No credential received from Google");
      }
    } catch (err: any) {
      setError(err.message || "Failed to authenticate with Google");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoGoogleLogin = async () => {
    setLoading(true);
    setError("");
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(err.message || "Failed to sign in with Google demo account");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setError("");
    try {
      await loginWithEmail(email, password);
    } catch (err: any) {
      setError(err.message || "Failed to log in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-white p-4">
      <div className="w-full max-w-[440px] bg-white border border-gray-100 rounded-2xl shadow-sm p-8 sm:p-10 flex flex-col items-center">
        {/* Title */}
        <h1 className="text-[28px] font-bold text-gray-900 mb-6 tracking-tight">Login</h1>

        {error && (
          <div className="w-full mb-4 p-3 text-xs bg-red-50 text-red-600 rounded-lg border border-red-100">
            {error}
          </div>
        )}

        {/* Real Google OAuth Login (Official Google Identity Services) */}
        <div className="w-full flex flex-col items-center gap-2.5">
          <div className="w-full flex justify-center">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError("Google sign-in encountered an error.")}
              theme="outline"
              size="large"
              shape="rectangular"
              text="signin_with"
              width="360"
            />
          </div>

          {/* Quick Demo One-Click Google Login (Figma style) */}
          <button
            onClick={handleDemoGoogleLogin}
            disabled={loading}
            className="w-full py-2.5 px-4 bg-[#e8f8f0] hover:bg-[#def5e7] text-gray-800 text-[13px] font-medium rounded-lg flex items-center justify-center gap-2.5 transition-colors border border-[#c6f0d8]"
          >
            <ShieldCheck className="w-4 h-4 text-[#00a651]" />
            <span>One-Click Demo Google Account (Oliver Brown)</span>
          </button>
        </div>

        {/* Divider */}
        <div className="w-full flex items-center my-5">
          <div className="flex-grow border-t border-gray-100"></div>
          <span className="flex-shrink mx-4 text-gray-400 text-xs font-normal">or sign up through email</span>
          <div className="flex-grow border-t border-gray-100"></div>
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailLogin} className="w-full space-y-4">
          <div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email ID"
              required
              className="w-full px-4 py-3 bg-[#f3f4f6] text-gray-800 placeholder-gray-400 text-[14px] rounded-lg border border-transparent focus:border-gray-200 focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-4 py-3 bg-[#f3f4f6] text-gray-800 placeholder-gray-400 text-[14px] rounded-lg border border-transparent focus:border-gray-200 focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 bg-[#00a651] hover:bg-[#008f45] text-white text-[14px] font-medium rounded-lg transition-colors shadow-sm active:scale-[0.99]"
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
};
