// -----------------------------------------------------------------------------
// The "RetroAchievements" dashboard widget: one user's latest unlocks with
// their badges, the key figures, and what they are playing now. Pure
// builder: the data comes from the last refresh (no API request per
// dashboard, except the badge images, cached), the content is localized from
// the language of the dashboard request.
//
// Core budget: 8 components, 2 texts at most, 1 focal, 1 status list. Colors
// carry the meaning, never the `primary` style (invisible in dark mode). In a
// card-list grid the date would replace the subtitle: it goes in the detail.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { gameLabel } from './devices.js';
import { TEXT, pick } from './i18n.js';
import { achievementUrl } from './ra/model.js';

export const WIDGET = { ACHIEVEMENTS: 'achievements' };

/** Image keys of the badges: `badge-<badge name>`. */
export const BADGE_KEY = /^badge-(\d{1,10})$/;

const MAX_CARDS = 12;

/**
 * @param {object} input
 * @param {boolean} input.configured
 * @param {object|null} input.user `{ name, snapshot, unlocks, awards }` of the chosen user, null when none yet
 * @param {boolean} input.down the last refresh failed
 * @param {{ show_stats?: boolean, show_presence?: boolean }} input.settings
 * @param {string} input.language
 * @param {number} input.ttlSeconds
 * @param {(ms: number) => string} input.formatDate
 */
export function buildAchievementsContent({
  configured,
  user,
  down,
  settings = {},
  language,
  ttlSeconds,
  formatDate,
}) {
  const ttl = Math.min(3600, Math.max(10, Math.round(ttlSeconds)));
  const body = (text) => ({ type: 'text', variant: 'body', text });
  if (!configured) {
    return { ttl_seconds: ttl, components: [body(pick(TEXT.notConfigured, language))] };
  }
  if (!user?.snapshot) {
    return {
      ttl_seconds: ttl,
      components: [body(pick(down ? TEXT.unreachable : TEXT.waiting, language))],
    };
  }

  const { snapshot, unlocks, awards } = user;
  const components = [];
  if (settings.show_stats !== false) {
    components.push(
      {
        type: 'value',
        label: pick(TEXT.points, language),
        value: snapshot.hardcorePoints,
        icon: 'award',
      },
      {
        type: 'value',
        label: pick(TEXT.last24h, language),
        value: unlocks.length,
        icon: 'unlock',
        color: unlocks.length > 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
      },
    );
    if (awards) {
      components.push({
        type: 'value',
        label: pick(TEXT.mastered, language),
        value: awards.mastered,
        icon: 'star',
        color: WIDGET_COLORS.WARNING,
      });
    }
    if (snapshot.rank !== null) {
      components.push({
        type: 'value',
        label: pick(TEXT.rank, language),
        value: snapshot.rank > 999999 ? '999999+' : snapshot.rank,
        icon: 'bar-chart-2',
      });
    }
  }

  if (settings.show_presence !== false) {
    components.push({
      type: 'status',
      items: [
        {
          label: truncate(user.name, 40),
          value: truncate(
            snapshot.playing ? gameLabel(snapshot.game) : pick(TEXT.notPlaying, language),
            40,
          ),
          icon: snapshot.playing ? 'play' : 'pause',
          color: snapshot.playing ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
        },
      ],
    });
    if (snapshot.playing && snapshot.richPresence) {
      components.push({
        type: 'text',
        variant: 'caption',
        text: truncate(snapshot.richPresence, 80),
      });
    }
  }

  const cards = unlocks.length > 0 ? unlocks : snapshot.latestUnlock ? [snapshot.latestUnlock] : [];
  if (cards.length > 0) {
    components.push({
      type: 'card-list',
      display: 'grid',
      items: cards.slice(0, MAX_CARDS).map((unlock) => card(unlock, formatDate)),
    });
  } else {
    components.push(body(pick(TEXT.noUnlock, language)));
  }
  if (down) {
    components.push({ type: 'text', variant: 'caption', text: pick(TEXT.unreachable, language) });
  }
  return { ttl_seconds: ttl, components: keepTextBudget(components) };
}

function card(unlock, formatDate) {
  const details = [unlock.description, unlock.game && `${unlock.game} · ${unlock.console}`]
    .concat(unlock.at !== null ? [formatDate(unlock.at)] : [])
    .filter(Boolean)
    .join('\n');
  const item = {
    title: truncate(unlock.title || String(unlock.id), 60),
    subtitle: truncate(unlock.game, 60),
    badge: {
      text: `${unlock.points} pts`,
      color: unlock.hardcore ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
    },
    description: truncate(details, 2000),
    links: [{ url: achievementUrl(unlock.id), label: 'RetroAchievements' }],
  };
  if (/^\d{1,10}$/.test(unlock.badge)) {
    item.image = `badge-${unlock.badge}`;
  }
  return item;
}

// Two texts at most: the "does not answer" note wins over the rich presence.
function keepTextBudget(components) {
  const texts = components.filter((component) => component.type === 'text');
  if (texts.length <= 2) {
    return components;
  }
  const drop = texts.find((component) => component.variant === 'caption');
  return components.filter((component) => component !== drop);
}

function truncate(text, max) {
  const value = String(text ?? '');
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}
