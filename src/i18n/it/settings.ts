/** Italian copy for the settings area. Plain Italian, second person (tu), no technical words. */
export const settings = {
  title: 'Impostazioni',
  text: 'Il nome del locale, il tuo account e come si comportano le TV.',
  /** Mono crumbs above the title: the open venue, then the page. */
  eyebrow: (venue: string) => venue ? `${venue} · Impostazioni` : 'Impostazioni',
  /** The "Tutti i locali" page (its other words live in overview.venuesPage). */
  venuesPage: {
    eyebrow: 'Account · Locali',
    search: 'Cerca un locale',
    count: (n: number) => n === 1 ? '1 locale' : `${n} locali`,
    what: 'Locali',
  },
  venue: {
    title: 'Locale',
    aside: 'Solo per questo locale',
    name: 'Nome del locale',
    hint: 'Lo vedi nella console e nell’elenco dei locali.',
    missing: 'Scrivi il nome del locale.',
    save: 'Salva il nome',
    saving: 'Salvataggio…',
    saved: 'Salvato',
  },
  account: {
    title: 'Account',
    email: 'Email',
    noEmail: 'Nessun account collegato',
    workspace: 'Dove sono i dati',
    cloud: 'Nel cloud',
    cloudText: 'File, playlist e orari sono salvati online. Ogni TV scarica solo la playlist che le hai dato.',
    local: 'Su questo computer',
    localText: 'È una copia di prova: file e playlist restano in questo computer e non vanno nel cloud. Accedi per usare le TV vere.',
    password: 'Cambia la password',
    signOut: 'Esci',
    signIn: 'Accedi al cloud',
  },
  info: {
    title: 'Come funzionano le TV',
    help: 'Apri la guida',
    contact: 'Scrivi a Bitlabs',
    updates: { title: 'Aggiornamenti', text: 'Ogni TV riceve le novità entro pochi secondi e ogni 30 secondi dice alla console come sta.' },
    offline: { title: 'Senza internet', text: 'La TV continua a mostrare l’ultimo menu salvato. Quando torna la connessione scarica da sola le novità.' },
    restart: { title: 'Riavvio notturno', on: (time: string) => `Ogni notte alle ${time} la TV si riavvia in pochi secondi per restare veloce. L’ora si cambia in Orari.`, off: 'Spento. Riaccendilo in Orari se le TV rallentano dopo qualche giorno.' },
    hours: { title: 'Orari di apertura', on: (zone: string) => `Fuori orario lo schermo diventa nero e riparte da solo all’apertura. Fuso orario: ${zone}.`, off: 'Spenti: gli schermi restano accesi tutto il giorno. Si attivano in Orari.' },
  },
};
