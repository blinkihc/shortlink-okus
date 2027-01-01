import { sessionGuard } from '../../stores/useAuthStore';
import React, { useRef, useEffect, useState } from 'react';
import { Search, Download, Upload } from 'lucide-react';
import { useLinkStore } from '../../stores/useLinkStore';
import { useAdminStore } from '../../stores/useAdminStore';
import { exportLinksToJson, exportLinksToCsv, parseAndValidateJsonBackup, summarizeBackup, downloadFile } from '../../utils/backupHelper';
import type { LinkCategory } from '../../types';

const MATCHING = 'Mencocokkan cadangan…';

export function FilterToolbar() {
  const { 
    searchQuery, 
    setSearchQuery, 
    selectedCategory, 
    setSelectedCategory, 
    initializeStore,
    showToast
  } = useLinkStore();

  const { categories: dynamicCategories, fetchPublicCategories } = useAdminStore();

  useEffect(() => {
    fetchPublicCategories();
  }, [fetchPublicCategories]);

  const [importMessage, setImportMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const categories: { label: string; value: LinkCategory | 'all' }[] = [
    { label: 'Semua', value: 'all' },
    ...(dynamicCategories.length > 0 
      ? dynamicCategories.filter(c => c.isActive).map(c => ({ label: c.nama, value: c.nama }))
      : [
          { label: 'Promo', value: 'Promo' },
          { label: 'Sosial Media', value: 'Sosial Media' },
          { label: 'Produk', value: 'Produk' },
          { label: 'Kontak', value: 'Kontak' }
        ])
  ];

  const handleExportJson = async () => {
    const current = sessionGuard();
    const links = await initializeStore();
    if (!current() || !links) return;
    const json = exportLinksToJson(links);
    downloadFile(json, `sniplink-backup-${Date.now()}.json`, 'application/json');
    showToast('Cadangan berkas JSON berhasil diunduh!');
  };

  const handleExportCsv = async () => {
    const current = sessionGuard();
    const links = await initializeStore();
    if (!current() || !links) return;
    const csv = exportLinksToCsv(links);
    downloadFile(csv, `sniplink-report-${Date.now()}.csv`, 'text/csv');
    showToast('Laporan berkas CSV berhasil diunduh!');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const current = sessionGuard();
    setImportMessage(MATCHING);
    try {
      const result = parseAndValidateJsonBackup(await file.text());
      if (!current()) return;
      if (result.success === false) return setImportMessage(result.error);

      // Pertahankan seluruh koleksi resmi, termasuk tautan baru di luar cadangan.
      const links = await initializeStore();
      if (!current()) return;
      if (!links) return setImportMessage('Cadangan belum bisa dicocokkan. Coba lagi.');
      setImportMessage(summarizeBackup(result, links));
    } catch {
      if (current()) setImportMessage('Berkas cadangan tidak bisa dibaca.');
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* Search Input */}
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 pointer-events-none" />
        <input 
          type="text" 
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Cari nama alias atau URL asli..."
          className="input-neo pl-9 py-2 text-xs"
        />
      </div>

      {/* Categories & Backup Actions Row */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
        <div className="flex gap-1.5 shrink-0">
          {categories.map(cat => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              className={`text-xs font-bold px-3 py-1.5 rounded-md border-2 border-snip-ink dark:border-slate-500 transition-colors shadow-neo-low dark:shadow-none cursor-pointer ${
                selectedCategory === cat.value 
                  ? 'bg-snip-primary text-white translate-x-[1px] translate-y-[1px]' 
                  : 'bg-white dark:bg-slate-800 text-snip-ink dark:text-slate-200 hover:dark:bg-slate-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1 shrink-0">
          <button 
            type="button" 
            onClick={handleExportJson}
            className="p-1.5 bg-snip-surface dark:bg-slate-800 border border-snip-ink dark:border-slate-500 rounded shadow-[1px_1px_0px_#131B2E] dark:shadow-none text-snip-ink dark:text-slate-200 hover:bg-snip-muted dark:hover:bg-slate-700 cursor-pointer"
            title="Ekspor Cadangan JSON"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button 
            type="button" 
            onClick={handleExportCsv}
            className="p-1.5 bg-snip-surface dark:bg-slate-800 border border-snip-ink dark:border-slate-500 rounded shadow-[1px_1px_0px_#131B2E] dark:shadow-none text-snip-ink dark:text-slate-200 hover:bg-snip-muted dark:hover:bg-slate-700 cursor-pointer"
            title="Ekspor Laporan CSV"
          >
            <span className="text-[9px] font-extrabold px-0.5">CSV</span>
          </button>
          <button 
            type="button" 
            disabled={importMessage === MATCHING}
            onClick={() => fileInputRef.current?.click()}
            className="p-1.5 bg-snip-surface dark:bg-slate-800 border border-snip-ink dark:border-slate-500 rounded shadow-[1px_1px_0px_#131B2E] dark:shadow-none text-snip-ink dark:text-slate-200 hover:bg-snip-muted dark:hover:bg-slate-700 cursor-pointer"
            title="Cocokkan Cadangan JSON"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleImportFile} 
            accept=".json" 
            className="hidden" 
          />
        </div>
      </div>
      {importMessage && (
        <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
          {importMessage}
        </p>
      )}
    </div>
  );
}
