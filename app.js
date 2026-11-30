(function () {
  'use strict';

  const L = window.ScheduleLogic;
  if (!L) return;

  const STORAGE_KEY = 'ungvakt:v1';
  const DAYS = L.DAYS;
  const VIEWS = ['age', 'school', 'work', 'overview'];
  const STEP_LABELS = { age: 'Age', school: 'School', work: 'Work', overview: 'Week' };

  const DEFAULT_COLORS = { school: '#2563eb', work: '#ea580c' };

  const COLOR_PALETTE = [
    { value: '#2563eb', name: 'Blue' },
    { value: '#7c3aed', name: 'Violet' },
    { value: '#0d9488', name: 'Teal' },
    { value: '#16a34a', name: 'Green' },
    { value: '#ca8a04', name: 'Gold' },
    { value: '#ea580c', name: 'Orange' },
    { value: '#db2777', name: 'Pink' },
    { value: '#64748b', name: 'Slate' },
  ];

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  const el = {
    ageForm: $('#age-form'),
    ageInput: $('#age-input'),
    agePreview: $('#age-preview'),
    ageError: $('#age-error'),
    ageSubmit: $('#age-submit'),
    demoBtn: $('#demo-btn'),
    lowerSecondaryField: $('#lower-secondary-field'),

    schoolForm: $('#school-form'),
    schoolFormCard: $('#school-form-card'),
    schoolFormTitle: $('#school-form-title'),
    schoolTitle: $('#school-title'),
    schoolDay: $('#school-day'),
    schoolStart: $('#school-start'),
    schoolEnd: $('#school-end'),
    schoolError: $('#school-error'),
    schoolSubmit: $('#school-submit'),
    schoolCancel: $('#school-cancel'),
    schoolColors: $('[data-color-picker="school"]'),
    schoolColorCustom: $('#school-color-custom'),
    schoolTotal: $('#school-total'),
    schoolSummary: $('#school-summary'),
    schoolList: $('#school-list'),
    schoolSkip: $('#school-skip'),

    workForm: $('#work-form'),
    workFormCard: $('#work-form-card'),
    workFormTitle: $('#work-form-title'),
    workTitle: $('#work-title'),
    workDay: $('#work-day'),
    workStart: $('#work-start'),
    workEnd: $('#work-end'),
    workError: $('#work-error'),
    workSubmit: $('#work-submit'),
    workCancel: $('#work-cancel'),
    workFormHint: $('#work-form-hint'),
    workColors: $('[data-color-picker="work"]'),
    workColorCustom: $('#work-color-custom'),
    workLimit: $('#work-limit'),
    workTotal: $('#work-total'),
    workSummary: $('#work-summary'),
    workList: $('#work-list'),
    workSkip: $('#work-skip'),

    overviewAgePill: $('#overview-age-pill'),
    weekEmpty: $('#week-empty'),
    weekContent: $('#week-content'),
    overviewWarnings: $('#overview-warnings'),
    overviewMetrics: $('#overview-metrics'),
    calendar: $('#calendar'),
    rulesPanel: $('#rules-panel'),
    rulesSummary: $('#rules-summary'),
    rulesContent: $('#rules-content'),
    resetBtn: $('#reset-btn'),

    toast: $('#toast'),
    toastText: $('#toast-text'),
  };

  const lowerRadios = $$('input[name="lower-secondary"]');
  let state = emptyState();
  let editing = { school: null, work: null };
  let selectedColor = { school: DEFAULT_COLORS.school, work: DEFAULT_COLORS.work };
  let currentView = 'age';
  let toastTimer = null;
  let dragState = null;

  /* ------------------------------------------------------------------ */
  /* Small utilities                                                     */
  /* ------------------------------------------------------------------ */

  function icon(name, extraClass) {
    const cls = extraClass ? ` ${extraClass}` : '';
    return `<svg class="icon${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => {
      const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };
      return map[character];
    });
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function plural(count, singular, pluralForm) {
    return count === 1 ? singular : pluralForm;
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function scrollBehavior() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth';
  }

  function emptyState() {
    return { age: null, inLowerSecondary: false, school: [], work: [] };
  }

  function toast(message) {
    el.toastText.textContent = message;
    el.toast.classList.add('is-visible');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      el.toast.classList.remove('is-visible');
    }, 2600);
  }

  /* ------------------------------------------------------------------ */
  /* Storage                                                             */
  /* ------------------------------------------------------------------ */

  function sanitizeEntry(raw, maxDay, fallbackColor) {
    if (!raw || typeof raw !== 'object') return null;
    const day = Number(raw.day);
    const start = typeof raw.start === 'string' ? raw.start : '';
    const end = typeof raw.end === 'string' ? raw.end : '';
    if (!Number.isInteger(day) || day < 0 || day > maxDay) return null;
    if (L.validateEntry({ day, start, end })) return null;

    const fallbackTitle = maxDay === 4 ? 'Class' : 'Work';
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : makeId(),
      title: String(raw.title || '').trim().slice(0, 40) || fallbackTitle,
      day,
      start,
      end,
      color: L.normalizeHexColor(raw.color) || fallbackColor,
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();

      const data = JSON.parse(raw);
      const age = Number(data.age);
      if (!Number.isInteger(age) || age < 13 || age > 99) return emptyState();

      const school = (Array.isArray(data.school) ? data.school : [])
        .map((entry) => sanitizeEntry(entry, 4, DEFAULT_COLORS.school))
        .filter(Boolean)
        .slice(0, 200);
      const work = (Array.isArray(data.work) ? data.work : [])
        .map((entry) => sanitizeEntry(entry, 6, DEFAULT_COLORS.work))
        .filter(Boolean)
        .slice(0, 200);

      return {
        age,
        inLowerSecondary: age >= 15 && age <= 17 && data.inLowerSecondary === true,
        school,
        work,
      };
    } catch (error) {
      return emptyState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // The app still works in memory if storage is unavailable.
    }
  }

  /* ------------------------------------------------------------------ */
  /* Age                                                                 */
  /* ------------------------------------------------------------------ */

  function groupLabel(rules, age) {
    if (rules.group === 'under15' && age >= 15) return 'Under 15 / ungdomsskolen';
    return rules.label;
  }

  function readLowerSecondary() {
    const checked = lowerRadios.find((radio) => radio.checked);
    if (!checked) return null;
    return checked.value === 'yes';
  }

  function setLowerSecondaryChoice(value) {
    lowerRadios.forEach((radio) => {
      radio.checked = value !== null && (radio.value === 'yes') === value;
    });
  }

  function showAgeError(message) {
    el.ageError.textContent = message;
    el.ageError.hidden = false;
  }

  function hideAgeError() {
    el.ageError.hidden = true;
  }

  function previewMessage(message) {
    el.agePreview.classList.add('is-warning');
    el.agePreview.innerHTML = `<span class="preview-placeholder">${escapeHtml(message)}</span>`;
  }

  function renderAgePreview(age, lowerChoice) {
    el.agePreview.classList.remove('is-warning');

    if (age === null || Number.isNaN(age)) {
      el.agePreview.innerHTML =
        '<span class="preview-placeholder">Enter your age to see which rules apply.</span>';
      return;
    }

    if (!Number.isInteger(age)) {
      previewMessage('Use whole years, like 14.');
      return;
    }

    if (age < 13) {
      previewMessage('Ordinary work is not allowed under 13. This planner starts at 13.');
      return;
    }

    if (age > 99) {
      previewMessage('Enter a whole age between 13 and 99.');
      return;
    }

    const needsChoice = (age === 15 || age === 16) && lowerChoice === null;
    if (needsChoice) {
      el.agePreview.innerHTML =
        '<span class="preview-placeholder">One more answer: pick yes or no above so we can choose the right rules.</span>';
      return;
    }

    const rules = L.rulesForAge(age, lowerChoice === true);
    if (!rules) {
      previewMessage('Enter a whole age between 13 and 99.');
      return;
    }

    let chips;
    if (rules.group === 'under15') {
      chips = ['Max 12h/week', '2h school days', '7h days off', 'No work 20:00–06:00'];
    } else if (rules.group === 'under18') {
      chips = ['Max 40h/week', 'Max 8h/day', 'No work 21:00–06:00'];
    } else {
      chips = ['Adult rules', 'No youth hour caps', 'Clashes still checked'];
    }

    el.agePreview.innerHTML = `
      <div class="preview-head">
        <span class="rule-dot ${rules.group}"></span>
        <span>${escapeHtml(groupLabel(rules, age))} · ${escapeHtml(rules.sublabel)}</span>
      </div>
      <div class="preview-chips">
        ${chips.map((chip) => `<span class="rule-chip">${chip}</span>`).join('')}
      </div>
    `;
  }

  function updateAgeUI() {
    hideAgeError();

    const raw = el.ageInput.value.trim();
    const age = raw === '' ? null : Number(raw);
    const showLower = age >= 15 && age <= 17;
    el.lowerSecondaryField.hidden = !showLower;

    if (!showLower) {
      setLowerSecondaryChoice(null);
    }

    const lowerChoice = showLower ? readLowerSecondary() : null;
    const ageValid = age !== null && Number.isInteger(age) && age >= 13 && age <= 99;
    const needsChoice = showLower && lowerChoice === null;

    el.ageSubmit.disabled = !ageValid || needsChoice;
    renderAgePreview(age, lowerChoice);
  }

  function renderAgeView() {
    if (document.activeElement !== el.ageInput) {
      el.ageInput.value = state.age ? String(state.age) : '';
    }

    if (state.age >= 15 && state.age <= 17) {
      setLowerSecondaryChoice(state.inLowerSecondary === true);
    } else {
      setLowerSecondaryChoice(null);
    }

    updateAgeUI();
  }

  function handleAgeSubmit(event) {
    event.preventDefault();

    const raw = el.ageInput.value.trim();
    const age = Number(raw);

    if (raw === '' || !Number.isInteger(age) || age < 13 || age > 99) {
      showAgeError('Enter a whole age between 13 and 99.');
      el.ageInput.focus();
      return;
    }

    const showLower = age >= 15 && age <= 17;
    const lowerChoice = showLower ? readLowerSecondary() : null;

    if (showLower && lowerChoice === null) {
      showAgeError('Choose whether you are still in ungdomsskolen.');
      const firstRadio = el.lowerSecondaryField.querySelector('input');
      if (firstRadio) firstRadio.focus();
      return;
    }

    state.age = age;
    state.inLowerSecondary = lowerChoice === true;
    saveState();
    renderAll();

    const hasEntries = state.school.length > 0 || state.work.length > 0;
    showView(hasEntries ? 'overview' : 'school');
  }

  /* ------------------------------------------------------------------ */
  /* Forms: shared                                                       */
  /* ------------------------------------------------------------------ */

  function showFormError(type, message) {
    const target = type === 'school' ? el.schoolError : el.workError;
    target.textContent = message;
    target.hidden = false;
  }

  function hideFormError(type) {
    const target = type === 'school' ? el.schoolError : el.workError;
    target.hidden = true;
  }

  /* ------------------------------------------------------------------ */
  /* Colours                                                             */
  /* ------------------------------------------------------------------ */

  function entryColor(entry, type) {
    return L.normalizeHexColor(entry && entry.color) || DEFAULT_COLORS[type];
  }

  function colorPickerFor(type) {
    return type === 'school' ? el.schoolColors : el.workColors;
  }

  function colorCustomFor(type) {
    return type === 'school' ? el.schoolColorCustom : el.workColorCustom;
  }

  function setFormColor(type, value) {
    const color = L.normalizeHexColor(value) || DEFAULT_COLORS[type];
    selectedColor[type] = color;

    const picker = colorPickerFor(type);
    if (picker) {
      $$('.color-swatch', picker).forEach((swatch) => {
        swatch.setAttribute('aria-pressed', String(swatch.dataset.color === color));
      });
    }

    const custom = colorCustomFor(type);
    if (custom) {
      custom.value = color;
      const customLabel = custom.closest('.color-custom');
      const isPreset = COLOR_PALETTE.some((item) => item.value === color);
      if (customLabel) customLabel.classList.toggle('is-active', !isPreset);
    }
  }

  function buildColorPickers() {
    [['school', el.schoolColors], ['work', el.workColors]].forEach(([type, picker]) => {
      if (!picker) return;
      const container = $('.color-swatches', picker);
      if (container) {
        container.innerHTML = COLOR_PALETTE.map(
          ({ value, name }) => `
            <button
              type="button"
              class="color-swatch"
              data-color="${value}"
              style="--swatch:${value};--swatch-ink:${L.readableInk(value)}"
              aria-label="${name}"
              title="${name}"
              aria-pressed="false"
            ></button>
          `
        ).join('');
      }
      setFormColor(type, DEFAULT_COLORS[type]);
    });
  }

  function handleColorPickerClick(event) {
    const swatch = event.target.closest('.color-swatch');
    if (!swatch) return;
    const picker = swatch.closest('[data-color-picker]');
    if (!picker) return;
    setFormColor(picker.dataset.colorPicker, swatch.dataset.color);
  }

  function updateSchoolFormMode() {
    const isEditing = Boolean(editing.school);
    el.schoolFormCard.classList.toggle('is-editing', isEditing);
    el.schoolFormTitle.textContent = isEditing ? 'Edit class' : 'Add a class';
    el.schoolSubmit.innerHTML = `${icon(isEditing ? 'check-circle' : 'plus')}${
      isEditing ? 'Save changes' : 'Add class'
    }`;
    el.schoolCancel.hidden = !isEditing;
  }

  function updateWorkFormMode() {
    const isEditing = Boolean(editing.work);
    el.workFormCard.classList.toggle('is-editing', isEditing);
    el.workFormTitle.textContent = isEditing ? 'Edit shift' : 'Add a shift';
    el.workSubmit.innerHTML = `${icon(isEditing ? 'check-circle' : 'plus')}${
      isEditing ? 'Save changes' : 'Add shift'
    }`;
    el.workCancel.hidden = !isEditing;
  }

  function resetSchoolForm(options) {
    const settings = options || {};
    editing.school = null;
    el.schoolTitle.value = '';
    setFormColor('school', DEFAULT_COLORS.school);
    if (!settings.keepDay) el.schoolDay.value = '0';
    if (!settings.keepTimes) {
      el.schoolStart.value = '08:30';
      el.schoolEnd.value = '14:00';
    }
    updateSchoolFormMode();
    hideFormError('school');
  }

  function resetWorkForm(options) {
    const settings = options || {};
    editing.work = null;
    el.workTitle.value = '';
    setFormColor('work', DEFAULT_COLORS.work);
    if (!settings.keepDay) el.workDay.value = '0';
    if (!settings.keepTimes) {
      el.workStart.value = '16:00';
      el.workEnd.value = '18:00';
    }
    updateWorkFormMode();
    hideFormError('work');
    renderWorkFormHint();
  }

  /* ------------------------------------------------------------------ */
  /* School view                                                         */
  /* ------------------------------------------------------------------ */

  function sortedEntries(entries) {
    return entries.slice().sort((a, b) => {
      const byDay = Number(a.day) - Number(b.day);
      if (byDay !== 0) return byDay;
      return (L.toMinutes(a.start) || 0) - (L.toMinutes(b.start) || 0);
    });
  }

  function entryRow(entry, type) {
    const start = L.toMinutes(entry.start);
    const end = L.toMinutes(entry.end);
    const duration = end - start;
    const fallbackTitle = type === 'school' ? 'Class' : 'Work';
    const title = entry.title || fallbackTitle;
    const dayName = DAYS[Number(entry.day)].long;
    const typeLabel = type === 'school' ? 'School' : 'Work';
    const isEditing = editing[type] === entry.id;
    const color = entryColor(entry, type);

    return `
      <div class="entry-row${isEditing ? ' is-editing' : ''}">
        <span class="entry-bar ${type}" style="--entry-color:${color}" aria-hidden="true"></span>
        <div class="entry-main">
          <span class="entry-title">${escapeHtml(title)}</span>
          <span class="entry-time">${entry.start}–${entry.end}</span>
        </div>
        <span class="entry-duration">${L.formatDuration(duration)}</span>
        <div class="entry-actions">
          <button class="icon-btn" type="button" data-action="edit-${type}" data-id="${escapeAttr(
            entry.id
          )}" aria-label="Edit ${escapeAttr(title)}, ${typeLabel} on ${dayName}" title="Edit">
            ${icon('pencil')}
          </button>
          <button class="icon-btn danger" type="button" data-action="delete-${type}" data-id="${escapeAttr(
            entry.id
          )}" aria-label="Remove ${escapeAttr(title)}, ${typeLabel} on ${dayName}" title="Remove">
            ${icon('trash')}
          </button>
        </div>
      </div>
    `;
  }

  function emptyListMarkup(type) {
    const isSchool = type === 'school';
    return `
      <div class="empty-list">
        <span class="empty-icon">${icon(isSchool ? 'calendar' : 'briefcase')}</span>
        <h3>${isSchool ? 'No classes yet' : 'No shifts yet'}</h3>
        <p>${
          isSchool
            ? 'Add your first class with the form — it takes a few seconds.'
            : 'Add your first shift with the form. Weekends are welcome.'
        }</p>
      </div>
    `;
  }

  function renderEntryList(type) {
    const entries = type === 'school' ? state.school : state.work;
    if (!entries.length) return emptyListMarkup(type);

    const rules = L.rulesForAge(state.age, state.inLowerSecondary);
    const minutesByDay = L.minutesByDay(entries);
    const schoolDays = new Set(state.school.map((entry) => Number(entry.day)));
    const sorted = sortedEntries(entries);

    let html = '';
    for (let day = 0; day < 7; day += 1) {
      const dayEntries = sorted.filter((entry) => Number(entry.day) === day);
      if (!dayEntries.length) continue;

      const total = minutesByDay[day];
      let totalLabel = L.formatDuration(total);
      let over = false;

      if (type === 'work' && rules && rules.enforce) {
        const limit = L.dailyLimitFor(rules, schoolDays.has(day));
        over = total > limit;
        totalLabel = `${L.formatDuration(total)} <span class="day-max">/ ${L.formatDuration(
          limit
        )} max</span>`;
      }

      html += `
        <div class="day-group">
          <div class="day-group-head">
            <h3>${DAYS[day].long}</h3>
            <span class="day-total${over ? ' is-over' : ''}">${totalLabel}</span>
          </div>
          ${dayEntries.map((entry) => entryRow(entry, type)).join('')}
        </div>
      `;
    }
    return html;
  }

  function renderSchoolView() {
    const total = L.minutesByDay(state.school).reduce((sum, value) => sum + value, 0);
    const dayCount = new Set(state.school.map((entry) => Number(entry.day))).size;
    const count = state.school.length;

    el.schoolTotal.textContent = L.formatDuration(total);
    el.schoolSummary.textContent = count
      ? `${count} class${plural(count, '', 'es')} · ${dayCount} ${plural(
          dayCount,
          'day',
          'days'
        )}`
      : 'No classes yet';
    el.schoolList.innerHTML = renderEntryList('school');
  }

  function handleSchoolSubmit(event) {
    event.preventDefault();

    const day = Number(el.schoolDay.value);
    const start = el.schoolStart.value;
    const end = el.schoolEnd.value;
    const error = L.validateEntry({ day, start, end });
    if (error) {
      showFormError('school', error);
      return;
    }

    const title = (el.schoolTitle.value.trim() || 'Class').slice(0, 40);
    const color = L.normalizeHexColor(selectedColor.school) || DEFAULT_COLORS.school;
    const wasEditing = Boolean(editing.school);

    if (editing.school) {
      const entry = state.school.find((item) => item.id === editing.school);
      if (entry) {
        entry.title = title;
        entry.day = day;
        entry.start = start;
        entry.end = end;
        entry.color = color;
      }
    } else {
      state.school.push({ id: makeId(), title, day, start, end, color });
    }

    saveState();
    editing.school = null;
    resetSchoolForm({ keepDay: true, keepTimes: true });
    renderAll();
    toast(wasEditing ? 'Class updated.' : 'Class added.');
    el.schoolTitle.focus();
  }

  function startSchoolEdit(id) {
    const entry = state.school.find((item) => item.id === id);
    if (!entry) return;

    editing.school = id;
    el.schoolTitle.value = entry.title;
    el.schoolDay.value = String(entry.day);
    el.schoolStart.value = entry.start;
    el.schoolEnd.value = entry.end;
    setFormColor('school', entryColor(entry, 'school'));
    updateSchoolFormMode();
    hideFormError('school');
    renderSchoolView();
    el.schoolFormCard.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    el.schoolTitle.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ */
  /* Work view                                                           */
  /* ------------------------------------------------------------------ */

  function currentRules() {
    return L.rulesForAge(state.age, state.inLowerSecondary);
  }

  function renderWorkLimit() {
    const rules = currentRules();
    if (!rules) {
      el.workLimit.hidden = true;
      el.workLimit.innerHTML = '';
      return;
    }

    el.workLimit.hidden = false;
    const total = L.minutesByDay(state.work).reduce((sum, value) => sum + value, 0);
    const monthly = L.monthlyFromWeekly(total);
    const max = rules.weeklyMax;
    const percentage = Math.max(0, Math.min(100, Math.round((total / max) * 100)));

    let stateClass = '';
    if (rules.enforce) {
      if (total > max) stateClass = 'is-over';
      else if (total === max) stateClass = 'is-reached';
    } else if (total > max) {
      stateClass = 'is-reached';
    }

    const note =
      rules.group === 'under15'
        ? '2h on school days · 7h on days off school'
        : rules.group === 'under18'
        ? 'Max 8h per day · 40h per week'
        : 'Adult rules — overtime is allowed';
    const label = rules.enforce ? 'Your weekly limit' : 'Standard work week';

    el.workLimit.innerHTML = `
      <div class="limit-top">
        <div>
          <span class="limit-label">${label}</span>
          <div class="limit-value">${L.formatDuration(total)} <span class="of">of ${L.formatDuration(
            max
          )}</span></div>
        </div>
        <p class="limit-note">${note}</p>
      </div>
      <div class="progress ${stateClass}" role="progressbar" aria-label="Weekly work hours" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percentage}">
        <span style="width:${percentage}%"></span>
      </div>
      <p class="limit-month">
        Monthly estimate <strong>≈ ${L.formatDuration(monthly)}</strong>
        <span>this week × ${L.WEEKS_PER_MONTH.toFixed(2)}</span>
      </p>
    `;
  }

  function renderWorkFormHint() {
    const rules = currentRules();
    if (!rules || !rules.enforce) {
      el.workFormHint.hidden = true;
      return;
    }

    const day = Number(el.workDay.value);
    const hasSchool = state.school.some((entry) => Number(entry.day) === day);
    const limit = L.dailyLimitFor(rules, hasSchool);

    if (rules.group === 'under15') {
      el.workFormHint.textContent = hasSchool
        ? `School day — max ${L.formatDuration(limit)} of work.`
        : `No school on this day — max ${L.formatDuration(limit)} of work.`;
    } else {
      el.workFormHint.textContent = `Max ${L.formatDuration(limit)} of work per day.`;
    }
    el.workFormHint.hidden = false;
  }

  function renderWorkView() {
    const total = L.minutesByDay(state.work).reduce((sum, value) => sum + value, 0);
    const dayCount = new Set(state.work.map((entry) => Number(entry.day))).size;
    const count = state.work.length;

    el.workTotal.textContent = L.formatDuration(total);
    el.workSummary.textContent = count
      ? `${count} shift${plural(count, '', 's')} · ${dayCount} ${plural(dayCount, 'day', 'days')}`
      : 'No shifts yet';
    el.workList.innerHTML = renderEntryList('work');
    renderWorkLimit();
    renderWorkFormHint();
  }

  function handleWorkSubmit(event) {
    event.preventDefault();

    const day = Number(el.workDay.value);
    const start = el.workStart.value;
    const end = el.workEnd.value;
    const error = L.validateEntry({ day, start, end });
    if (error) {
      showFormError('work', error);
      return;
    }

    const title = (el.workTitle.value.trim() || 'Work').slice(0, 40);
    const color = L.normalizeHexColor(selectedColor.work) || DEFAULT_COLORS.work;
    const wasEditing = Boolean(editing.work);

    if (editing.work) {
      const entry = state.work.find((item) => item.id === editing.work);
      if (entry) {
        entry.title = title;
        entry.day = day;
        entry.start = start;
        entry.end = end;
        entry.color = color;
      }
    } else {
      state.work.push({ id: makeId(), title, day, start, end, color });
    }

    saveState();
    editing.work = null;
    resetWorkForm({ keepDay: true, keepTimes: true });
    renderAll();
    toast(wasEditing ? 'Shift updated.' : 'Shift added.');
    el.workTitle.focus();
  }

  function startWorkEdit(id) {
    const entry = state.work.find((item) => item.id === id);
    if (!entry) return;

    editing.work = id;
    el.workTitle.value = entry.title;
    el.workDay.value = String(entry.day);
    el.workStart.value = entry.start;
    el.workEnd.value = entry.end;
    setFormColor('work', entryColor(entry, 'work'));
    updateWorkFormMode();
    hideFormError('work');
    renderWorkView();
    el.workFormCard.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    el.workTitle.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ */
  /* Delete                                                              */
  /* ------------------------------------------------------------------ */

  function deleteEntry(type, id) {
    const entries = state[type];
    const entry = entries.find((item) => item.id === id);
    if (!entry) return;

    const noun = type === 'school' ? 'class' : 'shift';
    const title = entry.title || (type === 'school' ? 'Class' : 'Work');
    const dayName = DAYS[Number(entry.day)].long;

    if (!window.confirm(`Remove “${title}” on ${dayName}?`)) return;

    state[type] = entries.filter((item) => item.id !== id);

    if (editing[type] === id) {
      if (type === 'school') resetSchoolForm();
      else resetWorkForm();
    }

    saveState();
    renderAll();
    toast(type === 'school' ? 'Class removed.' : 'Shift removed.');
  }

  function handleEntryClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id;

    if (action === 'edit-school') startSchoolEdit(id);
    else if (action === 'delete-school') deleteEntry('school', id);
    else if (action === 'edit-work') startWorkEdit(id);
    else if (action === 'delete-work') deleteEntry('work', id);
  }

  /* ------------------------------------------------------------------ */
  /* Overview                                                            */
  /* ------------------------------------------------------------------ */

  function statusIconName(kind) {
    if (kind === 'error') return 'alert-triangle';
    if (kind === 'warning') return 'alert-circle';
    if (kind === 'clear') return 'check-circle';
    return 'info';
  }

  function statusBanner(kind, title, message, action) {
    const actionHtml = action
      ? ` <button type="button" class="text-link" data-nav="${action.nav}">${action.label}</button>`
      : '';
    return `
      <div class="status-banner status-${kind}">
        <span class="status-icon">${icon(statusIconName(kind))}</span>
        <div>
          <strong>${escapeHtml(title)}</strong>
          <p>${escapeHtml(message)}${actionHtml}</p>
        </div>
      </div>
    `;
  }

  function warningCard(warning) {
    const iconName =
      warning.severity === 'error'
        ? 'alert-triangle'
        : warning.severity === 'warning'
        ? 'alert-circle'
        : warning.severity === 'info'
        ? 'info'
        : 'check-circle';

    return `
      <article class="alert alert-${warning.severity}">
        <span class="alert-icon">${icon(iconName)}</span>
        <div class="alert-body">
          <h3>${escapeHtml(warning.title)}</h3>
          <p>${escapeHtml(warning.message)}</p>
        </div>
      </article>
    `;
  }

  function renderWarnings(result) {
    const hasSchool = state.school.length > 0;
    const hasWork = state.work.length > 0;
    const blocks = [];

    if (result.errorCount > 0) {
      blocks.push(
        statusBanner(
          'error',
          `${result.errorCount} ${plural(result.errorCount, 'thing', 'things')} ${
            result.errorCount === 1 ? 'needs' : 'need'
          } fixing`,
          'Fix the red items below to stay within the rules for your age.'
        )
      );
    } else if (result.warningCount > 0) {
      blocks.push(
        statusBanner(
          'warning',
          `${result.warningCount} ${plural(result.warningCount, 'thing', 'things')} to check`,
          'Nothing is broken, but these are worth a look.'
        )
      );
    } else if (hasSchool && hasWork) {
      blocks.push(
        statusBanner(
          'clear',
          'Your week is clear',
          'No school/work clashes, and your work hours fit the rules for your age.'
        )
      );
    }

    if (!hasSchool) {
      blocks.push(
        statusBanner(
          'info',
          'No school on the schedule yet',
          'Add your classes so we can check clashes and use the right daily limits for your age.',
          { nav: 'school', label: 'Add school' }
        )
      );
    }

    if (!hasWork) {
      blocks.push(
        statusBanner(
          'info',
          'No work shifts yet',
          'Your school week is in. Add work and we’ll check clashes and weekly limits.',
          { nav: 'work', label: 'Add work' }
        )
      );
    }

    for (const warning of result.warnings) {
      blocks.push(warningCard(warning));
    }

    el.overviewWarnings.innerHTML = blocks.join('');
  }

  function metricMarkup(label, value, sub, options) {
    const settings = options || {};
    const classes = settings.className ? ` ${settings.className}` : '';
    let progress = '';
    if (typeof settings.progress === 'number') {
      progress = `
        <div class="progress ${settings.progressClass || ''}" role="progressbar" aria-label="${escapeAttr(
        settings.progressLabel || label
      )}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${settings.progress}">
          <span style="width:${settings.progress}%"></span>
        </div>
      `;
    }
    return `
      <div class="metric${classes}">
        <span class="metric-label">${label}</span>
        <strong class="metric-value">${value}</strong>
        <span class="metric-sub">${sub}</span>
        ${progress}
      </div>
    `;
  }

  function renderMetrics(result) {
    const work = result.totals.work;
    const monthlyWork = L.monthlyFromWeekly(work);
    const weeklyMax = result.rules.weeklyMax;
    const percentage = Math.max(0, Math.min(100, Math.round((work / weeklyMax) * 100)));

    let workClass = '';
    let workSub = `of ${L.formatDuration(weeklyMax)} max`;
    let progressClass = '';

    if (result.rules.enforce) {
      if (work > weeklyMax) {
        workClass = 'is-over';
        progressClass = 'is-over';
        workSub = `${L.formatDuration(work - weeklyMax)} over the ${L.formatDuration(
          weeklyMax
        )} limit`;
      } else if (work === weeklyMax && work > 0) {
        workClass = 'is-reached';
        progressClass = 'is-reached';
        workSub = `${L.formatDuration(weeklyMax)} limit reached`;
      }
    } else {
      progressClass = work > weeklyMax ? 'is-reached' : '';
      workSub =
        work > weeklyMax
          ? `standard week is ${L.formatDuration(weeklyMax)} · overtime may apply`
          : `standard week is ${L.formatDuration(weeklyMax)}`;
    }

    const schoolDays = result.schoolDays.size;
    const conflictDays = [...new Set(result.conflicts.map((conflict) => conflict.day))].sort(
      (a, b) => a - b
    );
    const conflictSub = conflictDays.length
      ? conflictDays.length === 1
        ? DAYS[conflictDays[0]].long
        : conflictDays.map((day) => DAYS[day].short).join(', ')
      : 'No school/work overlaps';

    el.overviewMetrics.innerHTML = [
      metricMarkup('Work this week', L.formatDuration(work), workSub, {
        className: workClass,
        progress: percentage,
        progressClass,
        progressLabel: 'Weekly work hours',
      }),
      metricMarkup(
        'Work this month',
        `≈ ${L.formatDuration(monthlyWork)}`,
        `estimate · ${L.formatDuration(work)}/week × ${L.WEEKS_PER_MONTH.toFixed(2)}`
      ),
      metricMarkup(
        'School this week',
        L.formatDuration(result.totals.school),
        schoolDays ? `${schoolDays} school ${plural(schoolDays, 'day', 'days')}` : 'No classes yet'
      ),
      metricMarkup(
        'School/work clashes',
        String(result.conflicts.length),
        conflictSub,
        {
          className: result.conflicts.length ? 'is-over' : 'is-clear',
        }
      ),
    ].join('');
  }

  function renderCalendar(result) {
    const items = [];
    for (const entry of state.school) {
      const interval = L.entryToInterval(entry);
      if (interval) items.push({ ...entry, ...interval, type: 'school' });
    }
    for (const entry of state.work) {
      const interval = L.entryToInterval(entry);
      if (interval) items.push({ ...entry, ...interval, type: 'work' });
    }

    if (!items.length) {
      el.calendar.innerHTML = '';
      return;
    }

    const defaultStart = 7 * 60;
    const defaultEnd = 21 * 60;
    let rangeStart = Math.min(defaultStart, ...items.map((item) => item.start));
    let rangeEnd = Math.max(defaultEnd, ...items.map((item) => item.end));
    rangeStart = Math.max(0, Math.floor(rangeStart / 60) * 60);
    rangeEnd = Math.min(L.MINUTES_PER_DAY, Math.ceil(rangeEnd / 60) * 60);
    const height = rangeEnd - rangeStart;

    const conflictDays = new Set(result.conflicts.map((conflict) => conflict.day));

    const headCells = DAYS.map((day, index) => {
      const weekend = index >= 5 ? ' is-weekend' : '';
      const dot = conflictDays.has(index)
        ? '<span class="cal-conflict-dot" title="School and work overlap" aria-label="Conflict"></span>'
        : '';
      return `<div class="cal-day-head${weekend}">${day.short}${dot}</div>`;
    }).join('');

    let timeLabels = '';
    for (let minute = rangeStart; minute < rangeEnd; minute += 60) {
      timeLabels += `<span class="cal-time" style="top:${minute - rangeStart}px">${L.fromMinutes(
        minute
      )}</span>`;
    }

    const columns = DAYS.map((day, index) => {
      const dayItems = items
        .filter((item) => Number(item.day) === index)
        .sort((a, b) => a.start - b.start || (a.type === 'school' ? -1 : 1));

      const blocks = dayItems
        .map((item) => {
          const top = item.start - rangeStart;
          const blockHeight = item.end - item.start;
          const tiny = blockHeight < 24;
          const fallbackTitle = item.type === 'school' ? 'Class' : 'Work';
          const title = item.title || fallbackTitle;
          const typeLabel = item.type === 'school' ? 'School' : 'Work';
          const color = entryColor(item, item.type);
          const background = L.mixWithWhite(color, 0.86);
          const border = L.mixWithWhite(color, 0.62);
          const ink = L.readableInk(background);
          const label = `${day.long} · ${typeLabel} · ${title} · ${L.fromMinutes(
            item.start
          )}–${L.fromMinutes(item.end)}. Drag to move.`;

          return `
            <div
              class="cal-block block-${item.type}${tiny ? ' is-tiny' : ''}"
              style="top:${top}px;height:${blockHeight}px;--entry-color:${color};--entry-bg:${background};--entry-border:${border};--entry-ink:${ink}"
              role="group"
              aria-label="${escapeAttr(label)}"
              title="${escapeAttr(label)}"
              data-id="${escapeAttr(item.id)}"
              data-type="${item.type}"
            >
              <span class="cal-block-title">${escapeHtml(title)}</span>
              <span class="cal-block-time">${L.fromMinutes(item.start)}–${L.fromMinutes(
            item.end
          )}</span>
            </div>
          `;
        })
        .join('');

      const overlays = result.conflicts
        .filter((conflict) => conflict.day === index)
        .map((conflict) => {
          const top = conflict.start - rangeStart;
          const overlayHeight = conflict.end - conflict.start;
          const tiny = overlayHeight < 22;
          return `
            <div class="conflict-overlay${tiny ? ' is-tiny' : ''}" style="top:${top}px;height:${overlayHeight}px" role="group" aria-label="School and work overlap ${L.fromMinutes(
            conflict.start
          )} to ${L.fromMinutes(conflict.end)}">
              <span class="conflict-label">Overlap</span>
            </div>
          `;
        })
        .join('');

      return `<div class="cal-col${index >= 5 ? ' is-weekend' : ''}">${blocks}${overlays}</div>`;
    }).join('');

    el.calendar.innerHTML = `
      <div class="calendar" style="--cal-height:${height}px">
        <div class="cal-head">
          <div class="cal-corner"></div>
          ${headCells}
        </div>
        <div class="cal-body">
          <div class="cal-times">${timeLabels}</div>
          ${columns}
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------ */
  /* Drag calendar blocks                                                */
  /* ------------------------------------------------------------------ */

  function clearCalendarDrag() {
    if (!dragState) return;
    window.removeEventListener('pointermove', handleCalendarPointerMove);
    window.removeEventListener('pointerup', handleCalendarPointerUp);
    window.removeEventListener('pointercancel', handleCalendarPointerUp);
    window.removeEventListener('keydown', handleCalendarDragKeydown);

    if (dragState.block) {
      dragState.block.classList.remove('is-dragging');
      dragState.block.style.transform = '';
    }
    if (dragState.timeLabel && dragState.originalTimeText !== null) {
      dragState.timeLabel.textContent = dragState.originalTimeText;
    }
    dragState.columns.forEach((column) => column.classList.remove('is-drop-target'));
    document.body.classList.remove('is-calendar-dragging');
    dragState = null;
  }

  function calendarDayFromPointer(drag, clientX) {
    let closestDay = drag.originDay;
    let closestDistance = Infinity;

    drag.columns.forEach((column, index) => {
      const rect = column.getBoundingClientRect();
      const inside = clientX >= rect.left && clientX <= rect.right;
      const distance = Math.abs(clientX - (rect.left + rect.width / 2));
      if (inside) {
        closestDay = index;
        closestDistance = 0;
      } else if (distance < closestDistance) {
        closestDay = index;
        closestDistance = distance;
      }
    });

    return closestDay;
  }

  function handleCalendarPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const block = event.target.closest('.cal-block[data-id]');
    if (!block) return;

    const type = block.dataset.type;
    const id = block.dataset.id;
    const entries = type === 'school' ? state.school : state.work;
    const entry = entries.find((item) => item.id === id);
    const interval = entry ? L.entryToInterval(entry) : null;
    if (!entry || !interval) return;

    clearCalendarDrag();

    const columns = $$('.cal-col', el.calendar);
    if (!columns.length) return;

    dragState = {
      pointerId: event.pointerId,
      type,
      id,
      entry,
      block,
      columns,
      timeLabel: $('.cal-block-time', block),
      originalTimeText: $('.cal-block-time', block)
        ? $('.cal-block-time', block).textContent
        : null,
      originDay: Number(entry.day),
      originStart: interval.start,
      duration: interval.end - interval.start,
      startX: event.clientX,
      startY: event.clientY,
      targetDay: Number(entry.day),
      targetStart: interval.start,
      moved: false,
    };

    if (block.setPointerCapture) {
      try {
        block.setPointerCapture(event.pointerId);
      } catch (error) {
        // Pointer capture can fail if the pointer was released already.
      }
    }

    window.addEventListener('pointermove', handleCalendarPointerMove);
    window.addEventListener('pointerup', handleCalendarPointerUp);
    window.addEventListener('pointercancel', handleCalendarPointerUp);
    window.addEventListener('keydown', handleCalendarDragKeydown);
  }

  function handleCalendarPointerMove(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;

    if (!dragState.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      dragState.moved = true;
      dragState.block.classList.add('is-dragging');
      document.body.classList.add('is-calendar-dragging');
    }

    event.preventDefault();

    const snappedMinutes = Math.round(dy / 15) * 15;
    const maxStart = L.MINUTES_PER_DAY - 1 - dragState.duration;
    const newStart = Math.max(0, Math.min(maxStart, dragState.originStart + snappedMinutes));
    let newDay = calendarDayFromPointer(dragState, event.clientX);
    if (dragState.type === 'school' && newDay > 4) newDay = 4;

    dragState.targetDay = newDay;
    dragState.targetStart = newStart;

    const originColumn = dragState.columns[dragState.originDay];
    const targetColumn = dragState.columns[newDay];
    if (originColumn && targetColumn) {
      const shiftX =
        targetColumn.getBoundingClientRect().left - originColumn.getBoundingClientRect().left;
      dragState.block.style.transform = `translate(${shiftX}px, ${newStart - dragState.originStart}px)`;
    }

    if (dragState.timeLabel) {
      dragState.timeLabel.textContent = `${L.fromMinutes(newStart)}–${L.fromMinutes(
        newStart + dragState.duration
      )}`;
    }

    dragState.columns.forEach((column, index) => {
      column.classList.toggle('is-drop-target', index === newDay);
    });
  }

  function handleCalendarDragKeydown(event) {
    if (event.key === 'Escape' && dragState) {
      event.preventDefault();
      clearCalendarDrag();
    }
  }

  function handleCalendarPointerUp(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    const drag = dragState;
    const changed = drag.targetDay !== drag.originDay || drag.targetStart !== drag.originStart;

    if (!drag.moved || !changed) {
      clearCalendarDrag();
      return;
    }

    const entry = drag.entry;
    entry.day = drag.targetDay;
    entry.start = L.fromMinutes(drag.targetStart);
    entry.end = L.fromMinutes(drag.targetStart + drag.duration);

    if (editing[drag.type] === drag.id) {
      if (drag.type === 'school') {
        el.schoolDay.value = String(entry.day);
        el.schoolStart.value = entry.start;
        el.schoolEnd.value = entry.end;
      } else {
        el.workDay.value = String(entry.day);
        el.workStart.value = entry.start;
        el.workEnd.value = entry.end;
      }
    }

    clearCalendarDrag();
    saveState();
    renderAll();

    const noun = drag.type === 'school' ? 'Class' : 'Shift';
    toast(`${noun} moved to ${DAYS[entry.day].long}, ${entry.start}–${entry.end}.`);
  }

  function renderRules(result) {
    const rules = result.rules;
    const groupTitle = groupLabel(rules, state.age);
    el.rulesSummary.textContent = `${groupTitle} · ${rules.sublabel}`;

    let bullets;
    if (rules.group === 'under15') {
      bullets = [
        'Max <strong>2h</strong> of work on a school day and <strong>7h</strong> on a day without school.',
        'Max <strong>12h</strong> of work in a school week.',
        'Work only between <strong>06:00 and 20:00</strong>.',
        'At least <strong>14h</strong> of continuous rest between work days.',
        '<strong>No overtime</strong> allowed.',
      ];
    } else if (rules.group === 'under18') {
      bullets = [
        'Max <strong>8h</strong> of work per day and <strong>40h</strong> per week, including across multiple jobs.',
        'Main rule: <strong>no work between 21:00 and 06:00</strong>. Some job types are exempt.',
        'At least <strong>12h</strong> of continuous rest between work days.',
        '<strong>No overtime</strong> allowed.',
      ];
    } else {
      bullets = [
        'Standard working time is <strong>40h per week</strong> and <strong>9h per day</strong>; overtime follows adult rules.',
        'The youth work limits <strong>do not apply</strong>.',
        'School/work clashes are <strong>still checked</strong>.',
      ];
    }

    el.rulesContent.innerHTML = `
      <ul class="rules-list">
        ${bullets.map((bullet) => `<li>${bullet}</li>`).join('')}
      </ul>
      <p class="rules-note">
        <strong>MVP assumptions:</strong> a normal school week; shifts start and end on the same day;
        15–17 are treated as finished lower secondary unless you said you’re still in ungdomsskolen.
        Not checked: breaks, the 48h weekly rest, school-holiday limits (7h/day and 35h/week for
        under 15), combined limits for work that is part of school, and exemptions such as
        cultural/sport work or certain night jobs. This is guidance, not legal advice.
      </p>
      <a class="rules-source" href="https://www.arbeidstilsynet.no/arbeidstid-og-organisering/tilrettelegging/ungdom-i-arbeid/arbeidstid-for-personer-under-18-ar/" target="_blank" rel="noopener">
        Read the rules at Arbeidstilsynet
        ${icon('external')}
      </a>
    `;
  }

  function renderOverviewView() {
    if (!state.age) return;

    const result = L.evaluate(state);
    if (!result) return;

    el.overviewAgePill.textContent = `Age ${state.age} · ${groupLabel(result.rules, state.age)}`;

    const hasSchool = state.school.length > 0;
    const hasWork = state.work.length > 0;

    if (!hasSchool && !hasWork) {
      el.weekEmpty.hidden = false;
      el.weekContent.hidden = true;
    } else {
      el.weekEmpty.hidden = true;
      el.weekContent.hidden = false;
      renderWarnings(result);
      renderMetrics(result);
      renderCalendar(result);
    }

    renderRules(result);
  }

  /* ------------------------------------------------------------------ */
  /* Navigation + rendering                                              */
  /* ------------------------------------------------------------------ */

  function updateDocumentTitle() {
    const titles = {
      age: 'UngVakt — your age',
      school: 'UngVakt — school schedule',
      work: 'UngVakt — work schedule',
      overview: 'UngVakt — your week',
    };
    document.title = titles[currentView] || 'UngVakt';
  }

  function renderStepper() {
    const completed = {
      age: Boolean(state.age),
      school: state.school.length > 0,
      work: state.work.length > 0,
      overview: false,
    };

    $$('.step').forEach((step) => {
      const name = step.dataset.nav;
      if (!VIEWS.includes(name)) return;
      const active = name === currentView;
      const done = !active && completed[name];

      step.classList.toggle('is-active', active);
      step.classList.toggle('is-complete', done);

      if (active) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');

      const number = $('.step-num', step);
      if (done) {
        number.innerHTML = icon('check-circle');
      } else {
        number.textContent = String(VIEWS.indexOf(name) + 1);
      }
    });
  }

  function showView(name, options) {
    const settings = options || {};
    let target = VIEWS.includes(name) ? name : 'age';

    if (target !== 'age' && !state.age) {
      toast('Enter your age first.');
      target = 'age';
    }

    currentView = target;

    VIEWS.forEach((viewName) => {
      const view = $(`#view-${viewName}`);
      if (!view) return;
      const active = viewName === target;
      view.hidden = !active;
      view.classList.toggle('is-active', active);
    });

    renderStepper();
    updateDocumentTitle();

    if (target === 'age') renderAgeView();
    else if (target === 'school') renderSchoolView();
    else if (target === 'work') renderWorkView();
    else if (target === 'overview') renderOverviewView();

    if (settings.scroll !== false) {
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    }

    if (settings.focus !== false) {
      const heading = $(`#view-${target} h1`);
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }
  }

  function renderAll() {
    renderStepper();
    renderAgeView();
    renderSchoolView();
    renderWorkView();
    if (state.age) renderOverviewView();
  }

  /* ------------------------------------------------------------------ */
  /* Demo + reset                                                        */
  /* ------------------------------------------------------------------ */

  function loadDemo(options) {
    const settings = options || {};

    if (
      settings.confirmReplace &&
      (state.school.length > 0 || state.work.length > 0) &&
      !window.confirm('Replace your current schedule with the demo week?')
    ) {
      return;
    }

    const demo = L.demoState();
    state = {
      age: demo.age,
      inLowerSecondary: false,
      school: demo.school.map((entry) => ({ ...entry, color: entryColor(entry, 'school') })),
      work: demo.work.map((entry) => ({ ...entry, color: entryColor(entry, 'work') })),
    };
    editing = { school: null, work: null };
    saveState();
    resetSchoolForm();
    resetWorkForm();
    renderAll();

    showView('overview', {
      scroll: settings.scroll !== false,
      focus: settings.focus !== false,
    });
    toast('Demo loaded: age 14 with a Tuesday clash.');
  }

  function resetEverything() {
    if (!window.confirm('Clear your age and all school and work entries?')) return;

    state = emptyState();
    editing = { school: null, work: null };
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      // Ignore storage failures.
    }

    resetSchoolForm();
    resetWorkForm();
    renderAll();
    showView('age');
    toast('Cleared — starting fresh.');
  }

  /* ------------------------------------------------------------------ */
  /* Events                                                              */
  /* ------------------------------------------------------------------ */

  function bindEvents() {
    /* Navigation */
    document.addEventListener('click', (event) => {
      const nav = event.target.closest('[data-nav]');
      if (!nav) return;
      event.preventDefault();
      showView(nav.dataset.nav);
    });

    /* Age */
    el.ageForm.addEventListener('submit', handleAgeSubmit);
    el.ageInput.addEventListener('input', updateAgeUI);
    lowerRadios.forEach((radio) => radio.addEventListener('change', updateAgeUI));
    el.demoBtn.addEventListener('click', () => loadDemo({ confirmReplace: true }));

    /* School form */
    el.schoolForm.addEventListener('submit', handleSchoolSubmit);
    el.schoolCancel.addEventListener('click', () => resetSchoolForm());
    el.schoolDay.addEventListener('change', () => hideFormError('school'));
    ['school-title', 'school-start', 'school-end'].forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.addEventListener('input', () => hideFormError('school'));
    });
    el.schoolList.addEventListener('click', handleEntryClick);
    el.schoolSkip.addEventListener('click', () => showView('work'));

    /* Work form */
    el.workForm.addEventListener('submit', handleWorkSubmit);
    el.workCancel.addEventListener('click', () => resetWorkForm());
    el.workDay.addEventListener('change', () => {
      hideFormError('work');
      renderWorkFormHint();
    });
    ['work-title', 'work-start', 'work-end'].forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.addEventListener('input', () => hideFormError('work'));
    });
    el.workList.addEventListener('click', handleEntryClick);
    el.workSkip.addEventListener('click', () => showView('overview'));

    /* Colours */
    [el.schoolColors, el.workColors].forEach((picker) => {
      if (picker) picker.addEventListener('click', handleColorPickerClick);
    });
    if (el.schoolColorCustom) {
      el.schoolColorCustom.addEventListener('input', () =>
        setFormColor('school', el.schoolColorCustom.value)
      );
    }
    if (el.workColorCustom) {
      el.workColorCustom.addEventListener('input', () =>
        setFormColor('work', el.workColorCustom.value)
      );
    }

    /* Overview */
    el.calendar.addEventListener('pointerdown', handleCalendarPointerDown);
    el.resetBtn.addEventListener('click', resetEverything);
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  function init() {
    state = loadState();
    buildColorPickers();
    setLowerSecondaryChoice(
      state.age >= 15 && state.age <= 17 ? state.inLowerSecondary : null
    );
    updateAgeUI();
    bindEvents();
    renderAll();

    const params = new URLSearchParams(window.location.search);
    if (params.has('demo')) {
      loadDemo({ scroll: false, focus: false });
      try {
        window.history.replaceState(null, '', window.location.pathname);
      } catch (error) {
        // Ignore history failures on unusual file:// setups.
      }
      return;
    }

    if (state.age) {
      showView('overview', { scroll: false, focus: false });
    } else {
      showView('age', { scroll: false, focus: false });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
