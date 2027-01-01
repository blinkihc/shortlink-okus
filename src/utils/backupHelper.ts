import { qrFields } from './linkFields';
import type { LinkItem } from '../types';

export function exportLinksToJson(links: LinkItem[]): string {
  const payload = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    itemCount: links.length,
    links: links.map(({ id, userId, isClaimed, expiresAt, originalUrl, shortSlug, shortUrl,
      category, isActive, isPinned, clicks, scans, qrConfig, createdAt, updatedAt }) => ({
      id, userId, isClaimed, expiresAt, originalUrl, shortSlug, shortUrl, category,
      isActive, isPinned, clicks, scans, qrConfig: qrFields(qrConfig), createdAt, updatedAt
    }))
  };
  return JSON.stringify(payload, null, 2);
}

export function exportLinksToCsv(links: LinkItem[]): string {
  const headers = ['ID', 'ShortSlug', 'ShortUrl', 'OriginalUrl', 'Category', 'Clicks', 'Scans', 'IsPinned', 'CreatedAt'];
  const rows = links.map(l => [
    `"${l.id}"`,
    `"${l.shortSlug}"`,
    `"${l.shortUrl}"`,
    `"${l.originalUrl.replace(/"/g, '""')}"`,
    `"${l.category}"`,
    l.clicks,
    l.scans,
    l.isPinned ? '1' : '0',
    `"${l.createdAt}"`
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

type BackupIdentity = Pick<LinkItem, 'id' | 'shortSlug'>;

type Backup = { success: true; data: BackupIdentity[]; invalid: number };
type BackupError = { success: false; error: string; data?: never };

export function parseAndValidateJsonBackup(jsonString: string): Backup | BackupError {
  try {
    const parsed = JSON.parse(jsonString);
    if (!Array.isArray(parsed?.links)) {
      return { success: false, error: 'Format cadangan tidak valid. Daftar tautan tidak ditemukan.' };
    }

    // Tujuan bisa disamarkan. Abaikan semua data berkas selain identitas tautan.
    const data: BackupIdentity[] = [];
    for (const item of parsed.links) {
      if (typeof item?.id === 'string' && item.id.trim()
        && typeof item.shortSlug === 'string' && item.shortSlug.trim()) {
        data.push({ id: item.id, shortSlug: item.shortSlug });
      }
    }
    if (!parsed.links.length) return { success: false, error: 'Cadangan kosong.' };
    if (!data.length) {
      return { success: false, error: `${parsed.links.length} entri dilewati karena identitas tautan tidak valid.` };
    }
    return { success: true, data, invalid: parsed.links.length - data.length };
  } catch {
    return { success: false, error: 'Berkas JSON rusak atau tidak dapat diurai.' };
  }
}

export function summarizeBackup({ data, invalid }: Backup, links: LinkItem[]): string {
  const available = new Map(links.map(link => [link.id, link.shortSlug]));
  const matched = new Set<string>();
  let duplicates = 0;
  let unavailable = 0;
  for (const { id, shortSlug } of data) {
    if (available.get(id) !== shortSlug) unavailable++;
    else if (matched.has(id)) duplicates++;
    else matched.add(id);
  }

  const total = data.length + invalid;
  const summary = `${matched.size} dari ${total} entri cocok.`;
  const reasons = [
    invalid && `${invalid} identitas tidak valid`,
    duplicates && `${duplicates} duplikat`,
    unavailable && `${unavailable} tidak tersedia untuk akun atau sesi ini`
  ].filter(Boolean);
  return reasons.length ? `${summary} ${total - matched.size} dilewati. ${reasons.join(', ')}.` : summary;
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}
