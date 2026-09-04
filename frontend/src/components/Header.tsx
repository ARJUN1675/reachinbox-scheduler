import React from "react";
import { Search, SlidersHorizontal, RefreshCw } from "lucide-react";

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  onRefresh,
  isRefreshing,
}) => {
  return (
    <header className="h-[64px] border-b border-gray-100 bg-white flex items-center px-6 justify-between shrink-0">
      <div className="flex items-center gap-4 flex-1 max-w-[620px]">
        {/* Search input pill */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search (Elasticsearch powered)"
            className="w-full bg-[#f3f4f6] text-gray-800 placeholder-gray-400 text-[13px] rounded-full pl-9 pr-4 py-2 border border-transparent focus:border-gray-200 focus:bg-white focus:outline-none transition-colors"
          />
        </div>

        {/* Filter and Refresh Icons */}
        <div className="flex items-center gap-1 shrink-0 text-gray-500">
          <button
            title="Filter options"
            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-gray-600"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            onClick={onRefresh}
            title="Refresh emails"
            className={`p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-gray-600 ${
              isRefreshing ? "animate-spin text-emerald-600" : ""
            }`}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
