'use strict';

// Chooses the resource cards on the dashboard (FR-10). Deterministic, no LLM.
// The LLM only labels notes with themes. These rules pick from resources the team has checked,
// so the LLM never writes advice, picks a resource or creates a link (NFR-05).
// The first state that applies wins: CRISIS, then LOW, then OKAY.

const { NEGATIVE_NOTES_FOR_BOOKING } = require('./helpRules');

const MAX_RESOURCES = 3;
const LOW_MAX_CONTACTS = 2; // LOW keeps room for one self-help card
const LOW_MAX_SELF_HELP = 1;
const GENTLE_TAGS = ['sleep', 'health', 'motivation']; // a self-help card in LOW needs one of these
const NOT_GENTLE_TAGS = ['exams', 'workload']; // and none of these, so a low student is not pointed at study tasks
const CONTACT_TYPES = ['crisis', 'counselling'];

// Always the same order: primary crisis contact first, then sort_order, then title.
const byOrder = (a, b) =>
  Number(b.is_primary_crisis) - Number(a.is_primary_crisis) || a.sort_order - b.sort_order || a.title.localeCompare(b.title);

// Position of the student's most frequent theme that the resource is tagged with. Infinity = no match.
const themeRank = (row, themes) => Math.min(...themes.map((t, i) => (row.tags.includes(t) ? i : Infinity)), Infinity);

/**
 * @param {object} input
 * @param {boolean} input.recentCrisis   a crisis-flagged check-in in the window
 * @param {boolean} input.needsSupport   from the rule-based trend
 * @param {'stable'|'declining'|'improving'} input.trend
 * @param {number} input.negativeNotes   notes labelled negative in the window
 * @param {string[]} input.themes        most frequent first
 * @param {{id:string, title:string, type:string, is_primary_crisis:boolean, sort_order:number,
 *          faculty:?string, tags:string[]}[]} input.rows  active resources
 * @returns {object[]} at most MAX_RESOURCES of the given rows
 */
function chooseResources({ recentCrisis, needsSupport, trend, negativeNotes, themes, rows }) {
  // One entry per resource, and never a faculty-only service.
  const open = [...new Map(rows.filter((r) => !r.faculty).map((r) => [r.id, r])).values()].sort(byOrder);
  const contacts = open.filter((r) => CONTACT_TYPES.includes(r.type));
  const selfHelp = open.filter((r) => r.type === 'self_help');

  if (recentCrisis) return contacts.slice(0, MAX_RESOURCES);

  // Array sort is stable, so equal theme ranks keep the byOrder order from above.
  const byTheme = (a, b) => themeRank(a, themes) - themeRank(b, themes) || 0;

  if (needsSupport || trend === 'declining' || negativeNotes >= NEGATIVE_NOTES_FOR_BOOKING) {
    const gentle = selfHelp
      .filter((r) => r.tags.some((t) => GENTLE_TAGS.includes(t)) && !r.tags.some((t) => NOT_GENTLE_TAGS.includes(t)))
      .sort(byTheme); // matching a found theme first, otherwise any gentle one
    return [...contacts.slice(0, LOW_MAX_CONTACTS), ...(themes.length > 0 ? gentle.slice(0, LOW_MAX_SELF_HELP) : [])];
  }

  const matches = (r) => themeRank(r, themes) !== Infinity;
  return [...selfHelp.filter(matches).sort(byTheme), ...contacts.filter(matches)].slice(0, MAX_RESOURCES);
}

module.exports = { chooseResources, MAX_RESOURCES, LOW_MAX_CONTACTS, LOW_MAX_SELF_HELP, GENTLE_TAGS, NOT_GENTLE_TAGS };
