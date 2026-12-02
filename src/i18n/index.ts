/**
 * Every word the console shows lives here. The console is in English (`en/`); `it/` holds the Italian copy with the same
 * shape, ready to switch on per venue later (it must be proofread by a native speaker first).
 */
import { common } from './en/common';
import { shell } from './en/shell';
import { status } from './en/status';
import { overview } from './en/overview';
import { screens } from './en/screens';
import { playlists } from './en/playlists';
import { media } from './en/media';
import { hours } from './en/hours';
import { settings } from './en/settings';
import { login } from './en/login';
import { dialogs } from './en/dialogs';
import { menu } from './en/menu';

const meta = {
  lang: 'en',
  title: 'MenuCast · Bitlabs',
  description: 'The right menu, on the right screen, at the right time.',
};

export const t = { meta, common, shell, status, overview, screens, playlists, media, hours, settings, login, dialogs, menu };
export type Copy = typeof t;
