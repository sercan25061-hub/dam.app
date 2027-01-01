import React from 'react';
import { Home, FolderKanban, Timer, ClipboardList, Wrench } from 'lucide-react';
import type { TabId } from '../../types';

interface Props {
  active: TabId;
  onSelect: (tab: TabId) => void;
}

export const BottomDock: React.FC<Props> = ({ active, onSelect }) => {
  const item = (id: TabId, label: string, Icon: React.ComponentType<{ className?: string }>) => {
    const on = active === id;
    return (
      <button
        type="button"
        onClick={() => onSelect(id)}
        className="flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 cursor-pointer transition-colors"
        style={{ color: on ? '#FFFFFF' : '#7E86A3' }}
        aria-current={on ? 'page' : undefined}
      >
        <Icon className="w-5 h-5" />
        <span className="text-[10.5px] font-bold leading-none">{label}</span>
      </button>
    );
  };

  return (
    <div
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-3 pt-2 pointer-events-none"
      style={{
        background: 'linear-gradient(180deg, rgba(5,6,12,0) 0%, rgba(5,6,12,0.9) 45%, #05060C 100%)',
      }}
    >
      <nav
        aria-label="Mobil menü"
        className="pointer-events-auto mx-auto max-w-md rounded-[26px] px-3 py-1.5 flex items-center justify-between border"
        style={{
          background: 'rgba(16,18,30,0.94)',
          borderColor: 'rgba(255,255,255,0.1)',
          backdropFilter: 'blur(20px)',
        }}
      >
        {item('dashboard', 'Özet', Home)}
        {item('projects', 'Projeler', FolderKanban)}
        <button
          type="button"
          onClick={() => onSelect('live')}
          title="Canlı Delgi"
          aria-label="Canlı Delgi"
          className="dsm-center-orb w-13 h-13 rounded-full text-white flex items-center justify-center -mt-6 cursor-pointer"
        >
          <Timer className="w-6 h-6" />
        </button>
        {item('records', 'Kayıtlar', ClipboardList)}
        {item('degisim', 'Bakım', Wrench)}
      </nav>
    </div>
  );
};
