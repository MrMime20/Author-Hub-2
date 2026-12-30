import {useEffect, useRef, useState} from 'react';
import {Check, FileText, MapPin, Trash2, Users, X} from 'lucide-react';
import type {CalendarDateRef, CharacterProfile, StoryMap, TimelineEvent, WorldCalendar} from '../types.ts';
import type {FlatNoteRef} from '../utils/storage.ts';
import {ACCENT_SWATCHES} from '../utils/coverPresets.ts';
import {CalendarDatePicker} from './CalendarDatePicker.tsx';
import {CharacterAvatar} from './CharacterAvatar.tsx';

export interface SimpleEventDraft {
  title: string;
  dateLabel: string;
  calendarDate?: CalendarDateRef;
  summary: string;
  notes: string;
  color: string;
  characterIds: string[];
  linkedNoteId?: string;
  linkedMapId?: string;
  linkedPinId?: string;
}

interface TimelineEventModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialEvent?: TimelineEvent | null;
  characters: CharacterProfile[];
  bookNotes?: FlatNoteRef[];
  maps?: StoryMap[];
  calendars?: WorldCalendar[];
  onSave: (draft: SimpleEventDraft) => void;
  onDelete?: (eventId: string) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

export function TimelineEventModal({
  open,
  mode,
  initialEvent,
  characters,
  bookNotes = [],
  maps = [],
  calendars = [],
  onSave,
  onDelete,
  onCancel,
  onError,
}: TimelineEventModalProps) {
  const [title, setTitle] = useState('');
  const [dateLabel, setDateLabel] = useState('');
  const [calendarDate, setCalendarDate] = useState<CalendarDateRef | undefined>(undefined);
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState(ACCENT_SWATCHES[0]);
  const [characterIds, setCharacterIds] = useState<string[]>([]);
  const [linkedNoteId, setLinkedNoteId] = useState('');
  const [linkedMapId, setLinkedMapId] = useState('');
  const [linkedPinId, setLinkedPinId] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    if (mode === 'edit' && initialEvent) {
      setTitle(initialEvent.title);
      setDateLabel(initialEvent.dateLabel ?? '');
      setCalendarDate(initialEvent.calendarDate);
      setSummary(initialEvent.summary ?? '');
      setNotes(initialEvent.notes ?? '');
      setColor(initialEvent.color);
      setCharacterIds([...initialEvent.characterIds]);
      setLinkedNoteId(initialEvent.linkedNoteId ?? '');
      setLinkedMapId(initialEvent.linkedMapId ?? '');
      setLinkedPinId(initialEvent.linkedPinId ?? '');
    } else {
      setTitle('');
      setDateLabel('');
      setCalendarDate(undefined);
      setSummary('');
      setNotes('');
      setColor(ACCENT_SWATCHES[0]);
      setCharacterIds([]);
      setLinkedNoteId('');
      setLinkedMapId('');
      setLinkedPinId('');
    }
    const timer = window.setTimeout(() => titleRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, mode, initialEvent]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  const toggleCharacter = (id: string) => {
    setCharacterIds((prev) =>
      prev.includes(id) ? prev.filter((cid) => cid !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      onError('Please enter a title for the event.');
      titleRef.current?.focus();
      return;
    }
    onSave({
      title: trimmed,
      dateLabel: dateLabel.trim(),
      calendarDate,
      summary: summary.trim(),
      notes: notes.trim(),
      color,
      characterIds,
      linkedNoteId: linkedNoteId || undefined,
      linkedMapId: linkedMapId || undefined,
      linkedPinId: linkedPinId || undefined,
    });
  };

  const fieldCls =
    'glass-input w-full rounded-xl px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400';
  const labelCls = 'mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200';

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/38 p-4 backdrop-blur-lg dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tl-event-modal-title"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-white/62 bg-white/92 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.92),0_32px_72px_-20px_rgba(15,23,42,0.44)] backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/92 dark:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),0_32px_72px_-20px_rgba(0,0,0,0.82)]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-900/10 px-6 py-4 dark:border-white/10">
          <div className="flex items-center gap-3">
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-black/5 dark:ring-white/10"
              style={{backgroundColor: color}}
              aria-hidden="true"
            />
            <h2
              id="tl-event-modal-title"
              className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {mode === 'edit' ? 'Edit Event' : 'Add Event'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close event modal"
            className="glass-icon-btn h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div>
            <label htmlFor="ev-title" className={labelCls}>
              Event title
            </label>
            <input
              ref={titleRef}
              id="ev-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., The Fall of Glass Harbor"
              maxLength={140}
              className={fieldCls}
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-date" className={labelCls}>
                Date / time
              </label>
              <input
                id="ev-date"
                type="text"
                value={dateLabel}
                onChange={(e) => setDateLabel(e.target.value)}
                placeholder="e.g., Year 412, Ch. 3"
                maxLength={80}
                className={fieldCls}
              />
            </div>

            <div>
              <span className={labelCls}>Marker color</span>
              <div className="flex h-9 items-center gap-1.5">
                {ACCENT_SWATCHES.map((hex) => {
                  const selected = color.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      aria-label={`Select color ${hex}`}
                      className={`flex h-5.5 w-5.5 items-center justify-center rounded-full border transition-transform hover:scale-110 ${
                        selected
                          ? 'border-white ring-2 ring-[#007AFF]/60'
                          : 'border-white/40 dark:border-white/20'
                      }`}
                      style={{backgroundColor: hex}}
                    >
                      {selected && <Check className="h-3 w-3 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {calendars.length > 0 && (
            <CalendarDatePicker
              calendars={calendars}
              value={calendarDate}
              onChange={(nextRef, formatted) => {
                setCalendarDate(nextRef);
                if (formatted) setDateLabel(formatted);
              }}
              label="Link to custom calendar date"
              defaultOpen={Boolean(calendarDate)}
            />
          )}

          <div>
            <label htmlFor="ev-summary" className={labelCls}>
              What happens?
            </label>
            <textarea
              id="ev-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={2}
              placeholder="Short summary shown on the timeline..."
              className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
            />
          </div>

          <div>
            <label htmlFor="ev-notes" className={labelCls}>
              Notes (optional)
            </label>
            <textarea
              id="ev-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Extra details, scenes, or consequences..."
              className={`${fieldCls} resize-y rounded-xl leading-relaxed`}
            />
          </div>

          {/* Linked Characters */}
          <div className="space-y-2 border-t border-zinc-900/[0.08] pt-4 dark:border-white/10">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200">
              <Users className="h-3.5 w-3.5 text-zinc-500" />
              Characters involved
              {characterIds.length > 0 && (
                <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
                  · {characterIds.length}
                </span>
              )}
            </div>
            {characters.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Add characters in the Characters tab to link them to events.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {characters.map((c) => {
                  const selected = characterIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCharacter(c.id)}
                      className={`inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs font-medium transition-all ${
                        selected
                          ? 'border-[#007AFF]/60 bg-[#007AFF]/14 text-[#0058B8] shadow-sm dark:border-[#5AC8FA]/60 dark:bg-[#0A84FF]/22 dark:text-white'
                          : 'border-zinc-900/10 bg-white/50 text-zinc-700 hover:bg-white/85 dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.12]'
                      }`}
                    >
                      <CharacterAvatar
                        name={c.name}
                        avatarUrl={c.avatarUrl}
                        avatarFrame={c.avatarFrame}
                        accentColor={c.accentColor}
                        className="h-5 w-5 rounded-full"
                        textClassName="text-[9px]"
                      />
                      <span>{c.name}</span>
                      {selected && <Check className="h-3 w-3" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Linked Note & Map Pin */}
          {(bookNotes.length > 0 || maps.length > 0) && (
            <div className="grid gap-3 border-t border-zinc-900/[0.08] pt-4 sm:grid-cols-2 dark:border-white/10">
              {bookNotes.length > 0 && (
                <div>
                  <label htmlFor="ev-linked-note" className={`${labelCls} flex items-center gap-1.5`}>
                    <FileText className="h-3.5 w-3.5 text-zinc-500" />
                    Linked chapter / note
                  </label>
                  <select
                    id="ev-linked-note"
                    value={linkedNoteId}
                    onChange={(e) => setLinkedNoteId(e.target.value)}
                    className={`${fieldCls} cursor-pointer py-1.5 text-xs`}
                  >
                    <option value="" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                      None
                    </option>
                    {bookNotes.map((n) => (
                      <option key={n.id} value={n.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                        {n.folderPath ? `${n.folderPath} / ${n.name}` : n.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {maps.length > 0 && (
                <div>
                  <label htmlFor="ev-linked-pin" className={`${labelCls} flex items-center gap-1.5`}>
                    <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                    Linked map / pin
                  </label>
                  <select
                    id="ev-linked-pin"
                    value={linkedMapId ? `${linkedMapId}::${linkedPinId}` : ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        setLinkedMapId('');
                        setLinkedPinId('');
                      } else {
                        const [mId, pId] = val.split('::');
                        setLinkedMapId(mId || '');
                        setLinkedPinId(pId || '');
                      }
                    }}
                    className={`${fieldCls} cursor-pointer py-1.5 text-xs`}
                  >
                    <option value="" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                      None
                    </option>
                    {maps.map((m) => (
                      <optgroup key={m.id} label={m.name} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                        <option value={`${m.id}::`} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                          {m.name} (map)
                        </option>
                        {m.locations.map((loc) => (
                          <option
                            key={loc.id}
                            value={`${m.id}::${loc.id}`}
                            className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            📍 {loc.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-t border-zinc-900/10 px-6 py-4 dark:border-white/10">
          <div>
            {mode === 'edit' && initialEvent && onDelete && (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onDelete(initialEvent.id)}
                    className="glass-btn-danger px-3 py-1.5 text-xs font-medium"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="glass-btn px-3 py-1.5 text-xs font-medium"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-500/12 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="glass-btn px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button type="submit" className="glass-btn-primary px-5 py-2 text-sm font-medium">
              {mode === 'edit' ? 'Save Changes' : 'Add Event'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface TimelineMetaModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialName?: string;
  initialDescription?: string;
  onSave: (name: string, description: string) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

export function TimelineMetaModal({
  open,
  mode,
  initialName = '',
  initialDescription = '',
  onSave,
  onCancel,
  onError,
}: TimelineMetaModalProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName(initialName);
    setDescription(initialDescription);
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open, initialName, initialDescription]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      onError('Please enter a name for the timeline.');
      inputRef.current?.focus();
      return;
    }
    onSave(trimmed, description.trim());
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/38 p-4 backdrop-blur-lg dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal w-full max-w-md rounded-[26px] border border-white/62 bg-white/92 p-6 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.92),0_32px_72px_-20px_rgba(15,23,42,0.44)] backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/92"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {mode === 'edit' ? 'Edit Timeline' : 'New Timeline'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="tl-name"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
            >
              Timeline name
            </label>
            <input
              ref={inputRef}
              id="tl-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Main Story, World History, Book 1"
              maxLength={100}
              className="glass-input w-full rounded-xl px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
            />
          </div>
          <div>
            <label
              htmlFor="tl-desc"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
            >
              Description (optional)
            </label>
            <textarea
              id="tl-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="What does this timeline cover?"
              className="glass-input w-full resize-none rounded-xl px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="glass-btn px-4 py-1.5 text-sm font-medium">
            Cancel
          </button>
          <button type="submit" className="glass-btn-primary px-5 py-1.5 text-sm font-medium">
            {mode === 'edit' ? 'Save' : 'Create Timeline'}
          </button>
        </div>
      </form>
    </div>
  );
}
