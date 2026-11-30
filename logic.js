/*
 * UngVakt — schedule logic
 * Pure functions for time handling, overlap detection and the
 * Norwegian working-hour rules for young workers (Arbeidstilsynet).
 *
 * Works in the browser (window.ScheduleLogic) and in Node (module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.ScheduleLogic = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DAYS = [
    { short: 'Mon', long: 'Monday' },
    { short: 'Tue', long: 'Tuesday' },
    { short: 'Wed', long: 'Wednesday' },
    { short: 'Thu', long: 'Thursday' },
    { short: 'Fri', long: 'Friday' },
    { short: 'Sat', long: 'Saturday' },
    { short: 'Sun', long: 'Sunday' },
  ];

  const MINUTES_PER_DAY = 24 * 60;
  const WEEKS_PER_MONTH = 52 / 12;
  const DEFAULT_INK = '#101828';

  /* ------------------------------------------------------------------ */
  /* Time helpers                                                        */
  /* ------------------------------------------------------------------ */

  function toMinutes(time) {
    if (typeof time !== 'string') return null;
    const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
    if (!match) return null;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  function fromMinutes(total) {
    const value = Math.max(0, Math.min(MINUTES_PER_DAY, Math.round(total)));
    const hours = Math.floor(value / 60);
    const minutes = value % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  function formatDuration(minutes) {
    const value = Math.max(0, Math.round(minutes));
    const hours = Math.floor(value / 60);
    const rest = value % 60;
    if (value === 0) return '0h';
    if (hours === 0) return `${rest}m`;
    if (rest === 0) return `${hours}h`;
    return `${hours}h ${rest}m`;
  }

  function monthlyFromWeekly(weeklyMinutes) {
    const value = Number(weeklyMinutes);
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.round(value * WEEKS_PER_MONTH);
  }

  /* ------------------------------------------------------------------ */
  /* Colour helpers                                                      */
  /* ------------------------------------------------------------------ */

  function normalizeHexColor(value) {
    if (typeof value !== 'string') return null;
    const input = value.trim();
    const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(input);
    if (short) {
      return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
    }
    const full = /^#?([0-9a-f]{6})$/i.exec(input);
    return full ? `#${full[1]}`.toLowerCase() : null;
  }

  function hexToRgb(hex) {
    const color = normalizeHexColor(hex);
    if (!color) return null;
    return {
      r: parseInt(color.slice(1, 3), 16),
      g: parseInt(color.slice(3, 5), 16),
      b: parseInt(color.slice(5, 7), 16),
    };
  }

  function rgbToHex(rgb) {
    const channel = (value) =>
      Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
    return `#${channel(rgb.r)}${channel(rgb.g)}${channel(rgb.b)}`;
  }

  function mixWithWhite(hex, amount) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;
    const raw = Number(amount);
    const ratio = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0;
    return rgbToHex({
      r: rgb.r + (255 - rgb.r) * ratio,
      g: rgb.g + (255 - rgb.g) * ratio,
      b: rgb.b + (255 - rgb.b) * ratio,
    });
  }

  function relativeLuminance(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return 0;
    const linear = (value) => {
      const channel = value / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linear(rgb.r) + 0.7152 * linear(rgb.g) + 0.0722 * linear(rgb.b);
  }

  function contrastRatio(a, b) {
    const first = relativeLuminance(a);
    const second = relativeLuminance(b);
    const lighter = Math.max(first, second);
    const darker = Math.min(first, second);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function readableInk(hex) {
    if (!normalizeHexColor(hex)) return DEFAULT_INK;
    return contrastRatio(hex, '#ffffff') >= contrastRatio(hex, DEFAULT_INK)
      ? '#ffffff'
      : DEFAULT_INK;
  }

  /* ------------------------------------------------------------------ */
  /* Interval helpers                                                    */
  /* ------------------------------------------------------------------ */

  function entryToInterval(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const start = toMinutes(entry.start);
    const end = toMinutes(entry.end);
    if (start == null || end == null || end <= start) return null;
    return { start, end };
  }

  function intervalsForDay(entries, day) {
    return entries
      .filter((entry) => Number(entry.day) === day)
      .map(entryToInterval)
      .filter(Boolean)
      .sort((a, b) => a.start - b.start || a.end - b.end);
  }

  function mergeIntervals(intervals) {
    const sorted = intervals
      .filter((interval) => interval && interval.end > interval.start)
      .map((interval) => ({ start: interval.start, end: interval.end }))
      .sort((a, b) => a.start - b.start || a.end - b.end);

    const merged = [];
    for (const interval of sorted) {
      const last = merged[merged.length - 1];
      if (!last || interval.start > last.end) {
        merged.push(interval);
      } else if (interval.end > last.end) {
        last.end = interval.end;
      }
    }
    return merged;
  }

  function intersectIntervals(a, b) {
    const start = Math.max(a.start, b.start);
    const end = Math.min(a.end, b.end);
    return start < end ? { start, end } : null;
  }

  function totalMinutes(intervals) {
    return mergeIntervals(intervals).reduce(
      (sum, interval) => sum + (interval.end - interval.start),
      0
    );
  }

  function minutesByDay(entries) {
    return Array.from({ length: 7 }, (_, day) => totalMinutes(intervalsForDay(entries, day)));
  }

  /* ------------------------------------------------------------------ */
  /* Overlap detection                                                   */
  /* ------------------------------------------------------------------ */

  function findSchoolWorkConflicts(school, work) {
    const conflicts = [];
    for (let day = 0; day < 7; day += 1) {
      const schoolIntervals = intervalsForDay(school, day);
      const workIntervals = intervalsForDay(work, day);
      if (!schoolIntervals.length || !workIntervals.length) continue;

      const overlaps = [];
      for (const schoolBlock of schoolIntervals) {
        for (const workBlock of workIntervals) {
          const overlap = intersectIntervals(schoolBlock, workBlock);
          if (overlap) overlaps.push(overlap);
        }
      }

      for (const overlap of mergeIntervals(overlaps)) {
        conflicts.push({ day, start: overlap.start, end: overlap.end });
      }
    }
    return conflicts;
  }

  function findEntryOverlaps(entries) {
    const overlaps = [];
    for (let day = 0; day < 7; day += 1) {
      const intervals = intervalsForDay(entries, day);
      const found = [];
      for (let i = 0; i < intervals.length; i += 1) {
        for (let j = i + 1; j < intervals.length; j += 1) {
          const overlap = intersectIntervals(intervals[i], intervals[j]);
          if (overlap) found.push(overlap);
        }
      }
      for (const overlap of mergeIntervals(found)) {
        overlaps.push({ day, start: overlap.start, end: overlap.end });
      }
    }
    return overlaps;
  }

  /* ------------------------------------------------------------------ */
  /* Age rules                                                           */
  /* ------------------------------------------------------------------ */

  function rulesForAge(age, inLowerSecondary) {
    const value = Number(age);
    if (!Number.isInteger(value) || value < 13 || value > 120) return null;

    /*
     * Arbeidstilsynet's first group is "under 15 or still in lower
     * secondary school (ungdomsskolen)". A 15–17-year-old can still be
     * in 10th grade, so age alone is not always enough to choose rules.
     */
    const inStrictGroup = value < 15 || (value <= 17 && inLowerSecondary === true);

    if (inStrictGroup) {
      return {
        group: 'under15',
        label: 'Under 15',
        sublabel: 'school-week rules',
        enforce: true,
        weeklyMax: 12 * 60,
        schoolDayMax: 2 * 60,
        dayOffMax: 7 * 60,
        dailyMax: null,
        nightStart: 20 * 60,
        nightEnd: 6 * 60,
        restMinutes: 14 * 60,
      };
    }

    if (value < 18) {
      return {
        group: 'under18',
        label: '15–17',
        sublabel: 'finished lower secondary',
        enforce: true,
        weeklyMax: 40 * 60,
        schoolDayMax: null,
        dayOffMax: null,
        dailyMax: 8 * 60,
        nightStart: 21 * 60,
        nightEnd: 6 * 60,
        restMinutes: 12 * 60,
      };
    }

    return {
      group: 'adult',
      label: '18+',
      sublabel: 'adult rules',
      enforce: false,
      weeklyMax: 40 * 60,
      schoolDayMax: null,
      dayOffMax: null,
      dailyMax: 9 * 60,
      nightStart: null,
      nightEnd: null,
      restMinutes: 11 * 60,
    };
  }

  function dailyLimitFor(rules, hasSchool) {
    if (!rules) return null;
    if (rules.group === 'under15') {
      return hasSchool ? rules.schoolDayMax : rules.dayOffMax;
    }
    return rules.dailyMax;
  }

  function validateEntry(entry) {
    const day = Number(entry && entry.day);
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      return 'Choose a day of the week.';
    }
    const start = toMinutes(entry.start);
    const end = toMinutes(entry.end);
    if (start == null || end == null) {
      return 'Add a start time and an end time.';
    }
    if (end <= start) {
      return 'The end time must be later than the start time. Overnight shifts are not supported yet.';
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Full evaluation                                                     */
  /* ------------------------------------------------------------------ */

  function evaluate(input) {
    const data = input && typeof input === 'object' ? input : {};
    const age = Number(data.age);
    const school = Array.isArray(data.school) ? data.school : [];
    const work = Array.isArray(data.work) ? data.work : [];
    const rules = rulesForAge(age, data.inLowerSecondary === true);
    if (!rules) return null;

    const schoolByDay = minutesByDay(school);
    const workByDay = minutesByDay(work);
    const schoolDays = new Set(
      school
        .filter((entry) => entryToInterval(entry))
        .map((entry) => Number(entry.day))
    );
    const conflicts = findSchoolWorkConflicts(school, work);
    const workOverlaps = findEntryOverlaps(work);
    const totalWork = workByDay.reduce((sum, value) => sum + value, 0);
    const totalSchool = schoolByDay.reduce((sum, value) => sum + value, 0);

    const warnings = [];

    /* 1. School and work in the same place at the same time. */
    for (const conflict of conflicts) {
      warnings.push({
        id: `conflict-${conflict.day}-${conflict.start}-${conflict.end}`,
        severity: 'error',
        kind: 'school-work-overlap',
        day: conflict.day,
        title: `${DAYS[conflict.day].long}: school and work overlap`,
        message:
          `Your schedule on ${DAYS[conflict.day].long} is overlapped — work and school during the same hours ` +
          `(${fromMinutes(conflict.start)}–${fromMinutes(conflict.end)}). Move one of them to clear the clash.`,
      });
    }

    /* 2. Weekly work hour limit. */
    if (rules.enforce) {
      if (totalWork > rules.weeklyMax) {
        const over = totalWork - rules.weeklyMax;
        warnings.push({
          id: 'weekly-over',
          severity: 'error',
          kind: 'weekly-limit',
          title: 'Weekly work limit exceeded',
          message:
            `You've scheduled ${formatDuration(totalWork)} of work this week. ` +
            `The limit is ${formatDuration(rules.weeklyMax)}. Remove at least ${formatDuration(over)}.`,
        });
      } else if (totalWork === rules.weeklyMax && totalWork > 0) {
        warnings.push({
          id: 'weekly-reached',
          severity: 'warning',
          kind: 'weekly-limit',
          title: 'Weekly work limit reached',
          message:
            `You've scheduled ${formatDuration(totalWork)} — the full limit for your age. ` +
            'Adding more work would break the rules.',
        });
      }
    } else if (totalWork > rules.weeklyMax) {
      warnings.push({
        id: 'adult-over',
        severity: 'info',
        kind: 'adult-week',
        title: 'Above a standard work week',
        message:
          `You've scheduled ${formatDuration(totalWork)}. The standard is ${formatDuration(rules.weeklyMax)} per week; ` +
          'overtime is allowed under adult rules.',
      });
    }

    /* 3. Daily work hour limits. */
    if (rules.enforce) {
      for (let day = 0; day < 7; day += 1) {
        const minutes = workByDay[day];
        if (!minutes) continue;
        const hasSchool = schoolDays.has(day);
        const limit = dailyLimitFor(rules, hasSchool);
        if (minutes > limit) {
          let detail;
          if (rules.group === 'under15') {
            detail = hasSchool
              ? `The max is ${formatDuration(limit)} on a school day.`
              : `The max is ${formatDuration(limit)} on a day without school.`;
          } else {
            detail = `The max is ${formatDuration(limit)} per day for workers under 18.`;
          }
          warnings.push({
            id: `daily-${day}`,
            severity: 'error',
            kind: 'daily-limit',
            day,
            title: `${DAYS[day].long}: daily work limit exceeded`,
            message: `${formatDuration(minutes)} scheduled. ${detail}`,
          });
        }
      }
    }

    /* 4. Night work. */
    if (rules.enforce && rules.nightStart != null) {
      const offending = Array.from({ length: 7 }, () => []);
      for (const entry of work) {
        const interval = entryToInterval(entry);
        const day = Number(entry.day);
        if (!interval || !Number.isInteger(day) || day < 0 || day > 6) continue;
        if (interval.start < rules.nightEnd || interval.end > rules.nightStart) {
          offending[day].push(interval);
        }
      }

      offending.forEach((intervals, day) => {
        if (!intervals.length) return;
        const times = intervals
          .sort((a, b) => a.start - b.start)
          .map((interval) => `${fromMinutes(interval.start)}–${fromMinutes(interval.end)}`)
          .join(', ');

        if (rules.group === 'under15') {
          warnings.push({
            id: `night-${day}`,
            severity: 'error',
            kind: 'night-work',
            day,
            title: `${DAYS[day].long}: work outside allowed hours`,
            message:
              `Under 15, work is only allowed between 06:00 and 20:00. ` +
              `${DAYS[day].long} has a shift ${times}.`,
          });
        } else {
          warnings.push({
            id: `night-${day}`,
            severity: 'warning',
            kind: 'night-work',
            day,
            title: `${DAYS[day].long}: late-night work`,
            message:
              `Under 18, the main rule is no work between 21:00 and 06:00. ` +
              `${DAYS[day].long} has a shift ${times}. Some job types are exempt.`,
          });
        }
      });
    }

    /* 5. Daily rest between shifts on consecutive days. */
    if (rules.enforce) {
      for (let day = 0; day < 6; day += 1) {
        if (!workByDay[day] || !workByDay[day + 1]) continue;
        const todayIntervals = intervalsForDay(work, day);
        const nextIntervals = intervalsForDay(work, day + 1);
        if (!todayIntervals.length || !nextIntervals.length) continue;

        const lastEnd = Math.max(...todayIntervals.map((interval) => interval.end));
        const nextStart = Math.min(...nextIntervals.map((interval) => interval.start)) + MINUTES_PER_DAY;
        const rest = nextStart - lastEnd;

        if (rest < rules.restMinutes) {
          warnings.push({
            id: `rest-${day}`,
            severity: 'warning',
            kind: 'rest',
            day,
            title: `Short rest between ${DAYS[day].long} and ${DAYS[day + 1].long}`,
            message:
              `Only ${formatDuration(rest)} between shifts. ` +
              `You need at least ${formatDuration(rules.restMinutes)} of continuous rest.`,
          });
        }
      }
    }

    /* 6. Work shifts that double-book each other. */
    for (const overlap of workOverlaps) {
      warnings.push({
        id: `work-overlap-${overlap.day}-${overlap.start}-${overlap.end}`,
        severity: 'warning',
        kind: 'work-overlap',
        day: overlap.day,
        title: `${DAYS[overlap.day].long}: two work shifts overlap`,
        message:
          `Your work shifts overlap ${fromMinutes(overlap.start)}–${fromMinutes(overlap.end)}. ` +
          'Adjust the times so you are not double-booked.',
      });
    }

    const errorCount = warnings.filter((warning) => warning.severity === 'error').length;
    const warningCount = warnings.filter((warning) => warning.severity === 'warning').length;
    const infoCount = warnings.filter((warning) => warning.severity === 'info').length;

    return {
      rules,
      schoolByDay,
      workByDay,
      schoolDays,
      conflicts,
      workOverlaps,
      totals: {
        work: totalWork,
        school: totalSchool,
      },
      warnings,
      errorCount,
      warningCount,
      infoCount,
      status: errorCount ? 'error' : warningCount ? 'warning' : 'clear',
    };
  }

  /* ------------------------------------------------------------------ */
  /* Demo data                                                           */
  /* ------------------------------------------------------------------ */

  function demoState() {
    return {
      age: 14,
      school: [
        { id: 'demo-school-1', title: 'School', day: 0, start: '08:30', end: '14:00' },
        { id: 'demo-school-2', title: 'School', day: 1, start: '08:30', end: '14:00' },
        { id: 'demo-school-3', title: 'School', day: 2, start: '08:30', end: '14:00' },
        { id: 'demo-school-4', title: 'School', day: 3, start: '08:30', end: '14:00' },
        { id: 'demo-school-5', title: 'School', day: 4, start: '08:30', end: '13:00' },
      ],
      work: [
        { id: 'demo-work-1', title: 'Supermarket', day: 0, start: '16:00', end: '18:00' },
        { id: 'demo-work-2', title: 'Supermarket', day: 1, start: '13:00', end: '16:00' },
        { id: 'demo-work-3', title: 'Supermarket', day: 3, start: '16:00', end: '18:00' },
        { id: 'demo-work-4', title: 'Supermarket', day: 5, start: '10:00', end: '16:00' },
      ],
    };
  }

  return {
    DAYS,
    MINUTES_PER_DAY,
    WEEKS_PER_MONTH,
    toMinutes,
    fromMinutes,
    formatDuration,
    monthlyFromWeekly,
    normalizeHexColor,
    mixWithWhite,
    relativeLuminance,
    contrastRatio,
    readableInk,
    entryToInterval,
    intervalsForDay,
    mergeIntervals,
    intersectIntervals,
    totalMinutes,
    minutesByDay,
    findSchoolWorkConflicts,
    findEntryOverlaps,
    rulesForAge,
    dailyLimitFor,
    validateEntry,
    evaluate,
    demoState,
  };
});
