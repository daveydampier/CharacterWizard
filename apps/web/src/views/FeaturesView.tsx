import type { Feature, ViewName } from '@cw/model';
import { featureLine, usefulIn, type Sheet } from '@cw/rules';
import { useMemo, useState } from 'react';
import { Description } from '../components/Description';
import { featureLabeller } from '../components/featureLabel';
import { useAbilityEdit } from '../components/useAbilityEdit';
import { useStore } from '../store';
import { FeatureEditList } from './FeatureEditList';

const VIEWS: { view: ViewName; name: string }[] = [
  { view: 'combat', name: 'Combat' },
  { view: 'explore', name: 'Explore' },
];

const PILL = 'ml-2 rounded-full px-2 py-0.5 text-xs';
const BUTTON = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-sm font-medium';

interface RowProps {
  feature: Feature;
  /** The name the row and its buttons are known by; what the row says is the plain name. */
  label: string;
  /** The views the feature would help in and is not listed in yet. */
  useful: Record<ViewName, boolean>;
  onEdit: (feature: Feature) => void;
  /** Lists the feature in a view, as ticking that "Shown in" box does. */
  onAdd: (feature: Feature, view: ViewName) => void;
}

/**
 * One feature: its name, where it comes from, and on tap the description and Edit. A feature that
 * would help in a view says so, and when opened offers to add itself there. Nothing here is used or spent.
 */
function FeatureRow({ feature, label, useful, onEdit, onAdd }: RowProps) {
  const [open, setOpen] = useState(false);
  const line = featureLine(feature);
  const helps = VIEWS.filter(({ view }) => useful[view]);
  return (
    <article aria-label={label} className="border-t border-slate-200 py-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 w-full text-left">
        <span className="font-medium">{feature.name}</span>
        {feature.playKeys.length > 0 ? (
          <span className={`${PILL} bg-indigo-50 text-indigo-900`}>In play</span>
        ) : helps.length > 0 ? (
          <span className={`${PILL} bg-emerald-50 text-emerald-900`}>{`Useful in ${helps.map(({ name }) => name).join(' and ')}`}</span>
        ) : null}
        {line ? <span className="block text-sm text-slate-600">{line}</span> : null}
      </button>
      {open ? (
        <div className="mt-2 rounded-lg bg-slate-100 p-2">
          <Description html={feature.description} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" aria-label={`Edit ${label}`} onClick={() => onEdit(feature)} className={BUTTON}>
              Edit
            </button>
            {helps.map(({ view, name }) => (
              <button key={view} type="button" aria-label={`Add ${label} to ${name}`} onClick={() => onAdd(feature, view)} className={BUTTON}>
                {`Add to ${name}`}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** What the character has: every feature on the sheet, under a heading for where it comes from. */
export function FeaturesView({ sheet }: { sheet: Sheet }) {
  const setEdit = useStore((s) => s.setEdit);
  const { edit, editor } = useAbilityEdit();
  /** True while the player is arranging the list instead of reading it. */
  const [arranging, setArranging] = useState(false);
  /** Two features with the same name are told apart by what their rows and buttons are called. */
  const labelOf = useMemo(() => featureLabeller(sheet), [sheet]);

  /** One tap stores the tick and nothing else: whatever the feature's edit already holds is kept. */
  const add = (feature: Feature, view: ViewName): void => {
    const stored = useStore.getState().edits.abilities[feature.key];
    setEdit(feature.key, { ...stored, ...(view === 'combat' ? { inCombat: true } : { inExplore: true }) });
  };

  const row = (feature: Feature) => (
    <FeatureRow key={feature.key} feature={feature} label={labelOf(feature)} useful={usefulIn(sheet, feature.key)} onEdit={edit} onAdd={add} />
  );

  if (sheet.featureSource.list.length === 0) return <p className="py-2 text-sm text-slate-600">This sheet lists no features.</p>;
  if (arranging) return <FeatureEditList sheet={sheet} onDone={() => setArranging(false)} />;

  return (
    <div>
      {sheet.features.length === 0 ? (
        <p className="py-2 text-sm text-slate-600">Every feature is hidden. "Edit list" brings them back.</p>
      ) : null}
      {sheet.features.map((group) => (
        <section key={group.key} aria-label={group.heading} className="mt-4 first:mt-0">
          <h2 className="text-sm font-medium text-slate-700">{group.heading}</h2>
          {group.items.map((item) => (
            <div key={item.feature.key}>
              {row(item.feature)}
              {item.options.length > 0 ? (
                <div role="group" aria-label={`${labelOf(item.feature)} options`} className="ml-4">
                  {item.options.map(row)}
                </div>
              ) : null}
            </div>
          ))}
        </section>
      ))}

      <button
        type="button"
        onClick={() => setArranging(true)}
        className="mt-4 min-h-11 w-full rounded-lg border border-slate-400 px-3 py-2 font-medium"
      >
        Edit list
      </button>

      {editor}
    </div>
  );
}
