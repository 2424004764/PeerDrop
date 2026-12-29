/**
 * One-click ICE configurations offered in the settings panel.
 *
 * The TURN presets use free public relays (Open Relay Project by Metered,
 * AnyFirewall demo). They are shared, registration-free and best-effort:
 * some may be unreachable from any given network, which is exactly why the
 * settings panel lets users switch between them and test each one.
 */

const STUN_GOOGLE = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3470'];
const STUN_CF = ['stun:stun.cloudflare.com:3470'];

const OPENRELAY = {
  username: 'openrelayproject',
  credential: 'openrelayproject',
};

const ANYFIREWALL = {
  username: 'webrtc',
  credential: 'webrtc',
};

function presetJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export const PRESET_DEFAULT = 'default';
export const PRESET_CUSTOM = 'custom';

export interface IcePreset {
  id: string;
  /** Empty string = clear custom config and fall back to built-in defaults. */
  json: string;
  /** Whether the preset contains TURN entries (enables the reachability test). */
  hasTurn: boolean;
}

export const ICE_PRESETS: IcePreset[] = [
  {
    id: PRESET_DEFAULT,
    json: '',
    hasTurn: false,
  },
  {
    id: 'openrelay-all',
    json: presetJson([
      { urls: STUN_GOOGLE },
      {
        urls: [
          'turn:openrelay.metered.ca:80',
          'turn:openrelay.metered.ca:443',
          'turn:openrelay.metered.ca:80?transport=tcp',
          'turn:openrelay.metered.ca:443?transport=tcp',
        ],
        ...OPENRELAY,
      },
    ]),
    hasTurn: true,
  },
  {
    id: 'openrelay-udp',
    json: presetJson([
      { urls: STUN_GOOGLE },
      {
        urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443'],
        ...OPENRELAY,
      },
    ]),
    hasTurn: true,
  },
  {
    id: 'openrelay-tcp',
    json: presetJson([
      { urls: STUN_CF },
      {
        urls: [
          'turn:openrelay.metered.ca:80?transport=tcp',
          'turn:openrelay.metered.ca:443?transport=tcp',
        ],
        ...OPENRELAY,
      },
    ]),
    hasTurn: true,
  },
  {
    id: 'anyfirewall-tcp',
    json: presetJson([
      { urls: STUN_CF },
      {
        urls: ['turn:turn.anyfirewall.com:443?transport=tcp'],
        ...ANYFIREWALL,
      },
    ]),
    hasTurn: true,
  },
];

/** Which preset does this textarea content correspond to? */
export function detectIcePreset(value: string): string {
  const trimmed = value.trim();
  if (trimmed === '') return PRESET_DEFAULT;
  for (const p of ICE_PRESETS) {
    if (p.id === PRESET_DEFAULT) continue;
    try {
      if (JSON.stringify(JSON.parse(trimmed)) === JSON.stringify(JSON.parse(p.json))) return p.id;
    } catch {
      /* not valid JSON */
    }
  }
  return PRESET_CUSTOM;
}
