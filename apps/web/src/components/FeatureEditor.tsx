import type { AbilityEdit, Feature } from '@cw/model';
import { withHidden } from '@cw/rules';
import { useState, type FormEvent } from 'react';
import { useStore } from '../store';
import { Dialog } from './Dialog';
import { ShownIn } from './editorFields';
import { BUTTON, CHECK, PRIMARY } from './fieldStyles';
import { rowLabel } from './rowLabel';

/** What the form holds: the views the feature is a reminder in, and whether it is hidden. */
interface Draft {
  inCombat: boolean;
  inExplore: boolean;
  hidden: boolean;
}

/**
 * The editor for a feature that already has rows in play. Timing, uses, tags and roll belong to
 * those rows, which are edited where they are listed, and it says which rows they are. What it
 * offers is showing the feature in a view as a reminder beside them, and hiding it.
 */
export function FeatureEditor({ feature, onClose }: { feature: Feature; onClose: () => void }) {
  const sheet = useStore((s) => s.sheet);
  const setEdit = useStore((s) => s.setEdit);
  const stored = useStore((s) => s.edits.abilities[feature.key]);
  /** A box is ticked only where the stored edit says so: the app never lists a feature unasked. */
  const [start] = useState<Draft>(() => ({
    inCombat: stored?.inCombat === true,
    inExplore: stored?.inExplore === true,
    hidden: stored?.hidden ?? feature.hiddenOnSheet,
  }));
  const [draft, setDraft] = useState<Draft>(start);

  if (!sheet) return null;

  const all = [...sheet.abilities, ...sheet.universal, ...sheet.hidden];
  const rows = feature.playKeys.flatMap((key) => {
    const ability = all.find((a) => a.key === key);
    return ability ? [rowLabel(ability, sheet)] : [];
  });

  function save(event: FormEvent): void {
    event.preventDefault();
    const changed = draft.inCombat !== start.inCombat || draft.inExplore !== start.inExplore || draft.hidden !== start.hidden;
    if (changed) {
      // A ticked box is recorded; an unticked one is left out, so an edit with nothing in it is removed.
      const { inCombat: _combat, inExplore: _explore, ...rest } = stored ?? {};
      const shown: AbilityEdit = {
        ...rest,
        ...(draft.inCombat ? { inCombat: true } : {}),
        ...(draft.inExplore ? { inExplore: true } : {}),
      };
      setEdit(feature.key, withHidden(shown, draft.hidden, feature.hiddenOnSheet));
    }
    onClose();
  }

  return (
    <Dialog title={`Edit ${feature.name}`} onClose={onClose}>
      <form onSubmit={save} noValidate className="mt-3 space-y-4">
        <ShownIn inCombat={draft.inCombat} inExplore={draft.inExplore} onChange={(change) => setDraft({ ...draft, ...change })} />
        <p className="text-sm text-slate-600">Ticking a box adds a reminder row under "Always on".</p>

        <p className="text-sm text-slate-700">
          {rows.length > 0 ? `In play as: ${rows.join(', ')}.` : 'This feature already has rows in play.'}
          {' '}Timing, uses, tags and roll are edited on those rows, in Combat or Explore.
        </p>

        <label className={CHECK}>
          <input type="checkbox" checked={draft.hidden} onChange={(event) => setDraft({ ...draft, hidden: event.target.checked })} className="size-5" />
          <span>Hide this feature</span>
        </label>

        <div className="flex flex-wrap gap-2">
          <button type="submit" className={PRIMARY}>Save</button>
          <button type="button" onClick={onClose} className={BUTTON}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
}
