import React from "react";
import { ArrowLeft, Star, Archive, Trash2, ChevronDown, ExternalLink, Paperclip, Clock } from "lucide-react";
import { EmailJob } from "../types";

interface EmailDetailProps {
  email: EmailJob;
  onBack: () => void;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onDelete?: (id: string) => void;
}

export const EmailDetail: React.FC<EmailDetailProps> = ({
  email,
  onBack,
  onToggleStar,
  onDelete,
}) => {
  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
    } catch {
      return dateStr;
    }
  };

  const senderInitial = (email.senderName || email.senderEmail || "A").charAt(0).toUpperCase();

  return (
    <div className="flex-1 bg-white flex flex-col h-[calc(100vh-64px)] overflow-y-auto">
      {/* Top action header (matching Figma Screenshot 5) */}
      <div className="h-[60px] border-b border-gray-100 px-6 flex items-center justify-between shrink-0 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3 overflow-hidden mr-4">
          <button
            onClick={onBack}
            className="p-1 hover:bg-gray-100 rounded text-gray-700 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[16px] font-semibold text-gray-900 truncate tracking-tight">
            {email.subject}
            <span className="text-gray-400 font-normal ml-2 text-xs">| {email.id.substring(0, 14)}</span>
          </h1>
        </div>

        <div className="flex items-center gap-2 text-gray-400 shrink-0">
          <button
            onClick={(e) => onToggleStar(email.id, e)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors hover:text-amber-400"
          >
            <Star
              className={`w-4 h-4 ${
                email.starred ? "fill-amber-400 text-amber-400" : ""
              }`}
            />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded-full transition-colors hover:text-gray-700">
            <Archive className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDelete && onDelete(email.id)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors hover:text-red-600"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Email View */}
      <div className="max-w-4xl w-full mx-auto p-8 sm:p-10 flex-1">
        {/* Sender Info Row */}
        <div className="flex items-start justify-between mb-8">
          <div className="flex items-start gap-4">
            {/* Green Initial Avatar (matching Figma 'A') */}
            <div className="w-10 h-10 rounded-full bg-[#00a651] text-white flex items-center justify-center font-semibold text-[15px] shrink-0 shadow-sm">
              {senderInitial}
            </div>

            <div>
              <div className="text-[15px] font-semibold text-gray-900 leading-tight">
                {email.senderName || "Amanda Clark"}{" "}
                <span className="text-xs font-normal text-gray-400 ml-1">
                  &lt;{email.senderEmail}&gt;
                </span>
              </div>

              <div className="flex items-center gap-1 text-xs text-gray-400 mt-1 cursor-pointer hover:text-gray-600">
                <span>to {email.recipientName || email.recipientEmail}</span>
                <ChevronDown className="w-3 h-3" />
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
          </div>
        </div>

        {/* Ethereal Real SMTP Banner */}
        {email.etherealPreviewUrl && (
          <div className="mb-6 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-emerald-800">
              <span className="font-semibold">?? Fake SMTP Test Inbox:</span>
              <span>Delivered via Ethereal Email test servers.</span>
            </div>
            <a
              href={email.etherealPreviewUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium bg-[#00a651] hover:bg-[#008f45] text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <span>Open in Ethereal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Rendered Email Body */}
        <div
          className="text-gray-800 text-[14px] leading-relaxed space-y-4 prose max-w-none mb-10"
          dangerouslySetInnerHTML={{ __html: email.body }}
        />

        {/* Attachments Section (matching Figma Screenshot 5: Tennis_Coach_Profile cards) */}
        <div className="pt-6 border-t border-gray-100">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
            <Paperclip className="w-3.5 h-3.5" />
            <span>Attachments (2)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Attachment Card 1 */}
            <div className="border border-gray-200 rounded-xl overflow-hidden hover:border-gray-300 transition-colors bg-white">
              <div className="h-32 bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center text-white relative">
                <span className="text-4xl">??</span>
              </div>
              <div className="p-3">
                <div className="text-xs font-semibold text-gray-800 truncate">
                  Tennis_Coach_Profile.png
                </div>
                <div className="text-[11px] text-gray-400 mt-0.5">1.2 MB</div>
              </div>
            </div>

            {/* Attachment Card 2 */}
            <div className="border border-gray-200 rounded-xl overflow-hidden hover:border-gray-300 transition-colors bg-white">
              <div className="h-32 bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white relative">
                <span className="text-4xl">??</span>
              </div>
              <div className="p-3">
                <div className="text-xs font-semibold text-gray-800 truncate">
                  Tennis_Coach_Profile2.png
                </div>
                <div className="text-[11px] text-gray-400 mt-0.5">1.2 MB</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
