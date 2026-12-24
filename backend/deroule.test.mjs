// npm test : modifier un déroulé pendant qu'il tourne ne doit rien casser.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';

const PORT = 3910;
const WS_PORT = 3911;
const B = `http://127.0.0.1:${PORT}`;
const dossier = mkdtempSync(join(tmpdir(), 'timer-'));
let serveur;

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (methode, chemin, corps) => {
  const r = await fetch(B + chemin, {
    method: methode,
    headers: { 'Content-Type': 'application/json' },
    body: corps && JSON.stringify(corps),
  });
  return { statut: r.status, entetes: r.headers, ...(await r.json().catch(() => ({}))) };
};
const S = (nom_session, duree_secondes = 300) => ({ nom_session, duree_secondes });
const creer = async (sessions, plus = {}) => {
  const t = await api('POST', '/api/timer/create', { name: 'Test', sessions, ...plus });
  return { ...t, url: `/api/timer/${t.code}` };
};
const noms = (e) => e.sessions.map((s) => s.nom_session).join('');

before(async () => {
  serveur = spawn('node', ['server.js'], {
    cwd: import.meta.dirname,
    env: { ...process.env, PORT, WS_PORT, DB_PATH: join(dossier, 't.db') },
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`${B}/api/health`); return; } catch { await pause(100); }
  }
  throw new Error('serveur non démarré');
});
after(() => { serveur.kill(); rmSync(dossier, { recursive: true, force: true }); });

test('ajouter juste après la session en cours, sans arrêter le décompte', async () => {
  const t = await creer([S('A'), S('B'), S('C')]);
  await api('POST', `${t.url}/start`);
  await pause(1200);
  const e = await api('POST', `${t.url}/sessions`, { ...S('X', 120), position: 'suivante' });
  assert.equal(noms(e), 'AXBC');
  assert.equal(e.mode, 'play');
  assert.equal(e.session_en_cours, 0);
  assert.ok(e.temps_restant < 300 && e.temps_restant > 296);
});

test('insérer avant la session en cours : elle reste en cours', async () => {
  const t = await creer([S('A'), S('B'), S('C')]);
  await api('POST', `${t.url}/goto`, { sessionIndex: 1 });
  await api('POST', `${t.url}/start`);
  const e = await api('POST', `${t.url}/sessions`, { ...S('X'), position: 0 });
  assert.equal(noms(e), 'XABC');
  assert.equal(e.current_session.nom_session, 'B');
  assert.equal(e.mode, 'play');
});

test('déplacer la session en cours et déplacer les autres autour', async () => {
  const t = await creer([S('A'), S('B'), S('C')]);
  await api('POST', `${t.url}/start`);
  let e = await api('GET', `${t.url}/state`);
  await api('POST', `${t.url}/addtime`, { seconds: -30 });
  e = await api('POST', `${t.url}/sessions/id-${e.sessions[0].id}/deplacer`, { vers: 2 });
  assert.equal(noms(e), 'BCA');
  assert.equal(e.session_en_cours, 2);
  assert.equal(e.mode, 'play');
});

test('allonger la session en cours pendant qu’elle tourne', async () => {
  const t = await creer([S('A', 300), S('B')]);
  await api('POST', `${t.url}/start`);
  await pause(1200);
  const e = await api('PUT', `${t.url}/sessions/0`, { duree_secondes: 600 });
  assert.equal(e.mode, 'play');
  assert.ok(e.temps_restant >= 597 && e.temps_restant < 600, String(e.temps_restant));
  assert.equal(e.derive_secondes, 0);
});

test('supprimer la session en cours place sur la suivante, à l’arrêt', async () => {
  const t = await creer([S('A'), S('B', 120), S('C')]);
  await api('POST', `${t.url}/start`);
  const e = await api('DELETE', `${t.url}/sessions/0`);
  assert.equal(e.current_session.nom_session, 'B');
  assert.equal(e.mode, 'pause');
  assert.equal(e.temps_restant, 120);
});

test('enregistrer depuis le lien de modification ne remet pas à zéro', async () => {
  const t = await creer([S('A'), S('B'), S('C')]);
  await api('POST', `${t.url}/goto`, { sessionIndex: 1 });
  await api('POST', `${t.url}/start`);
  const avant = await api('GET', `${t.url}/state`);
  const e = await api('PUT', `/api/timer/edit/${t.edit_token}`, {
    name: 'Nouveau', sessions: [...avant.sessions, S('D')],
  });
  assert.equal(noms(e), 'ABCD');
  assert.equal(e.timer.name, 'Nouveau');
  assert.equal(e.session_en_cours, 1);
  assert.equal(e.mode, 'play');
  assert.equal(e.sessions[0].id, avant.sessions[0].id);
});

test('ajouter une session une fois tout terminé relance le déroulé dessus', async () => {
  const t = await creer([S('A')]);
  await api('POST', `${t.url}/next`);
  const e = await api('POST', `${t.url}/sessions`, S('B', 60));
  assert.equal(e.mode, 'pause');
  assert.equal(e.current_session.nom_session, 'B');
  assert.equal(e.temps_restant, 60);
});

test('réordonner avant le départ cale sur la première session', async () => {
  const t = await creer([S('A', 60), S('B', 120)]);
  const e = await api('POST', `${t.url}/sessions/1/deplacer`, { vers: 0 });
  assert.equal(e.session_en_cours, 0);
  assert.equal(e.temps_restant, 120);
});

test('ajouter du temps se voit dans la dérive ; relancer deux fois ne rend pas de temps', async () => {
  const t = await creer([S('A'), S('B')]);
  await api('POST', `${t.url}/start`);
  await pause(1300);
  await api('POST', `${t.url}/start`);
  const e = await api('POST', `${t.url}/addtime`, { seconds: 60 });
  assert.equal(e.derive_secondes, 60);
  assert.ok(e.temps_restant <= 359);
});

test('sauter une session décale la dérive comme l’heure de fin', async () => {
  const t = await creer([S('A', 300), S('B', 600), S('C', 120)]);
  await api('POST', `${t.url}/start`);
  let e = await api('POST', `${t.url}/goto`, { sessionIndex: 2 });
  assert.ok(Math.abs(e.derive_secondes + 900) <= 1, String(e.derive_secondes));
  e = await api('POST', `${t.url}/previous`);
  assert.ok(Math.abs(e.derive_secondes + 300) <= 1, String(e.derive_secondes));
  const neuf = await creer([S('A'), S('B')]);
  assert.equal((await api('POST', `${neuf.url}/goto`, { sessionIndex: 1 })).derive_secondes, 0);
});

test('entrées invalides et adresses inconnues', async () => {
  const t = await creer([{ nom_session: '  ', duree_secondes: -5, couleur: 'red;x' }], { name: '' });
  const e = await api('GET', `${t.url}/state`);
  assert.equal(e.sessions[0].nom_session, 'Session');
  assert.equal(e.sessions[0].duree_secondes, 300);
  assert.match(e.sessions[0].couleur, /^#[0-9a-f]{6}$/i);
  assert.equal((await api('DELETE', `${t.url}/sessions/0`)).statut, 400);
  assert.equal((await api('PUT', `${t.url}/sessions/id-999999`, {})).statut, 404);
  assert.equal((await api('POST', '/api/timer/create', { sessions: [] })).statut, 400);
  assert.equal((await api('GET', '/api/nimporte')).statut, 404);
});

test('les écrans reçoivent la modification en direct ; la télécommande n’est pas un écran', async () => {
  const t = await creer([S('A')]);
  const recus = [];
  const ecran = new WebSocket(`ws://127.0.0.1:${WS_PORT}/ws?code=${t.code}`);
  ecran.on('message', (m) => recus.push(JSON.parse(m)));
  const tel = new WebSocket(`ws://127.0.0.1:${WS_PORT}/ws?code=${t.code}&role=remote`);
  await Promise.all([ecran, tel].map((w) => new Promise((r) => w.on('open', r))));
  await api('POST', `${t.url}/sessions`, S('B'));
  await pause(100);
  const dernier = recus.at(-1);
  assert.equal(noms(dernier), 'AB');
  assert.equal(dernier.viewers, 1);
  ecran.close(); tel.close();
});

test('mode automatique : enchaîne puis termine', async () => {
  const t = await creer([S('A', 1), S('B', 1)], { auto_mode: true });
  await api('POST', `${t.url}/start`);
  await pause(4600);
  assert.equal((await api('GET', `${t.url}/state`)).mode, 'termine');
});
