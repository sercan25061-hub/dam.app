import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { DsmStoreData, Project } from '../types';
import {
  fmtNum,
  projectInitials,
  projectLocation,
  projectSpark,
  summarizeProject,
} from '../utils/dsmCalc';
import { MiniSparkline } from '../components/ui/MiniSparkline';

interface Props {
  data: DsmStoreData;
  onOpenDetail: (p: Project) => void;
  onCreateProject: () => void;
}

const COLORS = ['#2563EB', '#1BF294', '#FBBF24', '#A855F7', '#38BDF8', '#FF3366'];

export const ProjectsScreen: React.FC<Props> = ({ data, onOpenDetail, onCreateProject }) => {
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    return data.projects
      .slice()
      .reverse()
      .map((p, idx) => ({
        project: p,
        summary: summarizeProject(p, data.dailyRecords),
        spark: projectSpark(p.id, data.dailyRecords, 8),
        color: COLORS[idx % COLORS.length],
      }))
      .filter((x) => {
        if (filter === 'active' && x.summary.rem <= 0) return false;
        if (filter === 'done' && x.summary.rem > 0) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return (
            x.project.company.toLowerCase().includes(q) ||
            (x.project.district || '').toLowerCase().includes(q) ||
            (x.project.city || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [data.projects, data.dailyRecords, filter, query]);

  return (
    <div className="space-y-4 dsm-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">Projeler</h1>
          <p className="text-xs text-[var(--dsm-muted)] mt-0.5 tabnum">
            {data.projects.length} kayıtlı DSM projesi · {items.length} listeleniyor
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateProject}
          className="dsm-btn-primary px-4 py-2.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Yeni Proje
        </button>
      </div>

      {/* Arama & Foto 4 Mercan 🔥 Filtre Hapları */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[var(--dsm-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Proje veya ilçe ara..."
            className="dsm-input rounded-full"
            style={{ paddingLeft: 40 }}
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              ['all', 'TÜMÜ'],
              ['active', '🔥 AKTİF'],
              ['done', 'TAMAMLANAN'],
            ] as const
          ).map(([k, lbl]) => {
            const on = filter === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-4 py-2 rounded-full text-xs font-extrabold shrink-0 cursor-pointer transition-all ${
                  on ? 'dsm-pill-hot' : 'border border-white/20 text-[var(--dsm-text-soft)] hover:bg-white/5'
                }`}
              >
                {lbl}
              </button>
            );
          })}
        </div>
      </div>

      <div className="hidden sm:flex justify-between px-4 text-xs text-[var(--dsm-muted)] font-semibold">
        <span>Proje</span>
        <span>İlerleme &amp; Son Günler</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {items.map(({ project: p, summary: s, spark, color }) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onOpenDetail(p)}
            className="dsm-glass-card p-4 flex items-center justify-between gap-3 text-left hover:border-white/20 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span
                className="w-11 h-11 rounded-full flex items-center justify-center text-xs font-black shrink-0"
                style={{ background: `${color}22`, color, border: `1.5px solid ${color}66` }}
              >
                {projectInitials(p.company)}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-extrabold truncate">{p.company}</div>
                <div className="text-xs text-[var(--dsm-muted)] truncate">
                  {projectLocation(p) || '—'} {p.ada ? `· ${p.ada}/${p.parsel}` : ''}
                </div>
                <div className="text-xs tabnum mt-0.5 text-[var(--dsm-text-soft)]">
                  Silo:{' '}
                  <strong style={{ color: s.siloKalan < 0 ? '#FF3366' : '#38BDF8' }}>
                    {fmtNum(s.siloKalan)} kg
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right tabnum">
                <div className="text-xs font-black">
                  {s.comp}/{p.wellCount}
                </div>
                <div
                  className="text-xs font-extrabold"
                  style={{ color: s.pct >= 100 ? '#1BF294' : '#38BDF8' }}
                >
                  %{s.pct}
                </div>
              </div>
              <div className="hidden sm:block">
                <MiniSparkline values={spark} />
              </div>
            </div>
          </button>
        ))}
        {!items.length && (
          <div className="dsm-glass-card p-10 text-center text-xs text-[var(--dsm-muted)] lg:col-span-2">
            Filtreye uygun proje bulunamadı.
          </div>
        )}
      </div>
    </div>
  );
};
