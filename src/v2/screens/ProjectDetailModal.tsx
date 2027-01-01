import React, { useState } from 'react';
import { Copy, FileDown, MessageCircle, Trash2, Truck } from 'lucide-react';
import type { DailyRecord, Project } from '../types';
import { fmtDateTr, fmtNum, projectFullAddress, summarizeProject } from '../utils/dsmCalc';
import {
  buildProjectTextReport,
  buildSiloOrderText,
  downloadProjectPdf,
  openWhatsApp,
} from '../utils/reports';
import { Modal } from '../components/ui/Modal';
import { SiloTank } from '../components/ui/SiloTank';

interface Props {
  project: Project;
  records: DailyRecord[];
  onClose: () => void;
  onAddEntry: () => void;
  onDeleteProject: (p: Project) => void;
}

export const ProjectDetailModal: React.FC<Props> = ({
  project,
  records,
  onClose,
  onAddEntry,
  onDeleteProject,
}) => {
  const [notice, setNotice] = useState('');
  const sum = summarizeProject(project, records);
  const pRecs = records
    .filter((r) => r.projectId === project.id)
    .sort((a, b) => (b.wellsDate || b.siloDate || '').localeCompare(a.wellsDate || a.siloDate || '') || b.id - a.id);

  const wellRecs = pRecs.filter((r) => (Number(r.wells) || 0) > 0);
  const siloRecs = pRecs.filter((r) => (Number(r.siloCement) || 0) > 0);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2400);
  };

  return (
    <Modal
      title={project.company}
      subtitle={projectFullAddress(project) || `Başlangıç: ${fmtDateTr(project.date)}`}
      onClose={onClose}
    >
      {/* 4 KPI */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center tabnum">
        <div className="rounded-2xl bg-white/[0.05] p-3">
          <div className="text-2xl font-black text-[var(--dsm-emerald)]">{sum.comp}</div>
          <div className="text-xs text-[var(--dsm-muted)]">Yapılan</div>
        </div>
        <div className="rounded-2xl bg-white/[0.05] p-3">
          <div className="text-2xl font-black text-[var(--dsm-crimson)]">{sum.rem}</div>
          <div className="text-xs text-[var(--dsm-muted)]">Kalan</div>
        </div>
        <div className="rounded-2xl bg-white/[0.05] p-3">
          <div className="text-2xl font-black text-[var(--dsm-sky)]">{project.wellCount}</div>
          <div className="text-xs text-[var(--dsm-muted)]">Hedef</div>
        </div>
        <div className="rounded-2xl bg-white/[0.05] p-3">
          <div className="text-2xl font-black">{sum.elapsed} gün</div>
          <div className="text-xs text-[var(--dsm-muted)]">Süre</div>
        </div>
      </div>

      {/* Hızlı Rapor & Paylaşım (PDF / WhatsApp / Kopyala / Silobas) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <button
          type="button"
          onClick={() => {
            downloadProjectPdf(project, records);
            flash('PDF raporu indirildi.');
          }}
          className="rounded-full py-2.5 px-3 border border-white/20 bg-white/[0.05] hover:bg-white/10 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <FileDown className="w-3.5 h-3.5 text-[var(--dsm-sky)]" /> PDF
        </button>
        <button
          type="button"
          onClick={() => openWhatsApp(buildProjectTextReport(project, records))}
          className="rounded-full py-2.5 px-3 border border-[#1BF294]/40 bg-[#1BF294]/12 text-[#1BF294] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
        </button>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(buildProjectTextReport(project, records));
            flash('Özet metin kopyalandı.');
          }}
          className="rounded-full py-2.5 px-3 border border-white/20 bg-white/[0.05] hover:bg-white/10 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Kopyala
        </button>
        <button
          type="button"
          onClick={() => openWhatsApp(buildSiloOrderText(project, records))}
          className="rounded-full py-2.5 px-3 border border-[#FBBF24]/45 bg-[#FBBF24]/12 text-[#FBBF24] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Truck className="w-3.5 h-3.5" /> Silobas
        </button>
      </div>

      {notice && (
        <div className="rounded-2xl bg-[#1BF294]/14 border border-[#1BF294]/35 px-3 py-2 text-xs font-bold text-[#1BF294]">
          {notice}
        </div>
      )}

      {/* Teknik & Silo */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 flex flex-col sm:flex-row items-center gap-4">
        <SiloTank pct={sum.siloPct} />
        <div className="grid grid-cols-2 gap-2.5 flex-1 w-full text-xs tabnum">
          <div>
            <div className="text-[var(--dsm-muted)]">Çimento / Kuyu</div>
            <div className="font-extrabold text-sm">{fmtNum(project.cementPerWell)} kg</div>
          </div>
          <div>
            <div className="text-[var(--dsm-muted)]">S/Ç Oranı</div>
            <div className="font-extrabold text-sm">{project.scRatio || '1/1'}</div>
          </div>
          <div>
            <div className="text-[var(--dsm-muted)]">Çap / Derinlik</div>
            <div className="font-extrabold text-sm">
              Ø{project.diameter || 60} cm · {project.depth || 0} m
            </div>
          </div>
          <div>
            <div className="text-[var(--dsm-muted)]">Siloda Kalan</div>
            <div
              className="font-extrabold text-sm"
              style={{ color: sum.siloKalan < 0 ? '#FF3366' : '#1BF294' }}
            >
              {fmtNum(sum.siloKalan)} kg
            </div>
          </div>
          <div>
            <div className="text-[var(--dsm-muted)]">Kalan İhtiyaç</div>
            <div className="font-extrabold text-sm text-[var(--dsm-amber)]">
              {fmtNum(sum.remCement)} kg
            </div>
          </div>
          <div>
            <div className="text-[var(--dsm-muted)]">Tahmini Bitiş</div>
            <div className="font-extrabold text-sm text-[var(--dsm-sky)]">{sum.etaDateText}</div>
          </div>
        </div>
      </div>

      {/* Kuyu Kayıtları */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-extrabold">Kuyu Kayıtları ({wellRecs.length})</span>
          <span className="text-[var(--dsm-emerald)] font-bold tabnum">Toplam {sum.comp} kuyu</span>
        </div>
        <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
          {wellRecs.map((r) => (
            <div
              key={r.id}
              className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between text-xs tabnum"
            >
              <span>
                {fmtDateTr(r.wellsDate)} · <span className="text-[var(--dsm-muted)]">{r.operator || '—'}</span>
              </span>
              <strong className="text-[var(--dsm-emerald)]">+{r.wells} kuyu</strong>
            </div>
          ))}
          {!wellRecs.length && (
            <div className="text-xs text-[var(--dsm-muted)] py-3 text-center">Henüz kuyu kaydı yok.</div>
          )}
        </div>
      </div>

      {/* Silobas Kayıtları */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-extrabold">Silobas / Çimento Kayıtları ({siloRecs.length})</span>
          <span className="text-[var(--dsm-sky)] font-bold tabnum">{fmtNum(sum.siloGiren)} kg</span>
        </div>
        <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
          {siloRecs.map((r) => (
            <div
              key={r.id}
              className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between text-xs tabnum"
            >
              <span>{fmtDateTr(r.siloDate)}</span>
              <strong className="text-[var(--dsm-sky)]">+{fmtNum(Number(r.siloCement))} kg</strong>
            </div>
          ))}
          {!siloRecs.length && (
            <div className="text-xs text-[var(--dsm-muted)] py-3 text-center">Henüz silobas kaydı yok.</div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5 pt-2">
        <button
          type="button"
          onClick={onAddEntry}
          className="dsm-btn-primary flex-1 py-3 text-xs font-extrabold cursor-pointer"
        >
          + Kayıt Ekle
        </button>
        <button
          type="button"
          onClick={() => onDeleteProject(project)}
          className="px-4 py-3 rounded-full border border-[#FF3366]/50 text-[#FF3366] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" /> Çöpe At
        </button>
      </div>
    </Modal>
  );
};
