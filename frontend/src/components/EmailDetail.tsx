import React from "react";
import { ArrowLeft, Star, Trash2, Archive, ExternalLink, Paperclip, Clock, CheckCircle } from "lucide-react";
import { EmailJob } from "../types";

interface EmailDetailProps {
  email: EmailJob;
  onBack: () => void;
  onToggleStar: (id: string, e?: any) => void;
  onCancel?: (id: string, e?: any) => void;
}

export const EmailDetail: React.FC<EmailDetailProps> = ({
  email,
  onBack,
  onToggleStar,
  onCancel,
}) => {
  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const getSenderInitial = () => {
    if (email.senderName) return email.senderName.charAt(0).toUpperCase();
    return email.senderEmail.charAt(0).toUpperCase();
  };

  return (
    <div className="flex-1 bg-white flex flex-col h-[calc(100vh-64px)] overflow-hidden">
      {/* Top Toolbar */}
      <div className="h-[52px] border-b border-gray-200 px-6 flex items-center justify-between shrink-0 bg-white">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1 text-gray-500 hover:text-gray-900 rounded transition-colors"
            title="Back to list"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-gray-900 truncate max-w-[400px]">
              {email.subject}
            </h2>
            <span className="text-xs text-gray-400 font-mono">
              | {email.id.slice(0, 12)}-
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-gray-400">
          <button
            onClick={() => onToggleStar(email.id)}
            className="p-1.5 hover:text-amber-500 rounded transition-colors"
            title={email.starred ? "Unstar" : "Star"}
          >
            <Star
              className={`w-4 h-4 ${
                email.starred ? "fill-amber-400 text-amber-400" : ""
              }`}
            />
          </button>

          {email.status === "SCHEDULED" && onCancel && (
            <button
              onClick={(e) => onCancel(email.id, e)}
              className="p-1.5 hover:text-red-600 rounded transition-colors"
              title="Cancel Scheduled Email"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Email Content */}
      <div className="flex-1 overflow-y-auto p-8 max-w-4xl mx-auto w-full">
        {/* Header Metadata */}
        <div className="flex items-start justify-between mb-8 pb-6 border-b border-gray-100">
          <div className="flex items-start gap-4">
            {/* Avatar Circle */}
            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white flex items-center justify-center font-semibold text-lg shrink-0 shadow-sm">
              {getSenderInitial()}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900 text-base">
                  {email.senderName || email.senderEmail.split("@")[0]}
                </span>
                <span className="text-xs text-gray-400">
                  &lt;{email.senderEmail}&gt;
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                <span>to</span>
                <span className="font-medium text-gray-700">
                  {email.recipientEmail}
                </span>
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs text-gray-400 font-medium">
              {formatDate(email.sentAt || email.scheduledFor)}
            </div>
            {email.status === "SCHEDULED" && (
              <span className="inline-flex items-center gap-1 text-[11px] bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium mt-1">
                <Clock className="w-3 h-3" /> Scheduled
              </span>
            )}
            {email.status === "SENT" && (
              <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium mt-1">
                <CheckCircle className="w-3 h-3" /> Sent
              </span>
            )}
          </div>
        </div>

        {/* Ethereal Real SMTP Banner */}
        {email.status === "SENT" && (
          <div className="mb-6 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-emerald-800">
              <span className="font-semibold">📧 Real SMTP Delivery:</span>
              <span>Delivered via Ethereal Email test servers.</span>
            </div>
            {email.etherealPreviewUrl ? (
              <a
                href={email.etherealPreviewUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium bg-[#00a651] hover:bg-[#008f45] text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <span>Open in Ethereal</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <span className="text-xs text-emerald-600 italic">Preview link loading...</span>
            )}
          </div>
        )}

        {/* Rendered Email Body */}
        <div
          className="text-gray-800 text-[14px] leading-relaxed space-y-4 prose max-w-none mb-10"
          dangerouslySetInnerHTML={{ __html: email.body }}
        />

        {/* Attachments Section */}
        {email.attachments && (email.attachments as any[]).length > 0 && (
          <div className="pt-6 border-t border-gray-100">
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5" />
              <span>Attachments ({(email.attachments as any[]).length})</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(email.attachments as any[]).map((att: any, idx: number) => (
                <div key={idx} className="border border-gray-200 rounded-xl overflow-hidden hover:border-gray-300 transition-colors bg-white">
                  <div className="h-32 bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white relative">
                    <Paperclip className="w-8 h-8 opacity-80" />
                  </div>
                  <div className="p-3">
                    <div className="text-xs font-semibold text-gray-800 truncate">
                      {att.filename || att.name || `Attachment-${idx + 1}`}
                    </div>
                    <div className="text-[11px] text-gray-400 mt-0.5">{att.size || "1.2 MB"}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
