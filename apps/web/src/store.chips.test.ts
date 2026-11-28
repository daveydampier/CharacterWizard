import { describe, expect, it } from 'vitest';
import { loadRaw } from '../../../test-utils/fixtures';
import { DEVICE_KEY, memoryStorage, type AppStorage, type StoredItem } from './storage';
import { useStore } from './store';
import { hasUnsynced, syncOnce } from './sync/engine';
import { ability, rawWithId, seed, testRemote, testServer } from './test/helpers';

const state = () => useStore.getState();

/** Lets the store's fire-and-forget storage writes finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** What the device keeps for a character's Combat view: null when it keeps nothing. */
const deviceItem = async (storage: AppStorage, id: string): Promise<StoredItem | null> =>
  (await storage.listItems(id)).find((item) => item.kind === 'device') ?? null;

describe('the situation chips', () => {
  it('start off, and a tap turns one on and another tap turns it off', async () => {
    await seed('maya');
    expect(state().chips).toEqual([]);
    state().toggleChip('ally-hurt');
    expect(state().chips).toEqual(['ally-hurt']);
    state().toggleChip('ally-hurt');
    expect(state().chips).toEqual([]);
  });

  it('are kept in the order the app lists them, whatever order they are tapped in', async () => {
    await seed('maya');
    state().toggleChip('many-enemies');
    state().toggleChip('ally-hurt');
    state().toggleChip('in-trouble');
    expect(state().chips).toEqual(['ally-hurt', 'in-trouble', 'many-enemies']);
    state().toggleChip('in-trouble');
    expect(state().chips).toEqual(['ally-hurt', 'many-enemies']);
  });

  it('do nothing when no character is open, or before the open character has loaded', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    await state().init(storage, testRemote());
    state().toggleChip('ally-hurt');
    expect(state().chips).toEqual([]);
    const opening = state().open(record.id);
    expect(state().loaded).toBe(false);
    state().toggleChip('ally-hurt');
    await opening;
    expect(state().loaded).toBe(true);
    expect(state().chips).toEqual([]);
    await settle();
    expect(await deviceItem(storage, record.id)).toBeNull();
  });

  it('are saved on the device, and read back when the character is opened again', async () => {
    const storage = memoryStorage();
    const server = testServer();
    const record = await seed('maya', storage, testRemote(server));
    state().toggleChip('many-enemies');
    state().toggleChip('ally-hurt');
    await settle();
    expect(await deviceItem(storage, record.id)).toMatchObject({
      characterId: record.id, kind: 'device', key: DEVICE_KEY, data: { chips: ['ally-hurt', 'many-enemies'] },
      deleted: false, dirty: false,
    });
    expect(DEVICE_KEY).toBe('combat');
    await state().init(storage, testRemote(server));
    expect(state().chips).toEqual([]);
    await state().open(record.id);
    expect(state().chips).toEqual(['ally-hurt', 'many-enemies']);
  });

  it('stamps each write later than the one before', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    state().toggleChip('ally-hurt');
    await settle();
    const first = await deviceItem(storage, record.id);
    state().toggleChip('ally-hurt');
    await settle();
    const second = await deviceItem(storage, record.id);
    expect(second?.data).toEqual({ chips: [] });
    expect(Date.parse(second?.updatedAt ?? '')).toBeGreaterThan(Date.parse(first?.updatedAt ?? ''));
  });

  it('are not sent to the account, and do not count as a change to sync', async () => {
    const storage = memoryStorage();
    const server = testServer();
    await seed('maya', storage, testRemote(server));
    await state().syncNow();
    expect(state().syncState).toBe('saved');
    state().toggleChip('ally-hurt');
    await settle();
    expect(state().syncState).toBe('saved');
    expect(await hasUnsynced(storage)).toBe(false);
    await state().syncNow();
    expect(state().syncState).toBe('saved');
    expect((await testRemote(server).pullItems(0)).map((item) => item.kind)).not.toContain('device');
    expect(state().chips).toEqual(['ally-hurt']);
  });

  it('do not clear the undo step', async () => {
    await seed('maya');
    state().use(ability('Healing Word'), 'combat');
    const undo = state().undo;
    expect(undo).not.toBeNull();
    state().toggleChip('ally-hurt');
    expect(state().undo).toBe(undo);
  });

  it('are turned off by a rest, which is written to the device', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    state().toggleChip('ally-hurt');
    state().toggleChip('in-trouble');
    state().rest('short');
    expect(state().chips).toEqual([]);
    await settle();
    expect(await deviceItem(storage, record.id)).toMatchObject({ data: { chips: [] }, deleted: false, dirty: false });

    state().toggleChip('many-enemies');
    state().rest('long');
    expect(state().chips).toEqual([]);
    await settle();
    expect((await deviceItem(storage, record.id))?.data).toEqual({ chips: [] });
  });

  it('are turned off by a rest that changes nothing else', async () => {
    await seed('maya');
    const before = state().play;
    state().toggleChip('ally-hurt');
    state().rest('short');
    expect(state().chips).toEqual([]);
    expect(state().play).toEqual(before);
  });

  it('writes nothing to the device for a rest when no chip is on', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    state().use(ability('Healing Word'), 'combat');
    state().rest('long');
    await settle();
    expect(await deviceItem(storage, record.id)).toBeNull();
  });

  it('stay off when the rest is undone, though the play state comes back', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    state().use(ability('Healing Word'), 'combat');
    const spent = state().play;
    state().toggleChip('ally-hurt');
    state().rest('long');
    expect(state().play.spent).toEqual({});
    state().undoLast();
    expect(state().play).toEqual(spent);
    expect(state().chips).toEqual([]);
    await settle();
    expect((await deviceItem(storage, record.id))?.data).toEqual({ chips: [] });
  });

  it('are left alone by Use, by "Start my turn" and by undo', async () => {
    await seed('maya');
    state().toggleChip('ally-hurt');
    state().toggleChip('many-enemies');
    const on = state().chips;
    state().use(ability('Healing Word'), 'combat');
    expect(state().chips).toEqual(on);
    state().startTurn();
    expect(state().chips).toEqual(on);
    state().undoLast();
    expect(state().chips).toEqual(on);
    state().togglePill('action');
    state().endConcentration();
    expect(state().chips).toEqual(on);
  });

  it('belong to one character: opening another shows its own', async () => {
    const storage = memoryStorage();
    const maya = await seed('maya', storage);
    state().toggleChip('ally-hurt');
    await settle();
    const vlad = await state().saveImported(rawWithId('vlad', 424242));
    if (!vlad) throw new Error('the second character did not import');
    await state().open(vlad.id);
    expect(state().chips).toEqual([]);
    state().toggleChip('in-trouble');
    await settle();
    await state().open(maya.id);
    expect(state().chips).toEqual(['ally-hurt']);
    await state().open(vlad.id);
    expect(state().chips).toEqual(['in-trouble']);
  });

  it('are kept in memory when the open character is opened again, even if saving them failed', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    storage.updateItem = async () => { throw new Error('quota'); };
    state().toggleChip('ally-hurt');
    await settle();
    await state().open(record.id);
    expect(state().chips).toEqual(['ally-hurt']);
  });

  it('drop a chip name the app does not know when read from the device', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    await storage.putItem({
      characterId: record.id, kind: 'device', key: DEVICE_KEY,
      data: { chips: ['on-fire', 'many-enemies', 7, 'ally-hurt', 'ally-hurt'], cardFolded: 'yes' },
      updatedAt: '2026-11-18T12:00:00.000Z', deleted: false, dirty: false,
    });
    await state().init(storage, testRemote());
    await state().open(record.id);
    expect(state().chips).toEqual(['ally-hurt', 'many-enemies']);
  });

  it.each([
    ['is not an object', 'nonsense'],
    ['has no list of chips', { chips: 'ally-hurt' }],
  ])('open with none on when what the device holds %s', async (_what, data) => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    await storage.putItem({
      characterId: record.id, kind: 'device', key: DEVICE_KEY, data,
      updatedAt: '2026-11-18T12:00:00.000Z', deleted: false, dirty: false,
    });
    await state().init(storage, testRemote());
    await state().open(record.id);
    expect(state().loaded).toBe(true);
    expect(state().chips).toEqual([]);
  });

  it('turn on the not-saving flag when the write fails, and stay on in memory', async () => {
    const storage = memoryStorage();
    await seed('maya', storage);
    storage.updateItem = async () => { throw new Error('quota'); };
    state().toggleChip('in-trouble');
    await settle();
    expect(state().persistent).toBe(false);
    expect(state().chips).toEqual(['in-trouble']);
  });

  it('are not written for a character the device no longer holds', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    await storage.removeCharacter(record.id);
    state().toggleChip('ally-hurt');
    state().rest('short');
    await settle();
    expect(await storage.listItems(record.id)).toEqual([]);
  });

  it('are left alone by a re-import of the open character', async () => {
    const record = await seed('maya');
    state().toggleChip('ally-hurt');
    await state().saveImported(loadRaw('maya'), record.id);
    expect(state().chips).toEqual(['ally-hurt']);
  });

  it('are left alone by a sync that brings a change to the open character', async () => {
    const server = testServer();
    server.addUser('user-dm', 'Dee', { approved: true, admin: true });
    const record = await seed('maya', memoryStorage(), testRemote(server));
    await state().syncNow();
    state().toggleChip('ally-hurt');
    const word = ability('Healing Word');
    const dm = { storage: memoryStorage(), remote: server.remote({ userId: 'user-dm' }) };
    await syncOnce(dm);
    await dm.storage.putItem({
      characterId: record.id, kind: 'edit', key: word.key, data: { tags: ['utility'] },
      updatedAt: new Date().toISOString(), deleted: false, dirty: true,
    });
    await syncOnce(dm);
    await state().syncNow();
    expect(ability('Healing Word').tags).toEqual(['utility']);
    expect(state().chips).toEqual(['ally-hurt']);
  });

  it('are gone when the character is closed', async () => {
    await seed('maya');
    state().toggleChip('ally-hurt');
    await state().open('no-such-id');
    expect(state().chips).toEqual([]);
  });
});
