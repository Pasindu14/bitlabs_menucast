/** English copy for the settings area. Plain English, second person, no technical words. */
export const settings = {
  title: 'Settings',
  text: 'Your venue’s name, your account and how the TVs behave.',
  /** Mono crumbs above the title: the open venue, then the page. */
  eyebrow: (venue: string) => venue ? `${venue} · Settings` : 'Settings',
  /** The "All venues" page (its other words live in overview.venuesPage). */
  venuesPage: {
    eyebrow: 'Account · Venues',
    search: 'Search venues',
    count: (n: number) => n === 1 ? '1 venue' : `${n} venues`,
    what: 'Venues',
  },
  venue: {
    title: 'Venue',
    aside: 'Only for this venue',
    name: 'Venue name',
    hint: 'You see it in the console and in the list of venues.',
    missing: 'Type the venue name.',
    save: 'Save the name',
    saving: 'Saving…',
    saved: 'Saved',
  },
  account: {
    title: 'Account',
    email: 'Email',
    noEmail: 'No account connected',
    workspace: 'Where your data is',
    cloud: 'In the cloud',
    cloudText: 'Files, playlists and hours are saved online. Each TV downloads only the playlist you gave it.',
    local: 'On this computer',
    localText: 'This is a test copy: files and playlists stay on this computer and don’t go to the cloud. Sign in to use real TVs.',
    password: 'Change password',
    signOut: 'Sign out',
    signIn: 'Sign in to the cloud',
  },
  info: {
    title: 'How the TVs work',
    help: 'Open the guide',
    contact: 'Write to Bitlabs',
    updates: { title: 'Updates', text: 'Each TV gets changes within a few seconds and tells the console how it’s doing every 30 seconds.' },
    offline: { title: 'Without internet', text: 'The TV keeps showing the last saved menu. When the connection comes back, it downloads the changes by itself.' },
    restart: { title: 'Night restart', on: (time: string) => `Every night at ${time} the TV restarts in a few seconds to stay fast. Change the time in Hours.`, off: 'Off. Turn it back on in Hours if the TVs slow down after a few days.' },
    hours: { title: 'Opening hours', on: (zone: string) => `Outside opening hours the screen goes dark and starts again by itself when you open. Time zone: ${zone}.`, off: 'Off: screens stay on all day. Turn them on in Hours.' },
  },
};
