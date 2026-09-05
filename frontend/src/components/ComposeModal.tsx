import React, { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Paperclip,
  Clock,
  ChevronDown,
  Calendar as CalendarIcon,
  RotateCcw,
  RotateCw,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  ListOrdered,
  Indent,
  Outdent,
  Quote,
  Strikethrough,
  Link,
  Upload,
  Check,
  X,
} from "lucide-react";
import { Sender } from "../types";
import { senderApi, emailApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (isSentNow?: boolean) => void;
}

export const ComposeModal: React.FC<ComposeModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { user } = useAuth();
  const [senders, setSenders] = useState<Sender[]>([]);
  const [selectedSender, setSelectedSender] = useState<string>(user?.email || "oliver.brown@domain.io");
  const [recipient, setRecipient] = useState("");
  const [recipientsList, setRecipientsList] = useState<Array<{ email: string; name?: string }>>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [delayBetweenSeconds, setDelayBetweenSeconds] = useState<number>(2);
  const [hourlyLimit, setHourlyLimit] = useState<number>(50);

  // Send Later popover state
  const [showSendLater, setShowSendLater] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState<string>("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      senderApi
        .getSenders()
        .then((res) => {
          setSenders(res.senders);
          if (res.senders.length > 0) {
            const userSender = user?.email && res.senders.find((s) => s.email === user.email);
            if (userSender) {
              setSelectedSender(userSender.email);
            } else if (!selectedSender) {
              setSelectedSender(res.senders[0].email);
            }
          }
        })
        .catch(console.error);
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  // CSV Lead Upload Handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;

      // Extract emails using regex across CSV or text
      const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi;
      const matches = content.match(emailRegex);

      if (matches && matches.length > 0) {
        const uniqueEmails = Array.from(new Set(matches));
        const parsed = uniqueEmails.map((email) => ({
          email,
          name: email.split("@")[0].replace(".", " "),
        }));

        setRecipientsList(parsed);
        setRecipient(`${parsed.length} email leads detected (${file.name})`);
      } else {
        alert("No valid email addresses found in the uploaded file.");
      }
    };
    reader.readAsText(file);
  };

  // Helper for quick schedule presets
  const handlePresetSelect = (preset: "tomorrow" | "tomorrow_10am" | "tomorrow_11am" | "tomorrow_3pm") => {
    const target = new Date();
    target.setDate(target.getDate() + 1);

    switch (preset) {
      case "tomorrow":
        target.setHours(9, 0, 0, 0);
        break;
      case "tomorrow_10am":
        target.setHours(10, 0, 0, 0);
        break;
      case "tomorrow_11am":
        target.setHours(11, 0, 0, 0);
        break;
      case "tomorrow_3pm":
        target.setHours(15, 0, 0, 0);
        break;
    }

    // Format to datetime-local string (YYYY-MM-DDTHH:mm)
    const localIso = new Date(target.getTime() - target.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setScheduledDateTime(localIso);
  };

  const handleSubmit = async () => {
    if (!selectedSender) {
      setError("Please select a sender email.");
      return;
    }
    if (!recipient && recipientsList.length === 0) {
      setError("Please specify at least one recipient email or upload leads.");
      return;
    }
    if (!subject.trim()) {
      setError("Please provide a subject.");
      return;
    }
    if (!body.trim()) {
      setError("Please write an email body.");
      return;
    }

    setIsSending(true);
    setError("");

    try {
      const scheduledFor = scheduledDateTime ? new Date(scheduledDateTime).toISOString() : new Date().toISOString();

      if (recipientsList.length > 0) {
        // Bulk batch schedule
        await emailApi.schedule({
          senderEmail: selectedSender,
          recipients: recipientsList,
          subject,
          body,
          scheduledFor,
          delayBetweenSeconds,
          hourlyLimit,
        });
      } else {
        // Single schedule
        await emailApi.schedule({
          senderEmail: selectedSender,
          recipientEmail: recipient.trim(),
          subject,
          body,
          scheduledFor,
          delayBetweenSeconds,
          hourlyLimit,
        });
      }

      const isSentNow = !scheduledDateTime;
      onSuccess(isSentNow);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || "Failed to schedule email");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-[960px] h-[85vh] rounded-xl shadow-2xl flex flex-col overflow-hidden relative">
        {/* Header (matching Figma Screenshot 3) */}
        <div className="h-[60px] border-b border-gray-100 flex items-center justify-between px-6 shrink-0 bg-white">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-1 text-gray-700 hover:text-gray-900 rounded transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-[17px] font-semibold text-gray-900">Compose New Email</h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Lead Upload / Attachment Button */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".csv,.txt"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Upload CSV / Text Leads"
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors flex items-center gap-1.5 text-xs font-medium"
            >
              <Paperclip className="w-4 h-4 rotate-45" />
              <span className="hidden sm:inline">Upload Leads</span>
            </button>

            {/* Schedule Clock Button */}
            <button
              onClick={() => setShowSendLater(!showSendLater)}
              title="Schedule Send Time"
              className={`p-2 rounded-full transition-colors ${
                scheduledDateTime
                  ? "bg-[#ffedd5] text-[#ea580c]"
                  : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
              }`}
            >
              <Clock className="w-4 h-4" />
            </button>

            {/* Send Pill Button (Figma: green outlined pill) */}
            <button
              onClick={handleSubmit}
              disabled={isSending}
              className="px-6 py-1.5 rounded-full border border-[#00a651] text-[#00a651] hover:bg-[#00a651] hover:text-white transition-all text-sm font-medium disabled:opacity-50"
            >
              {isSending ? "Scheduling..." : scheduledDateTime ? "Schedule" : "Send"}
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 text-xs px-6 py-2 border-b border-red-100 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError("")}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Form Body */}
        <div className="flex-1 flex flex-col p-6 overflow-y-auto relative">
          {/* From Selector */}
          <div className="flex items-center py-2 border-b border-gray-100 text-[13px]">
            <span className="w-20 text-gray-400 font-medium">From</span>
            <div className="relative inline-block">
              <select
                value={selectedSender}
                onChange={(e) => setSelectedSender(e.target.value)}
                className="appearance-none bg-gray-50 text-gray-800 font-medium py-1 px-3 pr-8 rounded-full border border-gray-200 outline-none cursor-pointer text-[13px]"
              >
                {senders.map((s) => (
                  <option key={s.id} value={s.email}>
                    {s.name ? `${s.name} (${s.email})` : s.email}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* To Input */}
          <div className="flex items-center py-2.5 border-b border-gray-100 text-[13px]">
            <span className="w-20 text-gray-400 font-medium">To</span>
            <div className="flex-1 flex items-center gap-2">
              <input
                type="text"
                value={recipient}
                onChange={(e) => {
                  setRecipient(e.target.value);
                  setRecipientsList([]);
                }}
                placeholder="recipient@example.com or upload CSV list"
                className="flex-1 outline-none text-gray-800 placeholder-gray-400 text-[13px]"
              />
              {recipientsList.length > 0 && (
                <span className="bg-emerald-50 text-emerald-700 text-xs px-2.5 py-0.5 rounded-full font-medium flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  {recipientsList.length} leads loaded
                </span>
              )}
            </div>
          </div>

          {/* Subject Input */}
          <div className="flex items-center py-2.5 border-b border-gray-100 text-[13px]">
            <span className="w-20 text-gray-400 font-medium">Subject</span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="flex-1 outline-none text-gray-800 placeholder-gray-400 text-[13px] font-medium"
            />
          </div>

          {/* Inline Throttling & Rate Limit Controls (Figma screenshot: Delay between 2 emails [ 00 ] Hourly Limit [ 00 ]) */}
          <div className="flex flex-wrap items-center gap-6 py-3 border-b border-gray-100 text-[13px]">
            <div className="flex items-center gap-3">
              <span className="text-gray-500 font-medium">Delay between 2 emails</span>
              <div className="flex items-center">
                <input
                  type="number"
                  min="0"
                  value={delayBetweenSeconds}
                  onChange={(e) => setDelayBetweenSeconds(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-14 px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-center font-mono text-xs font-semibold text-gray-800 outline-none"
                />
                <span className="text-xs text-gray-400 ml-1.5">sec</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-gray-500 font-medium">Hourly Limit</span>
              <div className="flex items-center">
                <input
                  type="number"
                  min="1"
                  value={hourlyLimit}
                  onChange={(e) => setHourlyLimit(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-14 px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-center font-mono text-xs font-semibold text-gray-800 outline-none"
                />
                <span className="text-xs text-gray-400 ml-1.5">emails/hr</span>
              </div>
            </div>
          </div>

          {/* Body Textarea */}
          <div className="flex-1 py-4 flex flex-col">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type Your Reply..."
              className="w-full flex-1 resize-none outline-none text-[14px] text-gray-800 placeholder-gray-400 leading-relaxed font-sans"
            />
          </div>

          {/* Rich Editor Formatting Toolbar (matching Figma Screenshot 3 bottom toolbar) */}
          <div className="h-10 border-t border-gray-100 flex items-center gap-1 text-gray-500 shrink-0 pt-2 overflow-x-auto">
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700">
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <div className="w-[1px] h-4 bg-gray-200 mx-1" />
            <span className="text-xs font-serif font-bold text-gray-500 px-1">TT</span>
            <div className="w-[1px] h-4 bg-gray-200 mx-1" />
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
            <div className="w-[1px] h-4 bg-gray-200 mx-1" />
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <AlignRight className="w-3.5 h-3.5" />
            </button>
            <div className="w-[1px] h-4 bg-gray-200 mx-1" />
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <List className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <Outdent className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <Indent className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <Quote className="w-3.5 h-3.5" />
            </button>
            <button className="p-1.5 hover:bg-gray-100 rounded text-gray-600">
              <Link className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* "Send Later" Popover (matching Figma Screenshot 3 right popover) */}
          {showSendLater && (
            <div className="absolute right-6 top-4 w-[280px] bg-white border border-gray-200 rounded-2xl shadow-xl p-5 z-40 animate-in fade-in zoom-in-95">
              <div className="text-[15px] font-semibold text-gray-900 mb-4">Send Later</div>

              {/* Date & Time Picker */}
              <div className="relative mb-4">
                <input
                  type="datetime-local"
                  value={scheduledDateTime}
                  onChange={(e) => setScheduledDateTime(e.target.value)}
                  className="w-full text-xs bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-gray-800 outline-none"
                />
              </div>

              {/* Quick Presets matching Figma */}
              <div className="space-y-2 mb-6 text-[13px] text-gray-600">
                <button
                  type="button"
                  onClick={() => handlePresetSelect("tomorrow")}
                  className="w-full text-left py-1 hover:text-gray-900 transition-colors"
                >
                  Tomorrow
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetSelect("tomorrow_10am")}
                  className="w-full text-left py-1 hover:text-gray-900 transition-colors"
                >
                  Tomorrow, 10:00 AM
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetSelect("tomorrow_11am")}
                  className="w-full text-left py-1 hover:text-gray-900 transition-colors"
                >
                  Tomorrow, 11:00 AM
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetSelect("tomorrow_3pm")}
                  className="w-full text-left py-1 hover:text-gray-900 transition-colors"
                >
                  Tomorrow, 3:00 PM
                </button>
              </div>

              {/* Bottom Buttons */}
              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setScheduledDateTime("");
                    setShowSendLater(false);
                  }}
                  className="text-xs text-gray-500 hover:text-gray-800 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setShowSendLater(false)}
                  className="px-4 py-1.5 rounded-full border border-[#00a651] text-[#00a651] hover:bg-[#00a651] hover:text-white transition-colors text-xs font-medium"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
