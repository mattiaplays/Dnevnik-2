/* Sinhronizacija: telefon je vedno glavni vir, strežnik samo prenaša spremembe med napravami.
   Najprej prevzame novejše zapise, nato pošlje svoje. Pri istem zapisu velja novejša sprememba. */
{
const C = self.FB_CONFIG, F = self.FB, D = self.Dnevnik, A = self.Aplikacija, N = self.APP, K = N.kljuc + '-sinhro';
if (C && F && A) {
  const beri = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
  let S = beri(), jaz = null, tece = false, znova = false, stanje = 'cakam';
  const pisi = () => { try { localStorage.setItem(K, JSON.stringify(S)); } catch { /* brez shrambe */ } };
  const app = N.skupni ? F.initializeApp(C, N.skupni) : F.initializeApp(C); // ločena prijava za vsako aplikacijo
  const auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence], popupRedirectResolver: F.browserPopupRedirectResolver });
  const db = F.getFirestore(app);
  if (C.preizkus) { F.connectAuthEmulator(auth, C.preizkus.auth, { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', C.preizkus.fs); }
  let preverjeno = false;
  const caka = () => S.vloga === 'bralec' ? [] : A.zapisi().filter(r => (S.posl || {})[r.id] !== r.upd);
  const javi = s => { stanje = s; A.stanje(); };
  async function zdaj() {
    if (!jaz) return;
    if (tece) { znova = true; return; }
    if (!navigator.onLine) return javi('brez');
    tece = true; javi('tece');
    const uid = jaz.uid;
    try {
      if (N.skupni && !preverjeno) {
        /* mapo "pisec" lahko bere samo oseba, ki vnaša */
        const v = await F.getDocs(F.collection(db, 'dnevniki', N.skupni, 'pisec')).then(() => 'pisec', x => { if (x.code === 'permission-denied') return 'bralec'; throw x; });
        if (!jaz || jaz.uid !== uid) return;
        S.novaVloga = v; preverjeno = true;
      }
      const zb = N.skupni ? F.collection(db, 'dnevniki', N.skupni, 'zapisi') : F.collection(db, 'uporabniki', uid, 'zapisi');
      /* dve minuti prekrivanja, da ne zgrešimo hkratnih zapisov */
      const q = await F.getDocs(F.query(zb, F.where('srv', '>', F.Timestamp.fromMillis(Math.max(0, (S.cur || 0) - 12e4))), F.orderBy('srv')));
      if (!jaz || jaz.uid !== uid) return;
      if (S.novaVloga) { S.vloga = S.novaVloga; delete S.novaVloga; pisi(); A.vloga(S.vloga); }
      const tuji = []; S.posl = S.posl || {}; let cur = S.cur || 0;
      q.forEach(d => { const { srv, ...r } = d.data(); cur = Math.max(cur, srv.toMillis()); tuji.push(r); });
      const veljavni = D.preberi({ zapisi: tuji }), prej = new Map(A.zapisi().map(r => [r.id, r.upd]));
      const novi = veljavni.filter(r => !prej.has(r.id) || r.upd > prej.get(r.id));
      if (novi.length && !A.nastavi(D.zdruzi(A.zapisi(), novi))) throw { code: 'shramba' };
      veljavni.forEach(r => (S.posl[r.id] = r.upd)); S.cur = cur; pisi();
      const p = caka();
      for (let i = 0; i < p.length; i += 300) {
        const b = F.writeBatch(db), del = p.slice(i, i + 300);
        del.forEach(r => b.set(F.doc(zb, r.id), { ...r, srv: F.serverTimestamp() })); await b.commit();
        del.forEach(r => (S.posl[r.id] = r.upd)); pisi();
      }
      S.ob = D.zig(new Date()); pisi(); javi('ok');
    } catch (e) {
      console.warn('sinhronizacija', e && e.code);
      javi(!navigator.onLine || /unavailable|network|deadline/.test(e?.code || '') ? 'brez' : e?.code === 'permission-denied' ? 'zavrnjen' : e?.code === 'shramba' ? 'shramba' : 'napaka');
    } finally { tece = false; if (znova) { znova = false; zdaj(); } }
  }
  F.onAuthStateChanged(auth, u => {
    if (u && S.uid && S.uid !== u.uid) { jaz = null; F.signOut(auth); return javi('drug'); }
    jaz = u; if (!u) return javi(stanje === 'drug' ? 'drug' : 'odjavljen');
    if (S.uid !== u.uid) S = { uid: u.uid, posl: {}, cur: 0 };
    S.email = u.email; preverjeno = false; pisi(); zdaj();
  });
  self.Sinhro = {
    zdaj, get stanje() { return stanje; }, get email() { return jaz && jaz.email; }, get caka() { return caka().length; }, get ob() { return S.ob; },
    async prijava() {
      try { C.preizkus ? await F.signInWithCredential(auth, F.GoogleAuthProvider.credential(JSON.stringify(C.preizkus.oseba))) : await F.signInWithPopup(auth, new F.GoogleAuthProvider()); return ''; }
      catch (e) { return /popup-closed|cancelled/.test(e.code) ? '' : e.code === 'auth/popup-blocked' ? 'Brskalnik je blokiral okno za prijavo.' : /network/.test(e.code) ? 'Za prijavo potrebuješ internet.' : `Prijava ni uspela (${e.code || 'napaka'}).`; }
    },
    async geslo(m, g) {
      try { await F.signInWithEmailAndPassword(auth, m, g); return ''; }
      catch (e) { return /network/.test(e.code) ? 'Za prijavo potrebuješ internet.' : /too-many/.test(e.code) ? 'Preveč poskusov. Počakaj nekaj minut.' : /credential|password|user|email/.test(e.code) ? 'E-pošta ali geslo ni pravilno.' : `Prijava ni uspela (${e.code || 'napaka'}).`; }
    },
    async pozabljeno(m) {
      try { auth.languageCode = 'sl'; await F.sendPasswordResetEmail(auth, m); return 'Če račun obstaja, dobiš e-pošto za novo geslo.'; } catch (e) { return /network/.test(e.code) ? 'Potrebuješ internet.' : 'Vpiši veljaven e-poštni naslov.'; }
    },
    /* skupni dnevnik: če je vse poslano, podatke ob odjavi pobrišemo z naprave (ostanejo na strežniku) */
    async odjava() { const b = N.skupni && caka().length === 0; await F.signOut(auth); if (b) { S = {}; pisi(); A.nastavi([]); A.vloga(''); } },
  };
  let t; A.obShranjevanju = () => { clearTimeout(t); t = setTimeout(zdaj, 600); };
  addEventListener('online', zdaj); addEventListener('offline', () => jaz && javi('brez'));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && zdaj());
  setInterval(() => document.visibilityState === 'visible' && zdaj(), 6e4);
  A.stanje();
}
}
