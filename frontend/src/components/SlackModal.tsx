import React, { useState, useEffect } from "react";
import { Slack, CheckCircle2, AlertTriangle, Send, X, ExternalLink } from "lucide-react";
import { slackApi } from "../lib/api";
import { SlackStatus } from "../types";

interface SlackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStatusChange: (status: SlackStatus) => void;
}

export const SlackModal: React.FC<SlackModalProps> = ({ isOpen, onClose, onStatusChange }) => {
  const [status, setStatus] = useState<SlackStatus>({ connected: false });
  const [webhookUrl, setWebhookUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadStatus();
    }
  }, [isOpen]);

  const loadStatus = async () => {
    try {
      const res = await slackApi.getStatus();
      setStatus(res);
      onStatusChange(res);
    } catch (err) {
      console.error(err);
    }
  };

  if (!isOpen) return null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl) return;

    setLoading(true);
    setMessage(null);
    try {
      const res = await slackApi.connectWebhook(webhookUrl);
      setMessage({ text: res.message || "Slack connected successfully!", type: "success" });
      setWebhookUrl("");
      await loadStatus();
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.error || err.message || "Failed to connect Slack webhook",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await slackApi.disconnect();
      setMessage({ text: "Slack disconnected.", type: "success" });
      await loadStatus();
    } catch (err: any) {
      setMessage({ text: err.message || "Failed to disconnect", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleTestPing = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await slackApi.testAlert();
      setMessage({ text: "?? Live test alert delivered to your Slack channel!", type: "success" });
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.error || err.message || "Failed to send test alert",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateRateLimitAlert = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await slackApi.triggerRateLimitTest({
        senderEmail: "oliver.brown@domain.io",
        hourlyLimit: 10,
      });
      setMessage({
        text: res.message || "Simulated rate limit alert dispatched!",
        type: "success",
      });
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.error || err.message || "Failed to trigger rate limit test",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-[540px] rounded-2xl shadow-2xl p-6 relative flex flex-col animate-in fade-in zoom-in-95">
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1 text-gray-400 hover:text-gray-700 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-[#4A154B]/10 flex items-center justify-center">
            <Slack className="w-6 h-6 text-[#4A154B]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Slack Notifications</h3>
            <p className="text-xs text-gray-500">
              Live alerting when a sender's hourly email rate limit is exceeded
            </p>
          </div>
        </div>

        {message && (
          <div
            className={`mb-4 p-3 rounded-xl text-xs flex items-center gap-2 ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-800 border border-red-200"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {status.connected ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Slack Channel Connected
                </div>
                <div className="text-[11px] text-emerald-700 font-mono mt-0.5">
                  {status.maskedUrl || "Incoming Webhook Active"}
                </div>
              </div>
              <button
                onClick={handleDisconnect}
                disabled={loading}
                className="text-xs text-red-600 hover:text-red-700 font-medium px-2 py-1 hover:bg-red-50 rounded"
              >
                Disconnect
              </button>
            </div>

            <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
              <div className="text-xs font-semibold text-gray-700">Test Live Alert Delivery</div>
              <p className="text-xs text-gray-500">
                Verify that real messages arrive in your connected Slack channel in real time:
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestPing}
                  disabled={loading}
                  className="flex-1 py-2 px-3 bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Test Ping
                </button>

                <button
                  type="button"
                  onClick={handleSimulateRateLimitAlert}
                  disabled={loading}
                  className="flex-1 py-2 px-3 bg-amber-500 hover:bg-amber-600 text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Trigger Rate-Limit Alert
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConnect} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Slack Incoming Webhook URL
              </label>
              <input
                type="url"
                required
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.slack.com/services/T.../B.../..."
                className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-[#4A154B] focus:bg-white font-mono"
              />
              <p className="text-[11px] text-gray-400 mt-1.5 flex items-center gap-1">
                <span>Create an incoming webhook in your Slack workspace in 1 minute.</span>
                <a
                  href="https://api.slack.com/messaging/webhooks"
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-600 hover:underline flex items-center gap-0.5"
                >
                  <span>Slack docs</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#4A154B] hover:bg-[#3d113e] text-white text-xs font-medium rounded-xl transition-colors shadow-sm"
            >
              {loading ? "Connecting..." : "Connect Slack"}
            </button>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 rounded-lg"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
