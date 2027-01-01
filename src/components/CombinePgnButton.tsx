// src/components/CombinePgnButton.tsx
import React, { useState } from 'react';
import { Combine } from 'lucide-react';
import { parsePGN } from '@/lib/pgn-parser';

// Tidies one file so games stay separate once joined
function normalisePgn(text: string, fileName: string): string {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!clean || clean.startsWith('[')) return clean;

  // Without a header, these moves would merge into the previous file's last game
  const title = fileName.replace(/\.[^.]+$/, '').replace(/["\\\[\]]/g, '');
  return `[Event "${title}"]\n\n${clean}`;
}

export default function CombinePgnButton() {
  const [status, setStatus] = useState('');

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;
    if (files.length < 2) {
      setStatus('Select at least 2 files.');
      return;
    }

    try {
      const parts = await Promise.all(
        files.map(async (file) => normalisePgn(await file.text(), file.name))
      );
      const usable = parts.filter((part) => parsePGN(part).length > 0);
      if (usable.length === 0) {
        setStatus('No valid games found.');
        return;
      }

      const combined = usable.join('\n\n') + '\n';
      const url = URL.createObjectURL(new Blob([combined], { type: 'application/x-chess-pgn' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'combined.pgn';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      const skipped = files.length - usable.length;
      setStatus(
        `Downloaded ${parsePGN(combined).length} games from ${usable.length} file(s)` +
          (skipped ? `, skipped ${skipped}.` : '.')
      );
    } catch {
      setStatus('Could not read those files.');
    }
  };

  return (
    <div>
      <label className="block w-full py-2 bg-muted text-muted-foreground text-center rounded-lg cursor-pointer font-semibold text-xs hover:bg-surface-elevated transition-all duration-300 font-body border border-border">
        <Combine className="w-4 h-4 inline-block mr-1 align-text-bottom" /> Combine PGN Files
        <input type="file" accept="*/*" multiple onChange={handleFiles} className="hidden" />
      </label>
      {status && (
        <p className="text-muted-foreground text-[10px] text-center mt-1 font-body">{status}</p>
      )}
    </div>
  );
}