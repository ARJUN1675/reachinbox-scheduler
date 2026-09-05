import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "./context/AuthContext";
import { LoginScreen } from "./components/LoginScreen";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { EmailList } from "./components/EmailList";
import { EmailDetail } from "./components/EmailDetail";
import { ComposeModal } from "./components/ComposeModal";
import { SlackModal } from "./components/SlackModal";
import { QueueBoard } from "./components/QueueBoard";
import { emailApi, slackApi } from "./lib/api";
import { EmailJob, EmailCounts, SlackStatus } from "./types";

export const App: React.FC = () => {
  const { user, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<"scheduled" | "sent" | "queues">("scheduled");
  const [selectedEmail, setSelectedEmail] = useState<EmailJob | null>(null);
  const [emails, setEmails] = useState<EmailJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [counts, setCounts] = useState<EmailCounts>({ scheduled: 0, sent: 0 });
  const [slackStatus, setSlackStatus] = useState<SlackStatus | null>(null);

  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [isSlackModalOpen, setIsSlackModalOpen] = useState(false);

  // Fetch counts
  const loadCounts = useCallback(async () => {
    try {
      const res = await emailApi.getCounts();
      setCounts(res);
    } catch (err) {
      console.error("Failed to load counts:", err);
    }
  }, []);

  // Fetch emails
  const loadEmails = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setIsRefreshing(true);
      else setLoading(true);

      try {
        if (searchQuery.trim().length > 0) {
          // Query Elasticsearch endpoint
          const res = await emailApi.search(
            searchQuery.trim(),
            activeTab === "scheduled" ? "SCHEDULED" : activeTab === "sent" ? "SENT" : undefined
          );
          setEmails(res.emails);
        } else if (activeTab === "scheduled") {
          const res = await emailApi.getScheduled();
          setEmails(res.emails);
        } else if (activeTab === "sent") {
          const res = await emailApi.getSent();
          setEmails(res.emails);
        }
        await loadCounts();
      } catch (err) {
        console.error("Failed to load emails:", err);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [activeTab, searchQuery, loadCounts]
  );

  // Fetch Slack status
  useEffect(() => {
    if (user) {
      slackApi.getStatus().then(setSlackStatus).catch(console.error);
    }
  }, [user]);

  // Load emails when activeTab or user changes
  useEffect(() => {
    if (user && activeTab !== "queues") {
      loadEmails();
    }
  }, [user, activeTab, loadEmails]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      if (user && activeTab !== "queues") {
        loadEmails();
      }
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Auto-refresh periodically for scheduled -> sent transitions
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      loadCounts();
      if (activeTab === "scheduled") {
        emailApi.getScheduled().then((res) => setEmails(res.emails)).catch(() => {});
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [user, activeTab, loadCounts]);

  const handleToggleStar = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await emailApi.toggleStar(id);
      setEmails((prev) =>
        prev.map((m) => (m.id === id ? { ...m, starred: res.starred } : m))
      );
      if (selectedEmail && selectedEmail.id === id) {
        setSelectedEmail((prev) => (prev ? { ...prev, starred: res.starred } : null));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancelScheduled = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to cancel this scheduled email?")) return;
    try {
      await emailApi.cancel(id);
      await loadEmails();
    } catch (err: any) {
      alert(err.message || "Failed to cancel");
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fafafa]">
        <div className="w-8 h-8 border-4 border-[#00a651] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white">
      {/* Left Sidebar matching Figma */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setSelectedEmail(null);
        }}
        onComposeClick={() => setIsComposeOpen(true)}
        onOpenSlackModal={() => setIsSlackModalOpen(true)}
        counts={counts}
        slackStatus={slackStatus}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <Header
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRefresh={() => loadEmails(true)}
          isRefreshing={isRefreshing}
        />

        {/* Dynamic Content Pane */}
        {selectedEmail ? (
          <EmailDetail
            email={selectedEmail}
            onBack={() => setSelectedEmail(null)}
            onToggleStar={handleToggleStar}
            onCancel={handleCancelScheduled}
          />
        ) : activeTab === "queues" ? (
          <QueueBoard />
        ) : (
          <div className="flex-1 overflow-y-auto">
            <EmailList
              emails={emails}
              loading={loading}
              type={activeTab}
              onSelectEmail={(email) => setSelectedEmail(email)}
              onToggleStar={handleToggleStar}
              onCancelScheduled={handleCancelScheduled}
              onComposeClick={() => setIsComposeOpen(true)}
            />
          </div>
        )}
      </div>

      {/* Compose Modal */}
      <ComposeModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSuccess={(isSentNow?: boolean) => {
          if (isSentNow) {
            setActiveTab("sent");
          } else {
            setActiveTab("scheduled");
          }
          loadEmails();
        }}
      />

      {/* Slack Connect Modal */}
      <SlackModal
        isOpen={isSlackModalOpen}
        onClose={() => setIsSlackModalOpen(false)}
        onStatusChange={setSlackStatus}
      />
    </div>
  );
};

export default App;
