import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { combatGroups, exploreAbilities } from '@cw/rules';
import { describe, expect, it } from 'vitest';
import type { Slug } from '../../../../test-utils/fixtures';
import { FeatureEditor } from '../components/FeatureEditor';
import type { View } from '../router';
import { CharacterScreen } from '../screens/Character';
import { useStore } from '../store';
import { seed } from '../test/helpers';

const state = () => useStore.getState();

async function open(slug: Slug, view: View = 'features') {
  const record = await seed(slug);
  const screenOf = render(<CharacterScreen id={record.id} view={view} />);
  await screen.findByRole('heading', { name: record.name });
  return { record, show: (next: View) => screenOf.rerender(<CharacterScreen id={record.id} view={next} />) };
}

const group = (heading: string) => screen.getByRole('region', { name: heading });
const row = (heading: string, name: string) => within(group(heading)).getByRole('article', { name });
const key = (name: string): string => {
  const found = state().sheet?.featureSource.list.find((f) => f.name === name);
  if (!found) throw new Error(`no feature ${name}`);
  return found.key;
};
const edits = () => state().edits.abilities;
const names = (list: { name: string }[]): string[] => list.map((a) => a.name);
const sheet = () => {
  const now = state().sheet;
  if (!now) throw new Error('no character is open');
  return now;
};

/** Opens a feature's row and taps its Edit button. */
async function edit(heading: string, name: string) {
  const article = row(heading, name);
  await userEvent.click(within(article).getAllByRole('button')[0]);
  await userEvent.click(within(article).getByRole('button', { name: `Edit ${name}` }));
  return screen.getByRole('dialog', { name: `Edit ${name}` });
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('editing a feature that has no ability of its own', () => {
  it('opens the editor with Passive, both boxes unticked, and nothing recorded when saved as it is', async () => {
    await open('vlad');
    const dialog = await edit('Feats', 'Alert');
    expect(within(dialog).getByLabelText('Timing')).toHaveValue('passive');
    expect(within(dialog).getByRole('checkbox', { name: 'Combat' })).not.toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Explore' })).not.toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Hide this feature' })).not.toBeChecked();
    expect(within(dialog).getByText('A feature is listed in Combat or Explore only when you tick it here.')).toBeInTheDocument();
    // Where it is shown is the first thing in a feature's editor; for an ability it comes after the tags.
    const text = dialog.textContent ?? '';
    expect(text.indexOf('Shown in')).toBeLessThan(text.indexOf('Timing'));
    expect(within(dialog).queryByRole('button', { name: 'Back to imported' })).toBeNull();
    await save();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(edits()).toEqual({});
  });

  it('puts the feature under "Always on" in Combat when Combat is ticked, and keeps it on the Features page', async () => {
    const { show } = await open('vlad');
    const dialog = await edit('Feats', 'Alert');
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Combat' }));
    await save();
    expect(edits()).toEqual({ [key('Alert')]: { inCombat: true } });
    expect(row('Feats', 'Alert')).toBeInTheDocument();
    show('combat');
    await userEvent.click(await screen.findByText('Always on (1)'));
    const article = screen.getByRole('article', { name: 'Alert' });
    expect(within(article).queryByRole('button', { name: 'Use Alert' })).toBeNull();
    expect(article).not.toHaveTextContent('edited');
  });

  it('does not tick a box when the timing or the tags change', async () => {
    await open('vlad');
    const dialog = await edit('Feats', 'Alert');
    await userEvent.selectOptions(within(dialog).getByLabelText('Timing'), 'long');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Utility' }));
    expect(within(dialog).getByRole('checkbox', { name: 'Combat' })).not.toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Explore' })).not.toBeChecked();
    await save();
    expect(edits()).toEqual({ [key('Alert')]: { timing: 'long', tags: ['utility'] } });
    expect(names(exploreAbilities(sheet()))).not.toContain('Alert');
  });

  it('gives a ticked feature limited uses: pips in Combat, and Use spends one', async () => {
    const { show } = await open('vlad');
    const dialog = await edit('Feats', 'Alert');
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Combat' }));
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Limited uses' }));
    await userEvent.clear(within(dialog).getByLabelText('Maximum uses'));
    await userEvent.type(within(dialog).getByLabelText('Maximum uses'), '2');
    await save();
    show('combat');
    // The sheet has more pools than fit on one line; the new one is behind "more".
    await userEvent.click(await screen.findByRole('button', { name: /more$/ }));
    expect(screen.getByRole('group', { name: 'Alert: 2 of 2 left' })).toBeInTheDocument();
    await userEvent.click(screen.getByText('Always on (1)'));
    await userEvent.click(screen.getByRole('button', { name: 'Use Alert' }));
    expect(screen.getByRole('group', { name: 'Alert: 1 of 2 left' })).toBeInTheDocument();
  });

  it('opens the same editor from the feature\'s row in Combat, and "Back to imported" takes the row out', async () => {
    await open('vlad', 'combat');
    act(() => state().setEdit(key('Alert'), { inCombat: true, timing: 'reaction' }));
    const article = within(group('Reaction')).getByRole('article', { name: 'Alert' });
    expect(article).toHaveTextContent('edited');
    await userEvent.click(within(article).getAllByRole('button')[0]);
    await userEvent.click(within(article).getByRole('button', { name: 'Edit Alert' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Alert' });
    expect(within(dialog).getByLabelText('Timing')).toHaveValue('reaction');
    expect(within(dialog).getByRole('checkbox', { name: 'Combat' })).toBeChecked();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back to imported' }));
    expect(edits()).toEqual({});
    expect(names(combatGroups(sheet()).reaction)).not.toContain('Alert');
  });

  it('hides the feature from its editor', async () => {
    await open('vlad');
    const dialog = await edit('Feats', 'Alert');
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Hide this feature' }));
    await save();
    expect(edits()).toEqual({ [key('Alert')]: { hidden: true } });
    expect(within(group('Feats')).queryByRole('article', { name: 'Alert' })).toBeNull();
  });
});

describe('editing a feature that already has rows in play', () => {
  it('offers "Shown in" and Hide, not timing, uses, tags or roll, and says which rows those are', async () => {
    await open('vlad');
    const dialog = await edit('Feats', 'Lucky');
    expect(dialog).toHaveTextContent('In play as: Luck Points. Timing, uses, tags and roll are edited on those rows, in Combat or Explore.');
    expect(within(dialog).queryByLabelText('Timing')).toBeNull();
    expect(within(dialog).queryByRole('checkbox', { name: 'Limited uses' })).toBeNull();
    expect(within(dialog).queryByRole('group', { name: 'Tags' })).toBeNull();
    expect(within(dialog).queryByLabelText('Roll')).toBeNull();
    expect(within(dialog).getAllByRole('checkbox').map((box) => box.closest('label')?.textContent)).toEqual(['Combat', 'Explore', 'Hide this feature']);
    await save();
    expect(edits()).toEqual({});
    // The row is still open, so its Edit button is still there.
    await userEvent.click(within(row('Feats', 'Lucky')).getByRole('button', { name: 'Edit Lucky' }));
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Edit Lucky' })).getByRole('checkbox', { name: 'Hide this feature' }));
    await save();
    expect(edits()).toEqual({ [key('Lucky')]: { hidden: true } });
    expect(within(group('Feats')).queryByRole('article', { name: 'Lucky' })).toBeNull();
    // Its ability is still in play: hiding a feature does not hide its rows.
    expect(names(sheet().abilities)).toContain('Luck Points');
  });

  it('names the rows of an option', async () => {
    await open('vlad');
    const dialog = await edit('Warlock 3', 'Pact of the Blade');
    expect(dialog).toHaveTextContent('In play as: Pact of the Blade: Conjure, Pact of the Blade: Bond.');
  });

  it('tells apart two rows with one name by their cost', async () => {
    await open('vlad');
    const dialog = await edit('Warlock 3', 'Tatzelwurm Spells');
    expect(dialog).toHaveTextContent('Misty Step (pact slot)');
  });
});

describe('showing a feature that already has rows in play as a reminder', () => {
  const REMINDER_LINE = 'Ticking a box adds a reminder row under "Always on".';
  const box = (name: string) => within(screen.getByRole('dialog')).getByRole('checkbox', { name });
  const tick = (name: string) => userEvent.click(box(name));
  const played = (heading: string) => within(group(heading)).getAllByRole('article').map((a) => a.getAttribute('aria-label'));
  const arranged = (heading: string) => within(group(heading)).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'));
  /** The feature with this name, as the sheet lists it. */
  const feature = (name: string) => {
    const found = sheet().featureSource.list.find((f) => f.name === name);
    if (!found) throw new Error(`no feature ${name}`);
    return found;
  };
  /** Opens a row in a play view and taps its Edit button. */
  async function editRow(name: string) {
    const article = screen.getByRole('article', { name });
    await userEvent.click(within(article).getAllByRole('button')[0]);
    await userEvent.click(within(article).getByRole('button', { name: `Edit ${name}` }));
    return screen.getByRole('dialog');
  }

  it('offers the two "Shown in" boxes, unticked, with a line saying what ticking one does', async () => {
    await open('danger');
    const dialog = await edit('Feats', 'War Caster');
    expect(within(dialog).getByRole('group', { name: 'Shown in' })).toBeInTheDocument();
    expect(box('Combat')).not.toBeChecked();
    expect(box('Explore')).not.toBeChecked();
    expect(box('Hide this feature')).not.toBeChecked();
    expect(within(dialog).getByText(REMINDER_LINE)).toBeInTheDocument();
    expect(dialog).toHaveTextContent('In play as: Reactive Spell. Timing, uses, tags and roll are edited on those rows, in Combat or Explore.');
    expect(within(dialog).queryByLabelText('Timing')).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Back to imported' })).toBeNull();
    // The boxes come before the line, and the line before what says where the rows are.
    const text = dialog.textContent ?? '';
    expect(text.indexOf('Shown in')).toBeLessThan(text.indexOf(REMINDER_LINE));
    expect(text.indexOf(REMINDER_LINE)).toBeLessThan(text.indexOf('In play as:'));
  });

  it('lists a reminder under "Always on" when Combat is ticked, beside the feature\'s own row', async () => {
    const { show } = await open('danger');
    await edit('Feats', 'War Caster');
    await tick('Combat');
    await save();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(edits()).toEqual({ [key('War Caster')]: { inCombat: true } });
    // It is still a feature that is in play, and is still on the Features page.
    expect(within(row('Feats', 'War Caster')).getByText('In play')).toBeInTheDocument();

    show('combat');
    await userEvent.click(await screen.findByText('Always on (1)'));
    const reminder = screen.getByRole('article', { name: 'War Caster' });
    expect(screen.getByText('Always on (1)').closest('details')).toContainElement(reminder);
    expect(within(reminder).queryByRole('button', { name: /^Use / })).toBeNull();
    expect(within(reminder).queryByRole('group')).toBeNull();
    expect(reminder).not.toHaveTextContent('edited');
    expect(played('Reaction')).toContain('Reactive Spell');
    expect(names(combatGroups(sheet()).passive)).toEqual(['War Caster']);
    expect(names(exploreAbilities(sheet()))).not.toContain('War Caster');
  });

  it('opens the same small editor from the reminder row in Combat, where unticking takes the row out', async () => {
    await open('danger', 'combat');
    act(() => state().setEdit(key('War Caster'), { inCombat: true }));
    await userEvent.click(await screen.findByText('Always on (1)'));
    const dialog = await editRow('War Caster');
    expect(dialog).toHaveAccessibleName('Edit War Caster');
    expect(box('Combat')).toBeChecked();
    expect(box('Explore')).not.toBeChecked();
    expect(within(dialog).queryByLabelText('Timing')).toBeNull();
    expect(dialog).toHaveTextContent('In play as: Reactive Spell.');

    await tick('Combat');
    await save();
    expect(edits()).toEqual({});
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText(/^Always on/)).toBeNull();
    expect(screen.queryByRole('article', { name: 'War Caster' })).toBeNull();
    expect(played('Reaction')).toContain('Reactive Spell');
  });

  it('lists the reminder in Explore when Explore is ticked', async () => {
    const { show } = await open('danger');
    await edit('Feats', 'War Caster');
    await tick('Explore');
    await save();
    expect(edits()).toEqual({ [key('War Caster')]: { inExplore: true } });
    expect(names(exploreAbilities(sheet()))).toContain('War Caster');
    expect(names(combatGroups(sheet()).passive)).toEqual([]);
    show('explore');
    await screen.findByRole('region', { name: 'Out of combat abilities' });
    expect(played('Out of combat abilities')).toContain('War Caster');
    const dialog = await editRow('War Caster');
    expect(dialog).toHaveAccessibleName('Edit War Caster');
    expect(box('Explore')).toBeChecked();
  });

  it('stores a ticked box as true and an unticked one as absent, and keeps the rest of the stored edit', async () => {
    await open('danger');
    // Tags stored under such a feature's key have no effect, and are not this editor's to drop.
    act(() => state().setEdit(key('War Caster'), { tags: ['utility'], inCombat: true, inExplore: true }));
    await edit('Feats', 'War Caster');
    expect(box('Combat')).toBeChecked();
    expect(box('Explore')).toBeChecked();
    await tick('Explore');
    await save();
    expect(edits()).toEqual({ [key('War Caster')]: { tags: ['utility'], inCombat: true } });
    await userEvent.click(within(row('Feats', 'War Caster')).getByRole('button', { name: 'Edit War Caster' }));
    await tick('Combat');
    await save();
    expect(edits()).toEqual({ [key('War Caster')]: { tags: ['utility'] } });
  });

  it('writes nothing when it is saved with nothing changed', async () => {
    await open('danger');
    const untouched = state().edits;
    await edit('Feats', 'War Caster');
    await save();
    expect(state().edits).toBe(untouched);

    act(() => state().setEdit(key('War Caster'), { inCombat: true }));
    const ticked = state().edits;
    const sheetBefore = state().sheet;
    await userEvent.click(within(row('Feats', 'War Caster')).getByRole('button', { name: 'Edit War Caster' }));
    await save();
    expect(state().edits).toBe(ticked);
    expect(state().sheet).toBe(sheetBefore);
    // A box ticked and unticked again is nothing changed too.
    await userEvent.click(within(row('Feats', 'War Caster')).getByRole('button', { name: 'Edit War Caster' }));
    await tick('Explore');
    await tick('Explore');
    await save();
    expect(state().edits).toBe(ticked);
  });

  it('hides the feature from its editor together with its reminder, and keeps the tick', async () => {
    const { show } = await open('danger');
    await edit('Feats', 'War Caster');
    await tick('Combat');
    await tick('Hide this feature');
    await save();
    expect(edits()).toEqual({ [key('War Caster')]: { inCombat: true, hidden: true } });
    expect(within(group('Feats')).queryByRole('article', { name: 'War Caster' })).toBeNull();
    expect(names(combatGroups(sheet()).passive)).toEqual([]);
    // Its own row is still in play: hiding a feature does not hide its rows.
    show('combat');
    await screen.findByRole('region', { name: 'Reaction' });
    expect(played('Reaction')).toContain('Reactive Spell');
  });

  it('starts the Hide box from whether the feature is hidden, and can show it again', async () => {
    await seed('danger');
    act(() => state().setEdit(key('War Caster'), { inCombat: true, hidden: true }));
    const view = render(<FeatureEditor feature={feature('War Caster')} onClose={() => {}} />);
    expect(box('Hide this feature')).toBeChecked();
    expect(box('Combat')).toBeChecked();
    await tick('Hide this feature');
    await save();
    expect(edits()).toEqual({ [key('War Caster')]: { inCombat: true } });
    view.unmount();

    // A feature that D&D Beyond hides starts hidden, and showing it is what gets recorded.
    const languages = { ...feature('Languages'), playKeys: feature('War Caster').playKeys };
    render(<FeatureEditor feature={languages} onClose={() => {}} />);
    expect(box('Hide this feature')).toBeChecked();
    await tick('Hide this feature');
    await save();
    expect(edits()[languages.key]).toEqual({ hidden: false });
  });

  it('says so when none of its rows is on the sheet', async () => {
    await seed('danger');
    render(<FeatureEditor feature={{ ...feature('War Caster'), playKeys: ['no-such-row'] }} onClose={() => {}} />);
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'This feature already has rows in play. Timing, uses, tags and roll are edited on those rows, in Combat or Explore.',
    );
  });

  it('adds "(feature)" to the name of a reminder that shares its name with one of its own rows, and renames nothing else', async () => {
    const { show } = await open('danger', 'combat');
    expect(played('Bonus Action')).toEqual(['Pole Strike', 'Second Wind', 'Second Wind: Tactical Shift', 'War Bond: Summon Weapon']);
    show('features');
    await edit('Fighter 9', 'Second Wind');
    await tick('Combat');
    await save();
    act(() => state().setEdit(key('War Caster'), { inCombat: true }));

    show('combat');
    await userEvent.click(await screen.findByText('Always on (2)'));
    const always = screen.getByText('Always on (2)').closest('details');
    if (!always) throw new Error('no "Always on" group');
    expect(within(always).getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual(['Second Wind (feature)', 'War Caster']);
    // What the row says is still the feature's plain name.
    expect(within(always).getByRole('article', { name: 'Second Wind (feature)' })).toHaveTextContent(/^Second Wind/);
    expect(within(always).getByRole('article', { name: 'Second Wind (feature)' })).not.toHaveTextContent('(feature)');
    expect(played('Bonus Action')).toEqual(['Pole Strike', 'Second Wind', 'Second Wind: Tactical Shift', 'War Bond: Summon Weapon']);
    expect(within(group('Bonus Action')).getByRole('button', { name: 'Use Second Wind' })).toBeInTheDocument();

    const dialog = await editRow('Second Wind (feature)');
    expect(dialog).toHaveAccessibleName('Edit Second Wind');
    expect(dialog).toHaveTextContent('In play as: Second Wind.');
    expect(box('Combat')).toBeChecked();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    // The ability's own Edit still opens the ordinary editor.
    const own = await editRow('Second Wind');
    expect(own).toHaveAccessibleName('Edit Second Wind');
    expect(within(own).getByLabelText('Timing')).toHaveValue('bonus');
  });

  it('moves a reminder within "Always on" and hides it in Combat\'s "Edit list"; hiding hides the feature, and Restore brings back both', async () => {
    const { show } = await open('danger', 'combat');
    act(() => state().setEdit(key('Second Wind'), { inCombat: true }));
    act(() => state().setEdit(key('War Caster'), { inCombat: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit list' }));
    expect(arranged('Always on')).toEqual(['Second Wind (feature)', 'War Caster']);
    expect(arranged('Bonus Action')).toContain('Second Wind');
    await userEvent.click(screen.getByRole('button', { name: 'Move War Caster up' }));
    expect(arranged('Always on')).toEqual(['War Caster', 'Second Wind (feature)']);
    expect(state().edits.order.combat).toEqual([key('War Caster'), key('Second Wind')]);

    await userEvent.click(screen.getByRole('button', { name: 'Edit Second Wind (feature)' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Edit Second Wind');
    expect(box('Combat')).toBeChecked();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    await userEvent.click(screen.getByRole('button', { name: 'Hide Second Wind (feature)' }));
    expect(edits()).toEqual({ [key('Second Wind')]: { inCombat: true, hidden: true }, [key('War Caster')]: { inCombat: true } });
    expect(arranged('Always on')).toEqual(['War Caster']);
    // Hiding the reminder does not hide or rename the feature's own row.
    expect(arranged('Bonus Action')).toContain('Second Wind');
    await userEvent.click(screen.getByText('Hidden (1)'));
    expect(screen.getByRole('button', { name: 'Restore Second Wind (feature)' })).toBeInTheDocument();

    show('features');
    await screen.findByRole('region', { name: 'Feats' });
    expect(within(group('Fighter 9')).queryByRole('article', { name: 'Second Wind' })).toBeNull();

    show('combat');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit list' }));
    await userEvent.click(screen.getByText('Hidden (1)'));
    await userEvent.click(screen.getByRole('button', { name: 'Restore Second Wind (feature)' }));
    expect(edits()).toEqual({ [key('Second Wind')]: { inCombat: true }, [key('War Caster')]: { inCombat: true } });
    expect(arranged('Always on')).toEqual(['War Caster', 'Second Wind (feature)']);
    expect(screen.queryByText(/^Hidden/)).toBeNull();
    show('features');
    await screen.findByRole('region', { name: 'Feats' });
    expect(row('Fighter 9', 'Second Wind')).toBeInTheDocument();
  });

  it('still opens the ordinary editor for a feature with no rows of its own', async () => {
    await open('vlad', 'combat');
    act(() => state().setEdit(key('Alert'), { inCombat: true }));
    await userEvent.click(await screen.findByText('Always on (1)'));
    const dialog = await editRow('Alert');
    expect(within(dialog).getByLabelText('Timing')).toHaveValue('passive');
    expect(within(dialog).queryByText(REMINDER_LINE)).toBeNull();
  });
});

describe('a feature\'s row in the Combat Edit list', () => {
  it('is hidden and restored there, leaving no trace of either', async () => {
    await open('vlad', 'combat');
    act(() => state().setEdit(key('Alert'), { inCombat: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit list' }));
    await userEvent.click(within(group('Always on')).getByRole('button', { name: 'Hide Alert' }));
    expect(edits()).toEqual({ [key('Alert')]: { inCombat: true, hidden: true } });
    expect(screen.queryByRole('region', { name: 'Always on' })).toBeNull();
    await userEvent.click(screen.getByText('Hidden (1)'));
    await userEvent.click(screen.getByRole('button', { name: 'Restore Alert' }));
    expect(edits()).toEqual({ [key('Alert')]: { inCombat: true } });
    expect(within(group('Always on')).getByRole('button', { name: 'Hide Alert' })).toBeInTheDocument();
  });

  it('restores a feature that D&D Beyond hides by recording the choice to show it', async () => {
    await open('vlad', 'combat');
    act(() => state().setEdit(key('Languages'), { inCombat: true }));
    // Still hidden, as D&D Beyond has it, so it is not in play yet.
    expect(screen.queryByText(/^Always on/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Edit list' }));
    await userEvent.click(screen.getByText('Hidden (1)'));
    await userEvent.click(screen.getByRole('button', { name: 'Restore Languages' }));
    expect(edits()).toEqual({ [key('Languages')]: { inCombat: true, hidden: false } });
    await userEvent.click(within(group('Always on')).getByRole('button', { name: 'Hide Languages' }));
    expect(edits()).toEqual({ [key('Languages')]: { inCombat: true } });
  });
});
