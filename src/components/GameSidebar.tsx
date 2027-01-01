// src/components/GameSidebar.tsx
import { Upload, ClipboardPaste, X, Check, PenLine, Trash2, Cloud, HardDrive, ArrowDownAZ } from 'lucide-react';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { GameData } from '@/lib/pgn-parser';
import { buildLineFingerprint } from '@/lib/line-notes';
import { useLineNotes } from '@/hooks/useLineNotes';
import { useAuth } from '@/hooks/useAuth';
import CombinePgnButton from '@/components/CombinePgnButton';

interface GameSidebarProps {
  title: React.ReactNode;
  games: GameData[];
  currentGameIndex: number;
  onSelectGame: (index: number) => void;
  onBack: () => void;
  showUpload?: boolean;
  onFileUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPgnText?: (text: string) => void;
}

export default function GameSidebar({
  title,
  games,
  currentGameIndex,
  onSelectGame,
  onBack,
  showUpload = false,
  onFileUpload,
  onPgnText,
}: GameSidebarProps) {
  const { user } = useAuth();

  // ── PGN paste state ────────────────────────────────────────────────────────
  const [showPasteArea, setShowPasteArea] = useState(false);
  const [pasteValue, setPasteValue] = useState('');

  // ── Note editor state ──────────────────────────────────────────────────────
  // fingerprint of the line whose note editor is currently open (null = closed)
  const [openNoteFingerprint, setOpenNoteFingerprint] = useState<string | null>(null);
  // live draft text inside the open editor
  const [draftNote, setDraftNote] = useState('');

  // ── Sort state ─────────────────────────────────────────────────────────────
  const [sortByNote, setSortByNote] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // ── Cloud notes hook ───────────────────────────────────────────────────────
  // Pre-compute fingerprints so we can seed the hook for guest mode.
  const fingerprints = useMemo(
    () => games.map((g) => buildLineFingerprint(g.moves)),
    [games]
  );

  const { notes: savedNotes, loading: notesLoading, saveNote, deleteNote, getNote } =
    useLineNotes(fingerprints);

  // Display order only: each entry keeps its original index, so "Line N" and
  // line selection still match the PGN. Lines without a note go to the bottom.
  const orderedGames = useMemo(() => {
    const entries = games.map((game, index) => ({
      game,
      index,
      note: (savedNotes[fingerprints[index]] ?? '').trim(),
    }));
    if (!sortByNote) return entries;

    return entries.sort((a, b) => {
      if (!a.note || !b.note) return Number(!a.note) - Number(!b.note);
      // numeric: true puts "2. ..." before "10. ..."
      return a.note.localeCompare(b.note, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [games, fingerprints, savedNotes, sortByNote]);

  // Close any open editor when the games list changes to a completely different set
  useEffect(() => {
    if (openNoteFingerprint) {
      const stillPresent = fingerprints.includes(openNoteFingerprint);
      if (!stillPresent) {
        setOpenNoteFingerprint(null);
        setDraftNote('');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fingerprints]);

  // Focus the textarea when the editor opens
  useEffect(() => {
    if (openNoteFingerprint && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [openNoteFingerprint]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handlePasteLoad = () => {
    if (!pasteValue.trim() || !onPgnText) return;
    onPgnText(pasteValue.trim());
    setPasteValue('');
    setShowPasteArea(false);
  };

  const handleOpenNote = (e: React.MouseEvent, fingerprint: string) => {
    e.stopPropagation();
    if (openNoteFingerprint === fingerprint) {
      // Toggle off
      setOpenNoteFingerprint(null);
      setDraftNote('');
    } else {
      setOpenNoteFingerprint(fingerprint);
      setDraftNote(getNote(fingerprint));
    }
  };

  const handleSaveNote = async (e: React.MouseEvent, fingerprint: string) => {
    e.stopPropagation();
    // Close the editor immediately (optimistic — saveNote updates local state first)
    setOpenNoteFingerprint(null);
    setDraftNote('');
    await saveNote(fingerprint, draftNote);
  };

  const handleDeleteNote = async (e: React.MouseEvent, fingerprint: string) => {
    e.stopPropagation();
    setOpenNoteFingerprint(null);
    setDraftNote('');
    await deleteNote(fingerprint);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="bg-card rounded-xl border border-border shadow-elevated p-3 w-[240px] max-h-[520px] flex flex-col">

      {/* BACK BUTTON */}
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onBack();
        }}
        className="flex items-center gap-2 w-full p-3 bg-muted rounded-lg text-foreground font-semibold text-sm hover:bg-surface-elevated active:bg-muted/70 transition-colors duration-200 font-body mb-3"
        style={{
          cursor: 'pointer',
          userSelect: 'none',
          WebkitTapHighlightColor: 'transparent',
          position: 'relative',
          zIndex: 10,
          minHeight: '44px',
        }}
      >
        ← Back
      </button>

      {/* Title + sync badge */}
      <div
        className="flex items-center justify-between mb-2"
        style={{ position: 'relative', zIndex: 1, pointerEvents: 'none' }}
      >
        <h2 className="font-display text-base font-bold text-foreground">
          {title}
        </h2>
        {/* Small icon hinting where notes are saved */}
        <span
          className="flex items-center gap-1 text-[10px] text-muted-foreground font-body"
          title={user ? 'Notes saved to the cloud' : 'Notes saved locally'}
          style={{ pointerEvents: 'auto' }}
        >
          {notesLoading ? (
            <span className="animate-pulse">⟳</span>
          ) : user ? (
            <Cloud className="w-3 h-3" />
          ) : (
            <HardDrive className="w-3 h-3" />
          )}
        </span>
      </div>

      {/* PGN upload controls */}
      {showUpload && (onFileUpload || onPgnText) && (
        <div className="mb-2 space-y-1.5" style={{ position: 'relative', zIndex: 1 }}>

          {/* Paste PGN */}
          {!showPasteArea ? (
            <button
              onClick={() => setShowPasteArea(true)}
              className="block w-full py-2 gradient-gold text-primary-foreground text-center rounded-lg cursor-pointer font-semibold text-xs hover:shadow-gold hover:scale-[1.02] transition-all duration-300 font-body"
            >
              <ClipboardPaste className="w-4 h-4 inline-block mr-1 align-text-bottom" /> Paste PGN
            </button>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-foreground text-xs font-semibold font-body">Paste PGN text:</span>
                <button
                  onClick={() => { setShowPasteArea(false); setPasteValue(''); }}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                value={pasteValue}
                onChange={(e) => setPasteValue(e.target.value)}
                placeholder={'[Event "..."]\n[White "..."]\n\n1. e4 e5 ...'}
                className="w-full h-24 p-2 bg-muted text-foreground text-[10px] font-mono rounded-lg border border-border resize-none focus:outline-none focus:border-primary/50"
                autoFocus
              />
              <button
                onClick={handlePasteLoad}
                disabled={!pasteValue.trim()}
                className="w-full py-1.5 bg-primary text-primary-foreground text-xs font-semibold rounded-lg transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1 font-body"
              >
                <Check className="w-3.5 h-3.5" /> Load PGN
              </button>
            </div>
          )}

          {/* File upload */}
          {onFileUpload && !showPasteArea && (
            <label
              className="block w-full py-2 bg-muted text-muted-foreground text-center rounded-lg cursor-pointer font-semibold text-xs hover:bg-surface-elevated transition-all duration-300 font-body border border-border"
              style={{ pointerEvents: 'auto' }}
            >
              <Upload className="w-4 h-4 inline-block mr-1 align-text-bottom" /> Upload File
              <input
                type="file"
                accept="*/*"
                onChange={onFileUpload}
                className="hidden"
              />
            </label>
          )}

          {!showPasteArea && <CombinePgnButton />}
        </div>
      )}

      {/* Sort toggle */}
      {games.length > 1 && (
        <button
          type="button"
          onClick={() => setSortByNote((v) => !v)}
          aria-pressed={sortByNote}
          className={`mb-2 w-full py-1.5 rounded-lg border text-xs font-semibold font-body flex items-center justify-center gap-1 transition-colors ${
            sortByNote
              ? 'bg-primary/20 border-primary/40 text-primary'
              : 'bg-muted border-border text-muted-foreground hover:bg-surface-elevated'
          }`}
          style={{ position: 'relative', zIndex: 1 }}
        >
          <ArrowDownAZ className="w-3.5 h-3.5" />
          {sortByNote ? 'Sorted by comment' : 'Sort by comment'}
        </button>
      )}

      {/* ── Line list ─────────────────────────────────────────────────────── */}
      <div
        className="flex-1 overflow-y-auto space-y-1.5"
        style={{ position: 'relative', zIndex: 1 }}
      >
        {games.length === 0 ? (
          <div className="text-muted-foreground text-center py-6 text-xs italic font-body">
            {showUpload ? 'Paste or upload a PGN to see your lines' : 'Loading openings...'}
          </div>
        ) : (
          orderedGames.map(({ game, index }) => {
            const fingerprint = fingerprints[index];
            const savedNote   = savedNotes[fingerprint] ?? '';
            const hasNote     = !!savedNote;
            const isNoteOpen  = openNoteFingerprint === fingerprint;
            const isSelected  = index === currentGameIndex;

            return (
              /* Outer wrapper — NOT a <button> so we can safely nest buttons */
              <div
                key={index}
                className={`rounded-lg border-2 transition-all duration-300 overflow-hidden ${
                  isSelected
                    ? 'bg-primary/20 border-primary/40'
                    : 'bg-muted border-transparent hover:bg-surface-elevated hover:border-border'
                }`}
              >
                {/* ── Line header row ──────────────────────────────────── */}
                <div className="flex items-start gap-1 p-2.5">

                  {/* Clickable area — selects the line */}
                  <button
                    onClick={() => onSelectGame(index)}
                    className="flex-1 text-left min-w-0"
                    style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-primary font-semibold text-xs font-body truncate">
                        {showUpload ? `Line ${index + 1}` : game.white}
                      </span>
                      {/* Gold dot — note exists indicator */}
                      {hasNote && !isNoteOpen && (
                        <span
                          className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-primary"
                          title="Has a note"
                        />
                      )}
                    </div>
                    <div className="text-primary/70 text-[10px] font-body mt-0.5">
                      {game.totalMoves} moves
                    </div>
                  </button>

                  {/* Pencil icon — opens / closes note editor */}
                  <button
                    onClick={(e) => handleOpenNote(e, fingerprint)}
                    className={`flex-shrink-0 p-1 rounded-md transition-colors duration-200 ${
                      isNoteOpen
                        ? 'bg-primary/30 text-primary'
                        : hasNote
                        ? 'text-primary/70 hover:bg-primary/20 hover:text-primary'
                        : 'text-muted-foreground hover:bg-muted-foreground/20 hover:text-foreground'
                    }`}
                    title={isNoteOpen ? 'Close note' : hasNote ? 'Edit note' : 'Add note'}
                    style={{ minHeight: '28px', minWidth: '28px' }}
                  >
                    <PenLine className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* ── Collapsed note preview ───────────────────────────── */}
                {hasNote && !isNoteOpen && (
                  <div className="px-2.5 pb-2 -mt-1">
                    <p
                      className="text-[10px] text-primary/60 font-body italic leading-snug line-clamp-2 cursor-pointer"
                      onClick={(e) => handleOpenNote(e, fingerprint)}
                      title="Click to edit note"
                    >
                      {savedNote}
                    </p>
                  </div>
                )}

                {/* ── Inline note editor ───────────────────────────────── */}
                {isNoteOpen && (
                  <div
                    className="px-2.5 pb-2.5 space-y-1.5 border-t border-border/50 pt-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <textarea
                      ref={textareaRef}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="Write a note for this line…"
                      rows={3}
                      className="w-full p-2 bg-background text-foreground text-[11px] font-body rounded-lg border border-border/70 resize-none focus:outline-none focus:border-primary/50 placeholder:text-muted-foreground/50 leading-snug"
                    />

                    {/* Action buttons */}
                    <div className="flex gap-1.5">
                      {/* Save */}
                      <button
                        onClick={(e) => handleSaveNote(e, fingerprint)}
                        className="flex-1 py-1.5 bg-primary text-primary-foreground text-[11px] font-semibold rounded-md flex items-center justify-center gap-1 font-body transition-colors hover:bg-primary/90"
                      >
                        <Check className="w-3 h-3" /> Save
                      </button>

                      {/* Delete — only shown when a note already exists */}
                      {hasNote && (
                        <button
                          onClick={(e) => handleDeleteNote(e, fingerprint)}
                          className="py-1.5 px-2 bg-destructive/20 text-destructive text-[11px] font-semibold rounded-md flex items-center justify-center gap-1 font-body transition-colors hover:bg-destructive/30"
                          title="Delete note"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}

                      {/* Cancel */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenNoteFingerprint(null);
                          setDraftNote('');
                        }}
                        className="py-1.5 px-2 bg-muted text-muted-foreground text-[11px] rounded-md flex items-center justify-center font-body transition-colors hover:bg-surface-elevated"
                        title="Cancel"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Sync hint */}
                    <p className="text-[9px] text-muted-foreground/50 font-body text-right">
                      {user ? '☁ saved to your account' : '💾 saved locally'}
                    </p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}