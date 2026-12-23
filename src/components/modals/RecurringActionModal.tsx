import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';

export const RecurringActionModal: React.FC = () => {
  const {
    activeModal,
    activeRecurringEvent,
    recurringActionType,
    closeRecurringModal,
    closeDayInspector,
    deleteEvent,
  } = useApp();

  const [deleteScope, setDeleteScope] = useState<'single' | 'all'>('single');

  useEffect(() => {
    if (activeModal === 'recurring-action') {
      setDeleteScope('single');
    }
  }, [activeModal, activeRecurringEvent?.id]);

  useEffect(() => {
    if (activeModal !== 'recurring-action') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRecurringModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, closeRecurringModal]);

  if (activeModal !== 'recurring-action' || !activeRecurringEvent) return null;

  const handleConfirm = () => {
    if (recurringActionType === 'delete') {
      deleteEvent(Number(activeRecurringEvent.id), deleteScope === 'all');
      if (deleteScope === 'all') {
        closeDayInspector();
      }
    }
    closeRecurringModal();
  };

  return (
    <div
      className="fixed inset-0 z-[10060] bg-black/60 flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={closeRecurringModal}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="recurring-delete-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[340px] rounded-3xl bg-[#28292c] border border-[#3c4043] p-6 space-y-5 shadow-2xl text-[#e8eaed]"
      >
        <h3 id="recurring-delete-title" className="text-[18px] font-medium leading-snug">
          Xóa sự kiện định kỳ
        </h3>

        <div className="space-y-3 text-sm">
          <label className="flex items-center gap-3.5 cursor-pointer select-none">
            <input
              type="radio"
              name="deleteScope"
              checked={deleteScope === 'single'}
              onChange={() => setDeleteScope('single')}
              className="w-4 h-4 accent-[#8AB4F8] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#8AB4F8]"
            />
            <span className="text-[#e8eaed]">Sự kiện này</span>
          </label>

          <label className="flex items-center gap-3.5 cursor-pointer select-none">
            <input
              type="radio"
              name="deleteScope"
              checked={deleteScope === 'all'}
              onChange={() => setDeleteScope('all')}
              className="w-4 h-4 accent-[#8AB4F8] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#8AB4F8]"
            />
            <span className="text-[#e8eaed]">Tất cả sự kiện</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={closeRecurringModal}
            className="h-9 px-4 rounded-full text-sm font-medium text-[#8AB4F8] hover:bg-[#303134] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8AB4F8]"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            autoFocus
            className="h-9 px-6 rounded-full bg-[#8AB4F8] hover:bg-[#aecbfa] text-[#202124] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#28292c]"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
