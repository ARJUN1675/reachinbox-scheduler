import React, { useState } from "react";
import { Clock, Send, ChevronDown, Plus, Slack, Activity, LogOut, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { EmailCounts, SlackStatus } from "../types";

interface SidebarProps {
  activeTab: "scheduled" | "sent" | "queues";
  onTabChange: (tab: "scheduled" | "sent" | "queues") => void;
  onComposeClick: () => void;
  onOpenSlackModal: () => void;
  counts: EmailCounts;
  slackStatus: SlackStatus | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  onComposeClick,
  onOpenSlackModal,
  counts,
  slackStatus,
}) => {
  const { user, logout } = useAuth();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  return (
    <aside className="w-[260px] h-screen bg-white border-r border-gray-100 flex flex-col p-4 select-none shrink-0">
      {/* Top Logo */}
      <div className="flex items-center gap-2 px-2 py-3 mb-3">
        <span className="font-extrabold text-[26px] tracking-tight text-black font-['Plus_Jakarta_Sans']">
          ONE
        </span>
      </div>

      {/* User Profile Card */}
      <div className="relative mb-4">
        <button
          onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
          className="w-full flex items-center justify-between p-2 rounded-xl bg-gray-50/80 hover:bg-gray-100/80 transition-colors text-left border border-gray-100"
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <img
              src={user?.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces"}
              alt={user?.name || "User"}
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-200"
            />
            <div className="truncate">
              <div className="text-[13px] font-semibold text-gray-800 leading-tight truncate">
                {user?.name || "Oliver Brown"}
              </div>
              <div className="text-[11px] text-gray-400 truncate">
                {user?.email || "oliver.brown@domain.io"}
              </div>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-gray-400 shrink-0 ml-1" />
        </button>

        {/* Profile Dropdown */}
        {profileDropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 z-50 text-[13px]">
            <div className="px-3 py-2 border-b border-gray-100">
              <div className="font-medium text-gray-800">{user?.name}</div>
              <div className="text-xs text-gray-500 truncate">{user?.email}</div>
            </div>
            <button
              onClick={() => {
                setProfileDropdownOpen(false);
                onOpenSlackModal();
              }}
              className="w-full text-left px-3 py-2 text-gray-700 hover:bg-gray-50 flex items-center gap-2"
            >
              <Slack className="w-4 h-4 text-[#4A154B]" />
              Slack Alerts
              {slackStatus?.connected ? (
                <span className="ml-auto text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-medium">Connected</span>
              ) : (
                <span className="ml-auto text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">Setup</span>
              )}
            </button>
            <button
              onClick={() => {
                setProfileDropdownOpen(false);
                onTabChange("queues");
              }}
              className="w-full text-left px-3 py-2 text-gray-700 hover:bg-gray-50 flex items-center gap-2"
            >
              <Activity className="w-4 h-4 text-emerald-600" />
              BullMQ Queue Monitor
            </button>
            <button
              onClick={() => {
                setProfileDropdownOpen(false);
                logout();
              }}
              className="w-full text-left px-3 py-2 text-red-600 hover:bg-red-50 flex items-center gap-2 border-t border-gray-100"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        )}
      </div>

      {/* Compose Button (Figma style: rounded pill, white background, green border, green text) */}
      <button
        onClick={onComposeClick}
        className="w-full py-2.5 px-4 rounded-full border border-[#00a651] text-[#00a651] hover:bg-[#00a651]/5 text-[14px] font-medium transition-colors flex items-center justify-center gap-2 mb-6 shadow-sm"
      >
        <Plus className="w-4 h-4 stroke-[2.5]" />
        Compose
      </button>

      {/* CORE Section */}
      <div className="text-[11px] font-bold tracking-wider text-gray-400 uppercase px-3 mb-2">
        CORE
      </div>

      {/* Navigation items */}
      <nav className="space-y-1">
        {/* Scheduled Tab */}
        <button
          onClick={() => onTabChange("scheduled")}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] transition-colors ${
            activeTab === "scheduled"
              ? "bg-[#e8f8f0] text-gray-900 font-semibold"
              : "text-gray-600 hover:bg-gray-50 font-normal"
          }`}
        >
          <div className="flex items-center gap-3">
            <Clock className={`w-4 h-4 ${activeTab === "scheduled" ? "text-gray-900" : "text-gray-500"}`} />
            <span>Scheduled</span>
          </div>
          <span className="text-[12px] text-gray-500 font-normal">
            {counts.scheduled}
          </span>
        </button>

        {/* Sent Tab */}
        <button
          onClick={() => onTabChange("sent")}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] transition-colors ${
            activeTab === "sent"
              ? "bg-[#e8f8f0] text-gray-900 font-semibold"
              : "text-gray-600 hover:bg-gray-50 font-normal"
          }`}
        >
          <div className="flex items-center gap-3">
            <Send className={`w-4 h-4 ${activeTab === "sent" ? "text-gray-900" : "text-gray-500"}`} />
            <span>Sent</span>
          </div>
          <span className="text-[12px] text-gray-500 font-normal">
            {counts.sent}
          </span>
        </button>
      </nav>

      {/* Bottom Integrations Card */}
      <div className="mt-auto pt-4 border-t border-gray-100 space-y-2">
        <button
          onClick={onOpenSlackModal}
          className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-50 transition-colors text-left text-xs text-gray-600"
        >
          <div className="flex items-center gap-2">
            <Slack className="w-4 h-4 text-[#4A154B]" />
            <span>Slack Rate-Limit Alert</span>
          </div>
          {slackStatus?.connected ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-amber-400" />
          )}
        </button>

        <button
          onClick={() => onTabChange("queues")}
          className={`w-full flex items-center justify-between p-2.5 rounded-lg transition-colors text-left text-xs ${
            activeTab === "queues" ? "bg-[#e8f8f0] text-gray-900 font-medium" : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" />
            <span>BullMQ Live Dashboard</span>
          </div>
          <span className="text-[10px] bg-emerald-50 text-emerald-700 px-1 py-0.5 rounded font-mono">Live</span>
        </button>
      </div>
    </aside>
  );
};
