import type { Chip } from '@cw/model';

/** What each situation chip says. */
export const CHIP_LABEL: Record<Chip, string> = {
  'ally-hurt': 'Ally is hurt',
  'in-trouble': "I'm in trouble",
  'many-enemies': 'Lots of enemies',
};

interface Props {
  /** The chips worth showing on this character, in the order to show them. */
  available: Chip[];
  /** The chips that are on. */
  on: Chip[];
  onToggle: (chip: Chip) => void;
}

/**
 * The situation chips: one line of toggles that say what is going on in the fight. Each says
 * whether it is on. Nothing when the character has nothing for any chip to raise.
 */
export function SituationChips({ available, on, onToggle }: Props) {
  if (available.length === 0) return null;
  return (
    <div role="group" aria-label="Situation" className="mt-3 flex gap-2">
      {available.map((chip) => {
        const pressed = on.includes(chip);
        return (
          <button
            key={chip}
            type="button"
            aria-pressed={pressed}
            onClick={() => onToggle(chip)}
            className={`min-h-11 flex-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-sm ${
              pressed ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-400 text-slate-700'
            }`}
          >
            {CHIP_LABEL[chip]}
          </button>
        );
      })}
    </div>
  );
}
