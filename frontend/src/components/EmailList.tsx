import React from "react";
import { Clock, Star, ExternalLink, Trash2, Mail } from "lucide-react";
import { EmailJob } from "../types";

interface EmailListProps {
  emails: EmailJob[];
  loading: boolean;
  type: "scheduled" | "sent";
  onSelectEmail: (email: EmailJob) => void;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onCancelScheduled?: (id: string, e: React.MouseEvent) => void;
  onComposeClick: () => void;
}

export const EmailList: React.FC<EmailListProps> = ({
  emails,
  loading,
  type,
  onSelectEmail,
  onToggleStar,
  onCancelScheduled,
  onComposeClick,
}) => {
  // Format date like Figma: "Tue 9:15:12 AM" or "Nov 3, 10:23 AM"
  const formatScheduledTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const day = days[date.getDay()];
      const timeStr = date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
      return `${day} ${timeStr}`;
    } catch {
      return dateStr;
    }
  };

  const cleanSnippet = (htmlOrText: string) => {
    const plain = htmlOrText.replace(/<[^>]*>?/gm, "").trim();
    return plain.length > 90 ? plain.substring(0, 90) + "..." : plain;
  };

  if (loading) {
    return (
      <div className="p-6 space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 bg-gray-100 animate-pulse rounded-lg w-full" />
        ))}
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="h-[calc(100vh-140px)] flex flex-col items-center justify-center text-center p-8">
        <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mb-4">
          <Mail className="w-6 h-6 text-[#00a651]" />
        </div>
        <h3 className="text-base font-semibold text-gray-800 mb-1">
          No {type === "scheduled" ? "scheduled" : "sent"} emails found
        </h3>
        <p className="text-sm text-gray-500 max-w-sm mb-6">
          {type === "scheduled"
            ? "You don't have any delayed emails queued. Click compose to schedule your first email!"
            : "No emails have been delivered yet. Scheduled emails will appear here once sent."}
        </p>
        <button
          onClick={onComposeClick}
          className="px-5 py-2.5 bg-[#00a651] hover:bg-[#008f45] text-white text-sm font-medium rounded-lg transition-colors shadow-sm"
        >
          Compose New Email
        </button>
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-100 bg-white min-h-[calc(100vh-64px)]">
      {emails.map((email) => {
        const isScheduled = email.status === "SCHEDULED" || email.status === "PROCESSING";

        return (
          <div
            key={email.id}
            onClick={() => onSelectEmail(email)}
            className="flex items-center justify-between px-6 py-3.5 hover:bg-gray-50/80 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1 mr-4">
              {/* Recipient info: "To: John Smith" */}
              <div className="w-[180px] shrink-0">
                <span className="text-[13px] font-semibold text-gray-900 truncate block">
                  To: {email.recipientName || email.recipientEmail}
                </span>
              </div>

              {/* Status Badge */}
              {isScheduled ? (
                // Orange Figma scheduled badge: [clock] Tue 9:15:12 AM
                <div className="shrink-0 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ffedd5] text-[#ea580c] text-[11px] font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatScheduledTime(email.scheduledFor)}</span>
                </div>
              ) : (
                // Sent badge: [Sent]
                <div className="shrink-0 px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium">
                  Sent
                </div>
              )}

              {/* Subject & snippet */}
              <div className="text-[13px] text-gray-600 truncate flex-1 flex items-center gap-1.5">
                <span className="font-semibold text-gray-900 truncate shrink-0">
                  {email.subject}
                </span>
                <span className="text-gray-400 shrink-0">-</span>
                <span className="text-gray-500 truncate">
                  {cleanSnippet(email.body)}
                </span>
              </div>
            </div>

            {/* Right Action Icons */}
            <div className="flex items-center gap-3 shrink-0">
              {/* Ethereal Mailbox Link */}
              {email.etherealPreviewUrl && (
                <a
                  href={email.etherealPreviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title="Open real preview in Ethereal Mailbox"
                  className="text-xs text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded flex items-center gap-1 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span className="hidden sm:inline">Ethereal</span>
                </a>
              )}

              {/* Cancel button if scheduled */}
              {isScheduled && onCancelScheduled && (
                <button
                  onClick={(e) => onCancelScheduled(email.id, e)}
                  title="Cancel scheduled send"
                  className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-600 p-1 rounded transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              {/* Star Icon (Figma screenshot) */}
              <button
                onClick={(e) => onToggleStar(email.id, e)}
                title={email.starred ? "Unstar" : "Star"}
                className="text-gray-300 hover:text-amber-400 transition-colors p-1"
              >
                <Star
                  className={`w-4 h-4 ${
                    email.starred ? "fill-amber-400 text-amber-400" : "stroke-[1.5]"
                  }`}
                />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
