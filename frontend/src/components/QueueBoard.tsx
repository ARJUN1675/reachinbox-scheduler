import React from "react";
import { ExternalLink, RefreshCw, Activity, CheckCircle, Clock, AlertCircle } from "lucide-react";

export const QueueBoard: React.FC = () => {
  const backendBase = import.meta.env.VITE_API_BASE_URL
    ? import.meta.env.VITE_API_BASE_URL.replace(/\/api\/?$/, "")
    : (import.meta.env.DEV ? "http://localhost:5000" : "https://reachinbox-scheduler-production-1b5f.up.railway.app");
  
  const bullBoardUrl = `${backendBase}/admin/queues`;

  return (
    <div className="flex-1 bg-gray-50 flex flex-col h-[calc(100vh-64px)] overflow-hidden">
      {/* Top Banner */}
      <div className="h-[52px] bg-white border-b border-gray-200 px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-600" />
          <span className="text-sm font-semibold text-gray-800">
            BullMQ Live Job Scheduler Queue
          </span>
          <span className="text-[11px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-medium">
            Redis-Backed (Port 6379)
          </span>
        </div>

        <div className="flex items-center gap-3">
          <a
            href={bullBoardUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-[#00a651] hover:text-[#008f45] flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition-colors"
          >
            <span>Open in Full Tab</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Embedded Live Bull-Board Iframe */}
      <div className="flex-1 w-full h-full bg-white relative">
        <iframe
          src={bullBoardUrl}
          title="BullMQ Dashboard"
          className="w-full h-full border-none"
        />
      </div>
    </div>
  );
};
