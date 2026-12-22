import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Eintrag } from '../domain/types';
import { allesLoeschen, db, eintragAnlegen, exportBackup, getMeta, importBackup, neuBerechnen, pruefeBackup, setMeta, setSondersatz, setZiel, sparteLoeschen } from './db';
import { hatPin, pruefePin, setzePin, wartezeit } from './pin';

const kfz: Eintrag = { datum: '2026-12-01', sparteId: 'kfz', brutto: 60000, steuer: 0, betrag: 60000, satz: 7, basis: 'netto', provision: 4200, status: 'policiert', altbestand: false, gesellschaft: 'X', kunde: 1, notiz: '' };
beforeEach(allesLoeschen);

describe('Datenbank', () => {
  it('startet mit den sechs Muster-Sparten', async () => expect(await db.sparten.count()).toBe(6));

  it('entfernt den Entwurf beim Eintragen', async () => {
    await setMeta('entwurf', { betrag: '600' });
    await eintragAnlegen(kfz);
    expect(await getMeta('entwurf')).toBeUndefined();
    expect(await db.eintraege.count()).toBe(1);
  });

  it('behält alte Sätze, bis bewusst neu berechnet wird', async () => {
    await eintragAnlegen(kfz);
    await db.sparten.update('kfz', { satz: 10 });
    expect((await db.eintraege.toArray())[0].provision).toBe(4200);
    await neuBerechnen('kfz');
    expect((await db.eintraege.toArray())[0]).toMatchObject({ satz: 10, steuer: 19, brutto: 60000, betrag: 50420, provision: 5042 });
  });

  it('vergibt Kundennummern ab 1 und nie doppelt', async () => {
    const { kunde: _, ...neu } = kfz;
    expect(await eintragAnlegen(neu)).toBe(1);
    expect(await eintragAnlegen(neu)).toBe(2);
    expect(await eintragAnlegen({ ...neu, kunde: 1 })).toBe(1);
    await db.eintraege.where('datum').equals(kfz.datum).filter((e) => e.kunde === 2).delete();
    await importBackup(pruefeBackup(JSON.parse(JSON.stringify(await exportBackup()))));
    expect(await eintragAnlegen(neu)).toBe(3);
  });

  it('berücksichtigt beim Neuberechnen und im Backup die Art des Sachvertrags', async () => {
    await eintragAnlegen({ ...kfz, sparteId: 'sach', art: 'wohngebaeude', brutto: 50000, betrag: 50000, satz: 25 });
    await neuBerechnen('sach');
    const b = pruefeBackup(JSON.parse(JSON.stringify(await exportBackup())));
    expect(b.eintraege[0]).toMatchObject({ art: 'wohngebaeude', steuer: 16.34, provision: 10744 });
    expect(() => pruefeBackup({ ...b, eintraege: [{ ...b.eintraege[0], art: 'x' }] })).toThrow('beschädigt');
  });

  it('speichert Ziele einzeln und im Backup', async () => {
    await Promise.all([setZiel('monat', 500000), setZiel('jahr', 7000000)]);
    const b = JSON.parse(JSON.stringify(await exportBackup()));
    await setZiel('jahr', undefined);
    expect(await getMeta('ziele')).toEqual({ monat: 500000 });
    await importBackup(pruefeBackup(b));
    expect(await getMeta('ziele')).toEqual({ monat: 500000, jahr: 7000000 });
    expect(() => pruefeBackup({ ...b, ziele: { monat: 'x' } })).toThrow('beschädigt');
  });

  it('Sondersätze: ersetzen, neu berechnen, Backup, löschen', async () => {
    await setSondersatz({ gesellschaft: 'X', sparteId: 'kfz', satz: 9 });
    await setSondersatz({ gesellschaft: 'x ', sparteId: 'kfz', satz: 10 });
    expect(await getMeta('sondersaetze')).toEqual([{ gesellschaft: 'X', sparteId: 'kfz', satz: 10 }]);
    await eintragAnlegen(kfz);
    await eintragAnlegen({ ...kfz, gesellschaft: 'Y' });
    await neuBerechnen('kfz');
    expect((await db.eintraege.toArray()).map((e) => e.satz)).toEqual([10, 7]);
    const b = JSON.parse(JSON.stringify(await exportBackup()));
    await sparteLoeschen('kfz');
    expect(await getMeta('sondersaetze')).toEqual([]);
    await importBackup(pruefeBackup(b));
    expect(await getMeta('sondersaetze')).toHaveLength(1);
    await setSondersatz({ gesellschaft: 'X', sparteId: 'kfz' });
    expect(await getMeta('sondersaetze')).toEqual([]);
  });

  it('lässt eine frei eingetragene Provision beim Neuberechnen stehen', async () => {
    await eintragAnlegen({ ...kfz, provision: 12345, manuell: true });
    await db.sparten.update('kfz', { satz: 10 });
    await neuBerechnen('kfz');
    const b = pruefeBackup(JSON.parse(JSON.stringify(await exportBackup())));
    expect(b.eintraege[0]).toMatchObject({ satz: 10, provision: 12345, manuell: true });
  });

  it('Backup hin und zurück, ohne Code', async () => {
    await setzePin('1234');
    await eintragAnlegen(kfz);
    const text = JSON.stringify(await exportBackup());
    expect(text).not.toContain('hash');
    await db.eintraege.clear();
    await importBackup(pruefeBackup(JSON.parse(text)));
    expect((await db.eintraege.toArray())[0]).toMatchObject(kfz);
    expect(await hatPin()).toBe(true);
  });

  it('lädt Backups aus Version 0.2 ohne Steuer unverändert', async () => {
    await eintragAnlegen(kfz);
    const b = JSON.parse(JSON.stringify(await exportBackup()));
    for (const x of [...b.sparten, ...b.eintraege]) { delete x.steuer; delete x.brutto; }
    const neu = pruefeBackup(b);
    expect(neu.eintraege[0]).toMatchObject({ brutto: 60000, betrag: 60000, steuer: 0, provision: 4200 });
    expect(neu.sparten.find((s) => s.id === 'kfz')!.steuer).toBe(19);
    expect(neu.sparten.find((s) => s.id === 'lv')!.steuer).toBe(0);
  });

  it('lehnt fremde und beschädigte Dateien ab', async () => {
    expect(() => pruefeBackup({ app: 'projekt-fly' })).toThrow();
    expect(() => pruefeBackup(null)).toThrow();
    await eintragAnlegen(kfz);
    const b = await exportBackup();
    expect(() => pruefeBackup({ ...b, eintraege: [{ ...b.eintraege[0], betrag: 'x' }] })).toThrow('beschädigt');
  });
});

describe('Zugangscode', () => {
  it('nimmt nur den richtigen Code an und speichert ihn nicht im Klartext', async () => {
    await setzePin('4711');
    expect(await pruefePin('0000')).toBe(false);
    expect(await pruefePin('4711')).toBe(true);
    expect(JSON.stringify(await getMeta('pin'))).not.toContain('"4711"');
    await expect(setzePin('12')).rejects.toThrow();
  });
  it('sperrt nach 5 Fehlversuchen für 60 Sekunden', async () => {
    await setzePin('4711');
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) await pruefePin('0000', t);
    expect(await wartezeit(t)).toBe(60);
    expect(await pruefePin('4711', t + 1000)).toBe(false);
    expect(await pruefePin('4711', t + 61_000)).toBe(true);
  });
});
