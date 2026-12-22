import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { expect, it } from 'vitest';
import { db } from './db';

it('übernimmt vorhandene Daten aus Version 0.2', async () => {
  const alt = new Dexie('trm-app');
  alt.version(1).stores({ sparten: 'id, sort', eintraege: '++id, datum, sparteId', meta: 'key' });
  await alt.table('sparten').add({ id: 'sach', name: 'Sach', basis: 'netto', satz: 22, sort: 1 });
  await alt.table('eintraege').add({ datum: '2026-12-22', sparteId: 'sach', betrag: 40000, satz: 22, basis: 'netto', provision: 8800, status: 'policiert', altbestand: false, gesellschaft: '', kunde: 1, notiz: '' });
  await alt.table('meta').add({ key: 'pin', value: { salt: 'a', hash: 'b' } });
  alt.close();
  expect(await db.sparten.toArray()).toMatchObject([{ id: 'sach', satz: 22, steuer: 19 }]);
  expect(await db.eintraege.toArray()).toMatchObject([{ brutto: 40000, betrag: 40000, steuer: 0, provision: 8800, kunde: 1 }]);
  expect(await db.meta.count()).toBe(1);
});
