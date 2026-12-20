import {
  BarChart3,
  Calendar,
  Compass,
  Film,
  Image as ImageIcon,
  LayoutDashboard,
  Lightbulb,
  Link2,
  LogOut,
  X,
} from 'lucide-react';
import { STUDIO_ASSETS, type AppView } from '../types/channel';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  userEmail: string;
  userName: string;
  youtubeConnected: boolean;
  checklistDone: number;
  checklistTotal: number;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'setup', label: 'Launch Setup', icon: Compass },
  { id: 'ideas', label: 'Ideas & Partner', icon: Lightbulb },
  { id: 'studio', label: 'Production Studio', icon: Film },
  { id: 'artwork', label: 'Artwork Lab', icon: ImageIcon },
  { id: 'calendar', label: 'Publish Calendar', icon: Calendar },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'youtube', label: 'YouTube Sync', icon: Link2 },
];

export function Sidebar({
  activeView,
  onSelectView,
  userEmail,
  userName,
  youtubeConnected,
  checklistDone,
  checklistTotal,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sidebarBody = (
    <div className="h-full flex flex-col bg-white border-r border-[#E7E2D8] w-[256px]">
      <div className="px-5 py-5 border-b border-[#E7E2D8] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={STUDIO_ASSETS.avatarStarter}
            alt="The child in me emblem"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-[#E7E2D8] shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display text-base font-semibold text-[#1F2421] leading-tight truncate">
              The child in me
            </div>
            <div className="text-[11px] text-[#5C635D] truncate">
              All-ages studio
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-[#5C635D] hover:text-[#1F2421] rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#1F4E46] text-white font-medium'
                  : 'text-[#5C635D] hover:bg-[#F3EFE7] hover:text-[#1F2421] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'setup' && checklistTotal > 0 && (
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    active ? 'text-white/80' : 'text-[#5C635D]'
                  }`}
                >
                  {checklistDone}/{checklistTotal}
                </span>
              )}
              {item.id === 'youtube' && (
                <span
                  className={`text-[11px] shrink-0 ${
                    active
                      ? 'text-white/80'
                      : youtubeConnected
                        ? 'text-[#2E6F40]'
                        : 'text-[#5C635D]'
                  }`}
                >
                  {youtubeConnected ? 'Live' : 'Off'}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-[#E7E2D8] space-y-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#1F2421] truncate">
            {userName || 'Creator'}
          </div>
          <div className="text-[11px] text-[#5C635D] truncate">{userEmail}</div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#5C635D] hover:text-[#1F2421] hover:bg-[#F3EFE7] rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-[256px]">
        {sidebarBody}
      </aside>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-[#1F2421]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
