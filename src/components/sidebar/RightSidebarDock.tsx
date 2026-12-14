import React from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { PanelRightOpen, PanelRightClose, CheckSquare, Lightbulb, Users } from 'lucide-react';

export const RightSidebarDock: React.FC = () => {
  const { isRightSidebarOpen, rightSidebarTab, openRightSidebarTab, toggleRightSidebar, tasksData } = useApp();
  const { t } = useLanguage();

  const pendingCount = tasksData.filter((t) => !t.completed).length;

  return (
    <div className="w-14 flex-shrink-0 h-full border-l border-[var(--border-grid)] bg-[var(--surface-container-low)] flex flex-col items-center justify-start py-3 px-1.5 z-20 select-none space-y-4">
      {/* 1. Google Tasks Companion App Icon */}
      <button
        onClick={() => openRightSidebarTab('tasks')}
        className={`w-10 h-10 rounded-full transition-colors flex items-center justify-center cursor-pointer relative ${
          isRightSidebarOpen && rightSidebarTab === 'tasks'
            ? 'bg-[var(--surface-container-high)] text-[var(--text-primary)]'
            : 'hover:bg-[var(--surface-container-high)] text-[var(--text-secondary)]'
        }`}
        title={t('sidebar.dockTasks') || 'Google Tasks'}
      >
        <div className="w-7 h-7 rounded-full bg-[var(--google-blue-primary)] flex items-center justify-center text-white shadow-xs">
          <CheckSquare className="w-4 h-4" />
        </div>
        {pendingCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#c5221f] text-white text-[11px] font-bold flex items-center justify-center">
            {pendingCount > 99 ? '99+' : pendingCount}
          </span>
        )}
        {isRightSidebarOpen && rightSidebarTab === 'tasks' && (
          <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r bg-[var(--google-blue-primary)]" />
        )}
      </button>

      {/* 2. Google Keep & Routine Icon (Lucide Lightbulb) */}
      <button
        onClick={() => openRightSidebarTab('notes-routine')}
        className={`w-10 h-10 rounded-full transition-colors flex items-center justify-center cursor-pointer relative ${
          isRightSidebarOpen && rightSidebarTab === 'notes-routine'
            ? 'bg-[var(--surface-container-high)] text-[#FDD663]'
            : 'hover:bg-[var(--surface-container-high)] text-[#FDD663]'
        }`}
        title="Ghi chú & Routine"
      >
        <Lightbulb className="w-5 h-5 text-[#FDD663]" />
        {isRightSidebarOpen && rightSidebarTab === 'notes-routine' && (
          <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r bg-[#FDD663]" />
        )}
      </button>

      {/* 3. Google Contacts Icon (Lucide Users) */}
      <button
        onClick={() => openRightSidebarTab('contacts')}
        className={`w-10 h-10 rounded-full transition-colors flex items-center justify-center cursor-pointer relative ${
          isRightSidebarOpen && rightSidebarTab === 'contacts'
            ? 'bg-[var(--surface-container-high)] text-[#81C995]'
            : 'hover:bg-[var(--surface-container-high)] text-[#81C995]'
        }`}
        title="Danh bạ & Nhóm"
      >
        <Users className="w-5 h-5 text-[#81C995]" />
        {isRightSidebarOpen && rightSidebarTab === 'contacts' && (
          <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r bg-[#81C995]" />
        )}
      </button>

      <div className="w-6 h-[1px] bg-[var(--border-grid)]" />

      {/* 4. Expand / Collapse Button */}
      <button
        onClick={toggleRightSidebar}
        className="w-8 h-8 rounded-full hover:bg-[var(--surface-container-high)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer mt-auto"
        title={isRightSidebarOpen ? (t('sidebar.collapseRight') || 'Thu gọn bảng') : (t('sidebar.expandRight') || 'Mở rộng bảng')}
      >
        {isRightSidebarOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
      </button>
    </div>
  );
};

