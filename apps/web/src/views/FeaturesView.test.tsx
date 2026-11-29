import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { combatGroups, combatRows, exploreAbilities } from '@cw/rules';
import { describe, expect, it } from 'vitest';
import type { Slug } from '../../../../test-utils/fixtures';
import { CharacterScreen } from '../screens/Character';
import { useStore } from '../store';
import { rawWithId, seed } from '../test/helpers';
import { renderAt } from '../test/render';

async function openFeatures(slug: Slug) {
  const record = await seed(slug);
  render(<CharacterScreen id={record.id} view="features" />);
  await screen.findByRole('heading', { name: record.name });
  return record;
}

/** Imports a changed copy of a fixture into the signed-in store and opens its Features page. */
async function openChanged(slug: Slug, change: (data: any) => void) {
  await seed(slug);
  const raw = rawWithId(slug, 424242);
  change(raw.data);
  const record = await useStore.getState().saveImported(raw);
  if (!record) throw new Error('the changed sheet did not import');
  render(<CharacterScreen id={record.id} view="features" />);
  await screen.findByRole('heading', { name: record.name });
  return record;
}

const group = (heading: string) => screen.getByRole('region', { name: heading });
const rowNames = (heading: string) =>
  within(group(heading)).getAllByRole('article').map((row) => row.getAttribute('aria-label'));
const row = (heading: string, name: string) => within(group(heading)).getByRole('article', { name });

describe('Features view', () => {
  it('lists the features under a heading for the class, the feats and the species', async () => {
    await openFeatures('vlad');
    expect(screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))).toEqual(['Warlock 3', 'Feats', 'Human']);
    expect(rowNames('Warlock 3')).toEqual([
      'Core Warlock Traits', 'Eldritch Invocations', 'Pact of the Blade', 'Armor of Shadows', 'Fiendish Vigor',
      'Pact Magic', 'Magical Cunning', 'Warlock Subclass', 'Tatzelwurm Spells', 'Shadowy Form', 'The Cost',
    ]);
    expect(rowNames('Feats')).toEqual([
      'Alert', 'Criminal Ability Score Improvements', 'Increase three scores (+1 / +1 / +1)', 'Lucky', 'Dark Bargain',
    ]);
    expect(rowNames('Human')).toEqual(['Resourceful', 'Skillful', 'Versatile', 'Creature Type', 'Size', 'Speed', 'Ability Score Increases']);
  });

  it('says where a class or subclass feature comes from, and nothing for a feat', async () => {
    await openFeatures('vlad');
    expect(row('Warlock 3', 'Magical Cunning')).toHaveTextContent('Warlock, level 2');
    expect(row('Warlock 3', 'Shadowy Form')).toHaveTextContent('Thressia, Spirit of the Tatzelwurm, level 3');
    expect(row('Warlock 3', 'Pact of the Blade')).not.toHaveTextContent('level');
    expect(row('Feats', 'Alert')).toHaveTextContent(/^Alert$/);
  });

  it('groups a feature\'s options, so a screen reader tells them from the feature', async () => {
    await openFeatures('vlad');
    const options = within(group('Warlock 3')).getByRole('group', { name: 'Eldritch Invocations options' });
    expect(within(options).getAllByRole('article').map((r) => r.getAttribute('aria-label'))).toEqual([
      'Pact of the Blade', 'Armor of Shadows', 'Fiendish Vigor',
    ]);
    expect(within(row('Warlock 3', 'Eldritch Invocations')).queryByRole('group')).toBeNull();
    expect(row('Warlock 3', 'Eldritch Invocations').closest('[role="group"]')).toBeNull();
    expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Eldritch Invocations options', 'Criminal Ability Score Improvements options',
    ]);
    expect(within(group('Feats')).queryByRole('group', { name: 'Lucky options' })).toBeNull();
  });

  it('labels a feature that has rows in play, and only those', async () => {
    await openFeatures('vlad');
    for (const [heading, name] of [['Feats', 'Lucky'], ['Warlock 3', 'Magical Cunning'], ['Warlock 3', 'Pact of the Blade']]) {
      expect(within(row(heading, name)).getByText('In play')).toBeInTheDocument();
    }
    for (const [heading, name] of [['Feats', 'Alert'], ['Warlock 3', 'Pact Magic'], ['Human', 'Size']]) {
      expect(within(row(heading, name)).queryByText('In play')).toBeNull();
    }
  });

  it('shows a feature the sheet lists twice once', async () => {
    await openFeatures('franny');
    // The copy the sheet hides is in the "Hidden" drawer, so the one shown is named with its class line.
    expect(within(group('Barbarian 3')).getAllByRole('article', { name: /^Rage( \(|$)/ })).toHaveLength(1);
    expect(within(row('Barbarian 3', 'Rage (Barbarian, level 1)')).getByText('In play')).toBeInTheDocument();
  });

  it('has nothing to use or spend, and no turn button', async () => {
    await openFeatures('vlad');
    expect(screen.queryByRole('button', { name: /^Use / })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Start my turn' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Action|Bonus Action|Reaction): / })).toBeNull();
    expect(screen.queryByRole('group', { name: /left$/ })).toBeNull();
  });

  it('opens and closes a description, sanitised', async () => {
    await openChanged('vlad', (data) => {
      const lucky = data.feats.find((f: any) => f.definition.name === 'Lucky');
      lucky.definition.description = '<p>Made-up <strong>test text</strong>.</p><script>window.hacked = true</script><a href="https://example.com">link</a>';
    });
    const lucky = row('Feats', 'Lucky');
    const toggle = within(lucky).getByRole('button');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(lucky).queryByText('test text')).toBeNull();

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(lucky).getByText('test text').tagName).toBe('STRONG');
    expect(lucky.querySelector('script')).toBeNull();
    expect(lucky.querySelector('a')).toBeNull();
    expect(lucky).toHaveTextContent('link');

    await userEvent.click(toggle);
    expect(within(lucky).queryByText('test text')).toBeNull();
  });

  it('says so when a feature has no description', async () => {
    await openChanged('vlad', (data) => {
      const alert = data.feats.find((f: any) => f.definition.name === 'Alert');
      alert.definition.description = '';
      alert.definition.snippet = '';
    });
    await userEvent.click(within(row('Feats', 'Alert')).getByRole('button'));
    expect(within(row('Feats', 'Alert')).getByText('No description on the sheet.')).toBeInTheDocument();
  });

  it('says so when the sheet lists no features', async () => {
    await openChanged('vlad', (data) => {
      for (const cls of data.classes) cls.classFeatures = [];
      data.feats = [];
      data.race.racialTraits = [];
      data.options = {};
    });
    expect(screen.getByText('This sheet lists no features.')).toBeInTheDocument();
    expect(screen.queryByRole('region')).toBeNull();
  });
});

describe('a feature that would help in a view', () => {
  const state = () => useStore.getState();
  const sheet = () => {
    const now = state().sheet;
    if (!now) throw new Error('no character is open');
    return now;
  };
  /** The key of the feature with this name that the page lists. */
  const key = (name: string): string => {
    const found = sheet().featureSource.list.find((f) => f.name === name && !f.hiddenOnSheet);
    if (!found) throw new Error(`no feature ${name}`);
    return found.key;
  };
  const names = (list: { name: string }[]): string[] => list.map((a) => a.name);
  /** What a row's "Useful in" label says; null when it has none. */
  const useful = (article: HTMLElement): string | null => within(article).queryByText(/^Useful in /)?.textContent ?? null;
  const adds = (article: HTMLElement): (string | null)[] =>
    within(article).queryAllByRole('button', { name: /^Add / }).map((b) => b.getAttribute('aria-label'));
  /** Opens a feature's row, so that its buttons are there. */
  const openRow = (article: HTMLElement) => userEvent.click(within(article).getAllByRole('button')[0]);

  it('says where a feature with tags and no row in play would help', async () => {
    await openFeatures('franny');
    expect(useful(row('Barbarian 3', 'Danger Sense'))).toBe('Useful in Combat');
    expect(useful(row('Barbarian 3', 'Reckless Attack'))).toBe('Useful in Combat');
    expect(useful(row('Barbarian 3', 'Primal Knowledge'))).toBe('Useful in Explore');
    expect(useful(row('Barbarian 3', 'Unarmored Defense'))).toBeNull();
    // The label sits beside the name, on the button that opens the row.
    expect(within(row('Barbarian 3', 'Danger Sense')).getAllByRole('button')[0]).toHaveTextContent('Danger SenseUseful in Combat');
  });

  it('does not label a feature that has rows in play, and never gives a row both labels', async () => {
    await openFeatures('franny');
    const rage = row('Barbarian 3', 'Rage (Barbarian, level 1)');
    expect(within(rage).getByText('In play')).toBeInTheDocument();
    expect(useful(rage)).toBeNull();
    for (const article of screen.getAllByRole('article')) {
      expect(within(article).queryByText('In play') !== null && useful(article) !== null).toBe(false);
    }
  });

  it('labels a feature the player tagged, for both views when both hold', async () => {
    await openFeatures('vlad');
    expect(useful(row('Feats', 'Alert'))).toBeNull();
    act(() => state().setEdit(key('Alert'), { tags: ['movement'] }));
    expect(useful(row('Feats', 'Alert'))).toBe('Useful in Combat and Explore');
    act(() => state().setEdit(key('Alert'), { tags: ['social'] }));
    expect(useful(row('Feats', 'Alert'))).toBe('Useful in Explore');
    act(() => state().setEdit(key('Alert'), { tags: [] }));
    expect(useful(row('Feats', 'Alert'))).toBeNull();
  });

  it('offers to add the opened feature to the view it would help in, beside Edit, and adds nothing by itself', async () => {
    await openFeatures('franny');
    expect(screen.queryByRole('button', { name: /^Add / })).toBeNull();
    const danger = row('Barbarian 3', 'Danger Sense');
    await openRow(danger);
    const add = within(danger).getByRole('button', { name: 'Add Danger Sense to Combat' });
    expect(add).toHaveTextContent(/^Add to Combat$/);
    expect(adds(danger)).toEqual(['Add Danger Sense to Combat']);
    expect(within(danger).queryByRole('button', { name: 'Add Danger Sense to Explore' })).toBeNull();
    expect(within(danger).getByRole('button', { name: 'Edit Danger Sense' })).toBeInTheDocument();

    const knowledge = row('Barbarian 3', 'Primal Knowledge');
    await openRow(knowledge);
    expect(adds(knowledge)).toEqual(['Add Primal Knowledge to Explore']);
    expect(within(knowledge).getByRole('button', { name: 'Add Primal Knowledge to Explore' })).toHaveTextContent(/^Add to Explore$/);

    const plain = row('Barbarian 3', 'Unarmored Defense');
    await openRow(plain);
    expect(adds(plain)).toEqual([]);
    const rage = row('Barbarian 3', 'Rage (Barbarian, level 1)');
    await openRow(rage);
    expect(adds(rage)).toEqual([]);
    // Nothing is in a view until the player taps.
    expect(state().edits.abilities).toEqual({});
    expect(names(combatGroups(sheet()).passive)).toEqual([]);
  });

  it('adds the feature to Combat with one tap: the tick is stored and nothing else, and the label and the button go', async () => {
    const record = await seed('franny');
    const view = render(<CharacterScreen id={record.id} view="features" />);
    await screen.findByRole('heading', { name: record.name });
    const danger = row('Barbarian 3', 'Danger Sense');
    await openRow(danger);
    await userEvent.click(within(danger).getByRole('button', { name: 'Add Danger Sense to Combat' }));
    expect(state().edits.abilities).toEqual({ [key('Danger Sense')]: { inCombat: true } });
    expect(useful(danger)).toBeNull();
    expect(adds(danger)).toEqual([]);
    expect(within(danger).getByRole('button', { name: 'Edit Danger Sense' })).toBeInTheDocument();
    expect(names(combatGroups(sheet()).passive)).toEqual(['Danger Sense']);

    view.rerender(<CharacterScreen id={record.id} view="combat" />);
    await userEvent.click(await screen.findByText('Always on (1)'));
    const article = screen.getByRole('article', { name: 'Danger Sense' });
    expect(article).toHaveTextContent('defence');
    expect(article).not.toHaveTextContent('edited');
    expect(within(article).queryByRole('button', { name: 'Use Danger Sense' })).toBeNull();
  });

  it('puts a feature the curated list gives a timing in the group for that timing', async () => {
    const record = await seed('franny');
    const view = render(<CharacterScreen id={record.id} view="features" />);
    await screen.findByRole('heading', { name: record.name });
    const reckless = row('Barbarian 3', 'Reckless Attack');
    await openRow(reckless);
    await userEvent.click(within(reckless).getByRole('button', { name: 'Add Reckless Attack to Combat' }));
    expect(state().edits.abilities).toEqual({ [key('Reckless Attack')]: { inCombat: true } });
    expect(names(combatGroups(sheet()).free)).toEqual(['Reckless Attack']);
    expect(names(combatGroups(sheet()).passive)).toEqual([]);
    view.rerender(<CharacterScreen id={record.id} view="combat" />);
    await userEvent.click(await screen.findByText('No action needed (1)'));
    expect(screen.getByRole('article', { name: 'Reckless Attack' })).toBeInTheDocument();
  });

  it('adds a feature to Explore with one tap', async () => {
    await openFeatures('franny');
    const knowledge = row('Barbarian 3', 'Primal Knowledge');
    await openRow(knowledge);
    await userEvent.click(within(knowledge).getByRole('button', { name: 'Add Primal Knowledge to Explore' }));
    expect(state().edits.abilities).toEqual({ [key('Primal Knowledge')]: { inExplore: true } });
    expect(useful(knowledge)).toBeNull();
    expect(adds(knowledge)).toEqual([]);
    expect(names(exploreAbilities(sheet()))).toContain('Primal Knowledge');
    expect(names(combatRows(combatGroups(sheet())))).not.toContain('Primal Knowledge');
  });

  it('keeps an edit the feature already had when a view is added', async () => {
    await openFeatures('vlad');
    act(() => state().setEdit(key('Alert'), { tags: ['movement'] }));
    const alert = row('Feats', 'Alert');
    await openRow(alert);
    await userEvent.click(within(alert).getByRole('button', { name: 'Add Alert to Explore' }));
    expect(state().edits.abilities).toEqual({ [key('Alert')]: { tags: ['movement'], inExplore: true } });
  });

  it('leaves the other view on offer when one of two is added', async () => {
    await openFeatures('vlad');
    act(() => state().setEdit(key('Alert'), { tags: ['movement'] }));
    const alert = row('Feats', 'Alert');
    await openRow(alert);
    expect(adds(alert)).toEqual(['Add Alert to Combat', 'Add Alert to Explore']);
    await userEvent.click(within(alert).getByRole('button', { name: 'Add Alert to Combat' }));
    expect(useful(alert)).toBe('Useful in Explore');
    expect(adds(alert)).toEqual(['Add Alert to Explore']);
    await userEvent.click(within(alert).getByRole('button', { name: 'Add Alert to Explore' }));
    expect(useful(alert)).toBeNull();
    expect(adds(alert)).toEqual([]);
    expect(state().edits.abilities).toEqual({ [key('Alert')]: { tags: ['movement'], inCombat: true, inExplore: true } });
  });

  it('names the button by what tells two features with one name apart', async () => {
    await openFeatures('franny');
    const mastery = row('Barbarian 3', 'Weapon Mastery (Barbarian, level 1)');
    expect(useful(mastery)).toBe('Useful in Combat');
    await openRow(mastery);
    expect(adds(mastery)).toEqual(['Add Weapon Mastery (Barbarian, level 1) to Combat']);
    expect(within(mastery).getByRole('button', { name: 'Edit Weapon Mastery (Barbarian, level 1)' })).toBeInTheDocument();
  });

  it('labels an option and adds it the same way', async () => {
    await openFeatures('vlad');
    const name = 'Increase three scores (+1 / +1 / +1)';
    act(() => state().setEdit(key(name), { tags: ['utility'] }));
    const option = row('Feats', name);
    expect(useful(option)).toBe('Useful in Explore');
    await openRow(option);
    await userEvent.click(within(option).getByRole('button', { name: `Add ${name} to Explore` }));
    expect(state().edits.abilities).toEqual({ [key(name)]: { tags: ['utility'], inExplore: true } });
    expect(useful(option)).toBeNull();
  });
});

describe('the view switch', () => {
  it('offers Combat, Explore and Features, and marks the one that is open', async () => {
    const record = await seed('vlad');
    renderAt({ name: 'character', id: record.id, view: 'features' });
    await screen.findByRole('heading', { name: record.name });
    const links = within(screen.getByRole('navigation', { name: 'View' })).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([
      ['Combat', null], ['Explore', null], ['Features', 'page'],
    ]);
    expect(links[2]).toHaveAttribute('href', `#/c/${encodeURIComponent(record.id)}/features`);
    expect(screen.getByRole('region', { name: 'Feats' })).toBeInTheDocument();
  });

  it('still opens Combat and Explore', async () => {
    const record = await seed('vlad');
    const view = render(<CharacterScreen id={record.id} view="combat" />);
    expect(await screen.findByRole('button', { name: 'Start my turn' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Feats' })).toBeNull();
    view.rerender(<CharacterScreen id={record.id} view="explore" />);
    expect(screen.getByRole('button', { name: 'Long Rest' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Feats' })).toBeNull();
  });
});
