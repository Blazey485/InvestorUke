(function () {
	"use strict";

	const L = window.ScheduleLogic;
	if (!L) return;

	const STORAGE_KEY = "ungvakt:v1";
	const THEME_KEY = "ungvakt:theme";
	const DAYS = L.DAYS;
	const VIEWS = ["age", "school", "work", "overview"];
	const STEP_LABELS = {
		age: "Alder",
		school: "Skole",
		work: "Jobb",
		overview: "Uke"
	};

	const DEFAULT_COLORS = {
		school: "#2563eb",
		work: "#ea580c"
	};

	const COLOR_PALETTE = [
		{ value: "#2563eb", name: "Blå" },
		{ value: "#7c3aed", name: "Lilla" },
		{ value: "#0d9488", name: "Blågrønn" },
		{ value: "#16a34a", name: "Grønn" },
		{ value: "#ca8a04", name: "Gull" },
		{ value: "#ea580c", name: "Oransje" },
		{ value: "#db2777", name: "Rosa" },
		{ value: "#64748b", name: "Skifer" }
	];

	const EDGE_RESIZE_THRESHOLD = 8;
	const MIN_BLOCK_DURATION = 15;

	const $ = (selector, root) =>
		(root || document).querySelector(selector);
	const $$ = (selector, root) =>
		Array.from(
			(root || document).querySelectorAll(selector)
		);

	const el = {
		ageForm: $("#age-form"),
		ageInput: $("#age-input"),
		agePreview: $("#age-preview"),
		ageError: $("#age-error"),
		ageSubmit: $("#age-submit"),
		demoBtn: $("#demo-btn"),
		lowerSecondaryField: $("#lower-secondary-field"),

		schoolForm: $("#school-form"),
		schoolFormCard: $("#school-form-card"),
		schoolFormTitle: $("#school-form-title"),
		schoolTitle: $("#school-title"),
		schoolRoom: $("#school-room"),
		schoolTeacher: $("#school-teacher"),
		schoolDay: $("#school-day"),
		schoolStart: $("#school-start"),
		schoolEnd: $("#school-end"),
		schoolError: $("#school-error"),
		schoolSubmit: $("#school-submit"),
		schoolCancel: $("#school-cancel"),
		schoolColors: $('[data-color-picker="school"]'),
		schoolColorCustom: $("#school-color-custom"),
		schoolTotal: $("#school-total"),
		schoolSummary: $("#school-summary"),
		schoolList: $("#school-list"),
		schoolSkip: $("#school-skip"),
		breakDialog: $("#break-dialog"),
		breakForm: $("#break-form"),
		breakDialogTitle: $("#break-dialog-title"),
		breakDialogText: $("#break-dialog-text"),
		breakTitle: $("#break-title"),
		breakDay: $("#break-day"),
		breakStart: $("#break-start"),
		breakEnd: $("#break-end"),
		breakError: $("#break-error"),
		breakDelete: $("#break-delete"),
		breakCancel: $("#break-cancel"),

		workForm: $("#work-form"),
		workFormCard: $("#work-form-card"),
		workFormTitle: $("#work-form-title"),
		workTitle: $("#work-title"),
		workDay: $("#work-day"),
		workStart: $("#work-start"),
		workEnd: $("#work-end"),
		workError: $("#work-error"),
		workSubmit: $("#work-submit"),
		workCancel: $("#work-cancel"),
		workFormHint: $("#work-form-hint"),
		workColors: $('[data-color-picker="work"]'),
		workColorCustom: $("#work-color-custom"),
		workLimit: $("#work-limit"),
		workTotal: $("#work-total"),
		workSummary: $("#work-summary"),
		workList: $("#work-list"),
		workSkip: $("#work-skip"),
		workGotJob: $("#work-got-job"),
		workNotEmployedBadge: $("#work-not-employed-badge"),

		overviewAgePill: $("#overview-age-pill"),
		overviewNotEmployed: $("#overview-not-employed"),
		overviewGotJob: $("#overview-got-job"),
		weekEmpty: $("#week-empty"),
		weekContent: $("#week-content"),
		overviewWarnings: $("#overview-warnings"),
		overviewMetrics: $("#overview-metrics"),
		overviewVismaWarning: $("#overview-visma-warning"),
		overviewVismaWarningText: $("#overview-visma-warning-text"),
		overviewVismaImport: $("#overview-visma-import"),
		overviewVismaKeep: $("#overview-visma-keep"),
		calendar: $("#calendar"),
		rulesPanel: $("#rules-panel"),
		rulesSummary: $("#rules-summary"),
		rulesContent: $("#rules-content"),
		resetBtn: $("#reset-btn"),

		toast: $("#toast"),
		toastText: $("#toast-text"),
		themeToggle: $("#theme-toggle"),
		themeColorMeta: $('meta[name="theme-color"]'),
		installApp: $("#install-app"),
		installAppHero: $("#install-app-hero"),
		installDialog: $("#install-dialog"),
		installIntro: $("#install-intro"),
		installSteps: $("#install-steps"),
		installDownload: $("#install-download"),
		installClose: $("#install-close"),
		stepper: $(".stepper")
	};

	const lowerRadios = $$('input[name="lower-secondary"]');
	let state = emptyState();
	let editing = { school: null, work: null };
	let editingBreak = null;
	let selectedColor = {
		school: DEFAULT_COLORS.school,
		work: DEFAULT_COLORS.work
	};
	let currentView = "age";
	let toastTimer = null;
	let dragState = null;
	let deferredInstallPrompt = null;
	let offlineCopyPromise = null;
	let offlineCopyUrl = null;

	/* ------------------------------------------------------------------ */
	/* Små hjelpefunksjoner                                                */
	/* ------------------------------------------------------------------ */

	function icon(name, extraClass) {
		const cls = extraClass ? ` ${extraClass}` : "";
		return `<svg class="icon${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
	}

	function escapeHtml(value) {
		return String(value).replace(
			/[&<>"']/g,
			(character) => {
				const map = {
					"&": "&amp;",
					"<": "&lt;",
					">": "&gt;",
					'"': "&quot;",
					"'": "&#39;"
				};
				return map[character];
			}
		);
	}

	function escapeAttr(value) {
		return escapeHtml(value);
	}

	function plural(count, singular, pluralForm) {
		return count === 1 ? singular : pluralForm;
	}

	function makeId() {
		if (
			window.crypto &&
			typeof window.crypto.randomUUID === "function"
		) {
			return window.crypto.randomUUID();
		}
		return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
	}

	function scrollBehavior() {
		return window.matchMedia &&
			window.matchMedia("(prefers-reduced-motion: reduce)")
				.matches
			? "auto"
			: "smooth";
	}

	function emptyState() {
		return {
			age: null,
			inLowerSecondary: false,
			notEmployed: false,
			hasSeenOverview: false,
			school: [],
			work: [],
			breaks: [],
			hiddenBreaks: [],
			dismissedWarnings: []
		};
	}

	function toast(message) {
		el.toastText.textContent = message;
		el.toast.classList.add("is-visible");
		if (toastTimer) window.clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => {
			el.toast.classList.remove("is-visible");
		}, 2600);
	}

	/* ------------------------------------------------------------------ */
	/* Tema                                                                */
	/* ------------------------------------------------------------------ */

	function preferredTheme() {
		try {
			const saved = window.localStorage.getItem(THEME_KEY);
			if (saved === "dark" || saved === "light") return saved;
		} catch (error) {
			// Ignorer lagringsfeil.
		}
		return window.matchMedia &&
			window.matchMedia("(prefers-color-scheme: dark)").matches
			? "dark"
			: "light";
	}

	function applyTheme(theme, options) {
		const settings = options || {};
		const dark = theme === "dark";
		document.documentElement.dataset.theme = dark ? "dark" : "light";
		if (el.themeColorMeta) {
			el.themeColorMeta.setAttribute(
				"content",
				dark ? "#0c1220" : "#f5f7fb"
			);
		}
		if (el.themeToggle) {
			const label = dark
				? "Bytt til lys modus"
				: "Bytt til mørk modus";
			const iconName = dark ? "sun" : "moon";
			el.themeToggle.setAttribute("aria-label", label);
			el.themeToggle.setAttribute("title", label);
			el.themeToggle.innerHTML = icon(iconName);
		}
		if (settings.save !== false) {
			try {
				window.localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
			} catch (error) {
				// Ignorer lagringsfeil.
			}
		}
	}

	/* ------------------------------------------------------------------ */
	/* Installerbar webapp (PWA)                                           */
	/* ------------------------------------------------------------------ */

	function isStandaloneApp() {
		return (
			(window.matchMedia &&
				window.matchMedia("(display-mode: standalone)").matches) ||
			window.navigator.standalone === true
		);
	}

	function canUsePwa() {
		return (
			window.location.protocol !== "file:" &&
			window.isSecureContext === true
		);
	}

	function registerServiceWorker() {
		if (!canUsePwa() || !("serviceWorker" in window.navigator)) return;
		window.addEventListener("load", () => {
			window.navigator.serviceWorker.register("sw.js").catch(() => {
				// Installering og offline-modus er en bonus.
			});
		});
	}

	function isIosDevice() {
		const ua = window.navigator.userAgent || "";
		if (/iphone|ipad|ipod/i.test(ua)) return true;
		return (
			/macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1
		);
	}

	function isFirefoxBrowser() {
		const ua = window.navigator.userAgent || "";
		return /firefox|fxios/i.test(ua) && !/chrome|chromium|edg/i.test(ua);
	}

	const OFFLINE_CSS = [
		"/* Offline-kopi: skjul installasjonsvalg som krever nett. */",
		".install-btn, .btn.install-cta { display: none !important; }"
	].join("\n");

	function appAssetUrl(name) {
		const url = new URL(window.location.href);
		url.search = "";
		url.hash = "";
		if (!url.pathname.endsWith("/")) {
			url.pathname = url.pathname.slice(
				0,
				url.pathname.lastIndexOf("/") + 1
			);
		}
		return new URL(name, url).href;
	}

	async function fetchAppText(name) {
		const response = await fetch(appAssetUrl(name), {
			cache: "no-store",
			credentials: "same-origin"
		});
		if (!response.ok) {
			throw new Error(`${name}: ${response.status}`);
		}
		return response.text();
	}

	function replaceRequired(source, pattern, replacement) {
		pattern.lastIndex = 0;
		if (!pattern.test(source)) {
			throw new Error("Offline-kopien kunne ikke bygges.");
		}
		pattern.lastIndex = 0;
		return source.replace(pattern, replacement);
	}

	function buildOfflineHtml(html, css, logic, app) {
		let output = html.replace(
			/<html\b([^>]*)>/i,
			'<html$1 data-offline="true">'
		);
		output = replaceRequired(
			output,
			/<link\b[^>]*\brel="manifest"[^>]*>/i,
			""
		);
		output = replaceRequired(
			output,
			/<link\b[^>]*\brel="(?:icon|apple-touch-icon)"[^>]*>/gi,
			""
		);
		output = replaceRequired(
			output,
			/<link\b[^>]*\brel="stylesheet"[^>]*>/i,
			`<style>\n${css}\n${OFFLINE_CSS}\n</style>`
		);
		output = replaceRequired(
			output,
			/<script\s+src="logic\.js"\s*><\/script>/i,
			`<script>\n${logic}\n<\/script>`
		);
		output = replaceRequired(
			output,
			/<script\s+src="app\.js"\s*><\/script>/i,
			`<script>\n${app}\n<\/script>`
		);
		return output;
	}

	async function prepareOfflineCopy() {
		if (offlineCopyUrl) return offlineCopyUrl;
		if (!offlineCopyPromise) {
			offlineCopyPromise = Promise.all([
				fetchAppText("index.html"),
				fetchAppText("styles.css"),
				fetchAppText("logic.js"),
				fetchAppText("app.js")
			])
				.then(([html, css, logic, app]) => {
					const documentHtml = buildOfflineHtml(
						html,
						css,
						logic,
						app
					);
					offlineCopyUrl = URL.createObjectURL(
						new Blob([documentHtml], {
							type: "text/html;charset=utf-8"
						})
					);
					syncOfflineDownloadLink();
					return offlineCopyUrl;
				})
				.catch((error) => {
					offlineCopyPromise = null;
					throw error;
				});
		}
		return offlineCopyPromise;
	}

	function prefetchOfflineCopy() {
		if (window.location.protocol === "file:" || !isFirefoxBrowser()) {
			return;
		}
		window.addEventListener("load", () => {
			prepareOfflineCopy().catch(() => {
				// Nettleseren kan fortsatt bruke appen uten nedlasting.
			});
		});
	}

	function syncOfflineDownloadLink() {
		if (el.installDownload && offlineCopyUrl) {
			el.installDownload.href = offlineCopyUrl;
		}
	}

	function handleOfflineDownloadClick(event) {
		if (offlineCopyUrl) {
			toast("Offline-kopien lastes ned.");
			return;
		}
		event.preventDefault();
		if (el.installDownload) {
			el.installDownload.setAttribute("aria-busy", "true");
		}
		prepareOfflineCopy()
			.then(() => {
				// Klikket skjer etter at filen er klar.
				if (el.installDownload) {
					el.installDownload.click();
				}
			})
			.catch(() => {
				toast(
					"Kunne ikke lage offline-kopien. Prøv igjen fra nettsiden."
				);
			})
			.finally(() => {
				if (el.installDownload) {
					el.installDownload.removeAttribute("aria-busy");
				}
			});
	}

	function installHelp() {
		if (!canUsePwa()) {
			if (window.location.protocol !== "file:") {
				return {
					download: true,
					intro: "Installasjon krever HTTPS, men offline-kopien kan lastes ned:",
					steps: [
						"Last ned offline-kopien under.",
						"Åpne filen i nettleseren når du vil.",
						"Publiser til HTTPS (for eksempel GitHub Pages) for å installere som app."
					]
				};
			}
			return {
				download: false,
				intro: "Installasjon krever at UngVakt åpnes fra nett:",
				steps: [
					"Publiser filene til GitHub Pages (eller en annen HTTPS-side).",
					"Åpne den offentlige adressen i nettleseren.",
					"Trykk på installasjonsknappen der."
				]
			};
		}
		const ua = window.navigator.userAgent || "";
		const firefox = isFirefoxBrowser();

		if (isIosDevice()) {
			return {
				download: firefox,
				intro: firefox
					? "På iPhone og iPad med Firefox:"
					: "På iPhone og iPad:",
				steps: [
					"Trykk på Del-knappen (firkanten med en pil opp).",
					"Bla ned og velg «Legg til på Hjem-skjermen».",
					"Trykk «Legg til»."
				]
			};
		}
		if (firefox) {
			if (/android/i.test(ua)) {
				return {
					download: true,
					intro: "I Firefox på Android:",
					steps: [
						"Trykk på de tre prikkene øverst i Firefox.",
						"Velg «Legg til på hjemskjermen».",
						"Bekreft med «Legg til»."
					]
				};
			}
			return {
				download: true,
				intro: "Firefox på datamaskin kan ikke installere nettapper:",
				steps: [
					"Last ned offline-kopien under og åpne den når du vil.",
					"Bokmerk denne siden (Ctrl+D eller Cmd+D) for rask tilgang.",
					"Bruk en Chromium-nettleser (Chrome, Edge, Brave eller Opera) for å installere UngVakt som app."
				]
			};
		}
		if (/android/i.test(ua)) {
			return {
				download: false,
				intro: "På Android bruker du en Chromium-nettleser (Chrome, Edge, Brave, Opera eller Samsung Internet):",
				steps: [
					"Trykk på de tre prikkene øverst i nettleseren.",
					"Velg «Installer app» eller «Legg til på Hjem-skjermen».",
					"Trykk «Installer»."
				]
			};
		}
		if (
			/safari/i.test(ua) &&
			!/chrome|chromium|edg|crios/i.test(ua)
		) {
			return {
				download: false,
				intro: "I Safari på Mac:",
				steps: [
					"Åpne menyen Fil, eller trykk på Del-knappen.",
					"Velg «Legg til i Dock».",
					"Bekreft med «Legg til»."
				]
			};
		}
		return {
			download: false,
			intro: "I en Chromium-nettleser (Chrome, Edge, Brave eller Opera):",
			steps: [
				"Se etter installasjonsikonet i adressefeltet, eller åpne nettlesermenyen.",
				"Velg «Installer UngVakt» eller «Installer app».",
				"Bekreft med «Installer»."
			]
		};
	}

	function openInstallHelp() {
		const help = installHelp();
		if (el.installIntro) el.installIntro.textContent = help.intro;
		if (el.installSteps) {
			el.installSteps.textContent = "";
			help.steps.forEach((text) => {
				const item = document.createElement("li");
				item.textContent = text;
				el.installSteps.appendChild(item);
			});
		}
		if (el.installDownload) {
			el.installDownload.hidden = !help.download;
			if (help.download) {
				syncOfflineDownloadLink();
				prepareOfflineCopy().catch(() => {
					// Knappen viser en feilmelding hvis byggingen feiler.
				});
			}
		}
		if (!el.installDialog) {
			toast(help.steps[1]);
			return;
		}
		if (typeof el.installDialog.showModal === "function") {
			if (!el.installDialog.open) el.installDialog.showModal();
		} else {
			el.installDialog.setAttribute("open", "");
		}
	}

	async function handleInstallClick() {
		if (!deferredInstallPrompt) {
			openInstallHelp();
			return;
		}
		const prompt = deferredInstallPrompt;
		deferredInstallPrompt = null;
		try {
			prompt.prompt();
			await prompt.userChoice;
		} catch (error) {
			openInstallHelp();
		}
	}

	function setupPwa() {
		registerServiceWorker();
		prefetchOfflineCopy();

		const installButtons = [
			el.installApp,
			el.installAppHero
		].filter(Boolean);
		if (!installButtons.length) return;

		const setInstallVisible = (visible) => {
			installButtons.forEach((button) => {
				button.hidden = !visible;
			});
		};

		setInstallVisible(!isStandaloneApp());

		window.addEventListener("beforeinstallprompt", (event) => {
			event.preventDefault();
			deferredInstallPrompt = event;
			if (!isStandaloneApp()) setInstallVisible(true);
		});

		window.addEventListener("appinstalled", () => {
			deferredInstallPrompt = null;
			setInstallVisible(false);
			toast("UngVakt er installert.");
		});

		installButtons.forEach((button) => {
			button.addEventListener("click", handleInstallClick);
		});

		if (el.installDownload) {
			el.installDownload.addEventListener(
				"click",
				handleOfflineDownloadClick
			);
		}

		if (el.installClose && el.installDialog) {
			el.installClose.addEventListener("click", () => {
				el.installDialog.close();
			});
		}
	}

	/* ------------------------------------------------------------------ */
	/* Lagring                                                             */
	/* ------------------------------------------------------------------ */

	function sanitizeEntry(raw, maxDay, fallbackColor) {
		if (!raw || typeof raw !== "object") return null;
		const day = Number(raw.day);
		const start =
			typeof raw.start === "string" ? raw.start : "";
		const end = typeof raw.end === "string" ? raw.end : "";
		if (!Number.isInteger(day) || day < 0 || day > maxDay)
			return null;
		if (L.validateEntry({ day, start, end })) return null;

		const fallbackTitle = maxDay === 4 ? "Time" : "Jobb";
		return {
			id:
				typeof raw.id === "string" && raw.id
					? raw.id
					: makeId(),
			title:
				String(raw.title || "")
					.trim()
					.slice(0, 40) || fallbackTitle,
			day,
			start,
			end,
			color:
				L.normalizeHexColor(raw.color) || fallbackColor,
			...(maxDay === 4 && raw.locked === true
				? { locked: true }
				: {}),
			...(maxDay === 4 &&
			typeof raw.room === "string" &&
			raw.room.trim()
				? { room: raw.room.trim().slice(0, 40) }
				: {}),
			...(maxDay === 4 &&
			typeof raw.teacher === "string" &&
			raw.teacher.trim()
				? { teacher: raw.teacher.trim().slice(0, 60) }
				: {})
		};
	}

	function sanitizeBreak(raw) {
		if (!raw || typeof raw !== "object") return null;
		const day = Number(raw.day);
		const start =
			typeof raw.start === "string" ? raw.start : "";
		const end =
			typeof raw.end === "string" ? raw.end : "";
		if (!Number.isInteger(day) || day < 0 || day > 6)
			return null;
		if (L.validateEntry({ day, start, end })) return null;
		return {
			id:
				typeof raw.id === "string" && raw.id
					? raw.id
					: makeId(),
			day,
			start,
			end,
			title: String(raw.title || "")
				.trim()
				.slice(0, 40)
		};
	}

	function isIsoDate(value) {
		return (
			typeof value === "string" &&
			/^\d{4}-\d{2}-\d{2}$/.test(value)
		);
	}

	function loadState() {
		try {
			const raw = window.localStorage.getItem(STORAGE_KEY);
			if (!raw) return emptyState();

			const data = JSON.parse(raw);
			const age = Number(data.age);
			if (!Number.isInteger(age) || age < 13 || age > 99)
				return emptyState();

			const school = (
				Array.isArray(data.school) ? data.school : []
			)
				.map((entry) =>
					sanitizeEntry(entry, 4, DEFAULT_COLORS.school)
				)
				.filter(Boolean)
				.slice(0, 200);
			const work = (
				Array.isArray(data.work) ? data.work : []
			)
				.map((entry) =>
					sanitizeEntry(entry, 6, DEFAULT_COLORS.work)
				)
				.filter(Boolean)
				.slice(0, 200);

			const breaks = (
				Array.isArray(data.breaks) ? data.breaks : []
			)
				.map(sanitizeBreak)
				.filter(Boolean)
				.slice(0, 200);
			const hiddenBreaks = Array.isArray(data.hiddenBreaks)
				? data.hiddenBreaks
						.filter((id) => typeof id === "string")
						.slice(0, 200)
				: [];
			const dismissedWarnings = Array.isArray(
				data.dismissedWarnings
			)
				? data.dismissedWarnings
						.filter((id) => typeof id === "string")
						.slice(0, 200)
				: [];
			return {
				age,
				inLowerSecondary:
					(age === 15 || age === 16) &&
					data.inLowerSecondary === true,
				notEmployed: data.notEmployed === true,
				hasSeenOverview: data.hasSeenOverview === true,
				school,
				work,
				breaks,
				hiddenBreaks,
				dismissedWarnings,
				...(isIsoDate(data.vismaWeek)
					? { vismaWeek: data.vismaWeek }
					: {}),
				...(isIsoDate(data.vismaDismissed)
					? { vismaDismissed: data.vismaDismissed }
					: {})
			};
		} catch (error) {
			return emptyState();
		}
	}

	function saveState() {
		try {
			window.localStorage.setItem(
				STORAGE_KEY,
				JSON.stringify(state)
			);
		} catch (error) {
			// Appen fungerer fortsatt i minnet hvis lagring ikke er tilgjengelig.
		}
	}

	/* ------------------------------------------------------------------ */
	/* Alder                                                               */
	/* ------------------------------------------------------------------ */

	function groupLabel(rules, age) {
		if (rules.group === "under15" && age >= 15)
			return "Under 15 / ungdomsskolen";
		return rules.label;
	}

	function readLowerSecondary() {
		const checked = lowerRadios.find(
			(radio) => radio.checked
		);
		if (!checked) return null;
		return checked.value === "yes";
	}

	function setLowerSecondaryChoice(value) {
		lowerRadios.forEach((radio) => {
			radio.checked =
				value !== null && (radio.value === "yes") === value;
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
		el.agePreview.classList.remove("is-prompt");
		el.agePreview.classList.add("is-warning");
		el.agePreview.innerHTML = `<span class="preview-placeholder">${escapeHtml(message)}</span>`;
	}

	function renderAgePreview(age, lowerChoice) {
		el.agePreview.classList.remove("is-warning", "is-prompt");

		if (age === null || Number.isNaN(age)) {
			el.agePreview.innerHTML =
				'<span class="preview-placeholder">Skriv inn alderen din for å se hvilke regler som gjelder.</span>';
			return;
		}

		if (!Number.isInteger(age)) {
			previewMessage("Bruk hele år, for eksempel 14.");
			return;
		}

		if (age < 13) {
			previewMessage(
				"Vanlig arbeid er ikke tillatt under 13 år. Denne planleggeren starter på 13."
			);
			return;
		}

		if (age > 99) {
			previewMessage(
				"Skriv inn en hel alder mellom 13 og 99."
			);
			return;
		}

		const needsChoice =
			(age === 15 || age === 16) && lowerChoice === null;
		if (needsChoice) {
			el.agePreview.classList.add("is-prompt");
			el.agePreview.innerHTML =
				'<span class="preview-placeholder">Ett spørsmål til: velg ja eller nei over slik at vi kan velge riktige regler.</span>';
			return;
		}

		const rules = L.rulesForAge(age, lowerChoice === true);
		if (!rules) {
			previewMessage(
				"Skriv inn en hel alder mellom 13 og 99."
			);
			return;
		}

		let chips;
		if (rules.group === "under15") {
			chips = [
				"Maks 12t/uke",
				"2t skoledager",
				"7t fridager",
				"Ikke arbeid 20:00–06:00"
			];
		} else if (rules.group === "under18") {
			chips = [
				"Maks 40t/uke",
				"Maks 8t/dag",
				"Ikke arbeid 21:00–06:00"
			];
		} else {
			chips = [
				"Voksenregler",
				"Ingen ungdomsgrenser for timer",
				"Kollisjoner sjekkes fortsatt"
			];
		}

		el.agePreview.innerHTML = `
      <div class="preview-head">
        <span class="rule-dot ${rules.group}"></span>
        <span>${escapeHtml(groupLabel(rules, age))} · ${escapeHtml(rules.sublabel)}</span>
      </div>
      <div class="preview-chips">
        ${chips.map((chip) => `<span class="rule-chip">${chip}</span>`).join("")}
      </div>
    `;
	}

	function updateAgeUI() {
		hideAgeError();

		const raw = el.ageInput.value.trim();
		const age = raw === "" ? null : Number(raw);
		const showLower = age === 15 || age === 16;
		el.lowerSecondaryField.hidden = !showLower;

		if (!showLower) {
			setLowerSecondaryChoice(null);
		}

		const lowerChoice = showLower
			? readLowerSecondary()
			: null;
		const ageValid =
			age !== null &&
			Number.isInteger(age) &&
			age >= 13 &&
			age <= 99;
		const needsChoice = showLower && lowerChoice === null;

		el.ageSubmit.disabled = !ageValid || needsChoice;
		renderAgePreview(age, lowerChoice);
	}

	function renderAgeView() {
		if (document.activeElement !== el.ageInput) {
			el.ageInput.value = state.age
				? String(state.age)
				: "";
		}

		if (state.age === 15 || state.age === 16) {
			setLowerSecondaryChoice(
				state.inLowerSecondary === true
			);
		} else {
			setLowerSecondaryChoice(null);
		}

		updateAgeUI();
	}

	function handleAgeSubmit(event) {
		event.preventDefault();

		const raw = el.ageInput.value.trim();
		const age = Number(raw);

		if (
			raw === "" ||
			!Number.isInteger(age) ||
			age < 13 ||
			age > 99
		) {
			showAgeError(
				"Skriv inn en hel alder mellom 13 og 99."
			);
			el.ageInput.focus();
			return;
		}

		const showLower = age === 15 || age === 16;
		const lowerChoice = showLower
			? readLowerSecondary()
			: null;

		if (showLower && lowerChoice === null) {
			showAgeError(
				"Velg om du fortsatt går på ungdomsskolen."
			);
			const firstRadio =
				el.lowerSecondaryField.querySelector("input");
			if (firstRadio) firstRadio.focus();
			return;
		}

		state.age = age;
		state.inLowerSecondary = lowerChoice === true;
		saveState();
		renderAll();

		const hasEntries =
			state.school.length > 0 || state.work.length > 0;
		showView(hasEntries ? "overview" : "school");
	}

	/* ------------------------------------------------------------------ */
	/* Skjemaer: felles                                                    */
	/* ------------------------------------------------------------------ */

	function showFormError(type, message) {
		const target =
			type === "school" ? el.schoolError : el.workError;
		target.textContent = message;
		target.hidden = false;
	}

	function hideFormError(type) {
		const target =
			type === "school" ? el.schoolError : el.workError;
		target.hidden = true;
	}

	/* ------------------------------------------------------------------ */
	/* Farger                                                              */
	/* ------------------------------------------------------------------ */

	function entryColor(entry, type) {
		return (
			L.normalizeHexColor(entry && entry.color) ||
			DEFAULT_COLORS[type]
		);
	}

	function colorPickerFor(type) {
		return type === "school"
			? el.schoolColors
			: el.workColors;
	}

	function colorCustomFor(type) {
		return type === "school"
			? el.schoolColorCustom
			: el.workColorCustom;
	}

	function setFormColor(type, value) {
		const color =
			L.normalizeHexColor(value) || DEFAULT_COLORS[type];
		selectedColor[type] = color;

		const picker = colorPickerFor(type);
		if (picker) {
			$$(".color-swatch", picker).forEach((swatch) => {
				swatch.setAttribute(
					"aria-pressed",
					String(swatch.dataset.color === color)
				);
			});
		}

		const custom = colorCustomFor(type);
		if (custom) {
			custom.value = color;
			const customLabel = custom.closest(".color-custom");
			const isPreset = COLOR_PALETTE.some(
				(item) => item.value === color
			);
			if (customLabel)
				customLabel.classList.toggle(
					"is-active",
					!isPreset
				);
		}
	}

	function buildColorPickers() {
		[
			["school", el.schoolColors],
			["work", el.workColors]
		].forEach(([type, picker]) => {
			if (!picker) return;
			const container = $(".color-swatches", picker);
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
				).join("");
			}
			setFormColor(type, DEFAULT_COLORS[type]);
		});
	}

	function handleColorPickerClick(event) {
		const swatch = event.target.closest(".color-swatch");
		if (!swatch) return;
		const picker = swatch.closest("[data-color-picker]");
		if (!picker) return;
		setFormColor(
			picker.dataset.colorPicker,
			swatch.dataset.color
		);
	}

	function updateSchoolFormMode() {
		const isEditing = Boolean(editing.school);
		el.schoolFormCard.classList.toggle(
			"is-editing",
			isEditing
		);
		el.schoolFormTitle.textContent = isEditing
			? "Rediger time"
			: "Legg til en time";
		el.schoolSubmit.innerHTML = `${icon(isEditing ? "check-circle" : "plus")}${
			isEditing ? "Lagre endringer" : "Legg til time"
		}`;
		el.schoolCancel.hidden = !isEditing;
	}

	function updateWorkFormMode() {
		const isEditing = Boolean(editing.work);
		el.workFormCard.classList.toggle(
			"is-editing",
			isEditing
		);
		el.workFormTitle.textContent = isEditing
			? "Rediger vakt"
			: "Legg til en vakt";
		el.workSubmit.innerHTML = `${icon(isEditing ? "check-circle" : "plus")}${
			isEditing ? "Lagre endringer" : "Legg til vakt"
		}`;
		el.workCancel.hidden = !isEditing;
	}

	function resetSchoolForm(options) {
		const settings = options || {};
		editing.school = null;
		el.schoolTitle.value = "";
		el.schoolRoom.value = "";
		el.schoolTeacher.value = "";
		setFormColor("school", DEFAULT_COLORS.school);
		if (!settings.keepDay) el.schoolDay.value = "0";
		if (!settings.keepTimes) {
			el.schoolStart.value = "08:30";
			el.schoolEnd.value = "14:00";
		}
		updateSchoolFormMode();
		hideFormError("school");
	}

	function resetWorkForm(options) {
		const settings = options || {};
		editing.work = null;
		el.workTitle.value = "";
		setFormColor("work", DEFAULT_COLORS.work);
		if (!settings.keepDay) el.workDay.value = "0";
		if (!settings.keepTimes) {
			el.workStart.value = "16:00";
			el.workEnd.value = "18:00";
		}
		updateWorkFormMode();
		hideFormError("work");
		renderWorkFormHint();
	}

	/* ------------------------------------------------------------------ */
	/* Skolevisning                                                        */
	/* ------------------------------------------------------------------ */

	function sortedEntries(entries) {
		return entries.slice().sort((a, b) => {
			const byDay = Number(a.day) - Number(b.day);
			if (byDay !== 0) return byDay;
			return (
				(L.toMinutes(a.start) || 0) -
				(L.toMinutes(b.start) || 0)
			);
		});
	}

	/* Rom og lærer som tekst, f.eks. «Rom V214B · Magnus Tvilde». */
	function metaText(entry, withRoomWord) {
		return [
			entry && entry.room
				? `${withRoomWord ? "Rom " : ""}${entry.room}`
				: "",
			entry && entry.teacher ? entry.teacher : ""
		]
			.filter(Boolean)
			.join(" · ");
	}

	function detailLabel(item) {
		const parts = [];
		if (item.room) parts.push(`Rom ${item.room}.`);
		if (item.teacher) parts.push(`Lærer ${item.teacher}.`);
		return parts.length ? ` ${parts.join(" ")}` : "";
	}

	/* Ukenummer (ISO 8601) for dagens dato – oppdateres av seg selv hver uke. */
	function isoWeekNumber(date) {
		const d = new Date(
			Date.UTC(
				date.getFullYear(),
				date.getMonth(),
				date.getDate()
			)
		);
		d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
		const yearStart = new Date(
			Date.UTC(d.getUTCFullYear(), 0, 1)
		);
		return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
	}

	function weekRangeText(mondayISO) {
		const [y, m, d] = mondayISO.split("-").map(Number);
		const monday = new Date(y, m - 1, d);
		const sunday = new Date(y, m - 1, d + 6);
		const fmt = (date) =>
			date.toLocaleDateString("nb-NO", {
				day: "numeric",
				month: "short"
			});
		return `uke ${isoWeekNumber(monday)} (${fmt(monday)} – ${fmt(sunday)})`;
	}

	function renderWeekLabel() {
		const target = $("#week-label");
		if (!target) return;
		const now = new Date();
		const monday = new Date(
			now.getFullYear(),
			now.getMonth(),
			now.getDate() - ((now.getDay() + 6) % 7)
		);
		const sunday = new Date(
			monday.getFullYear(),
			monday.getMonth(),
			monday.getDate() + 6
		);
		const fmt = (date) =>
			date.toLocaleDateString("nb-NO", {
				day: "numeric",
				month: "short"
			});
		const text = `Uke ${isoWeekNumber(now)} · ${fmt(monday)} – ${fmt(sunday)}`;
		if (target.textContent !== text)
			target.textContent = text;
	}

	function entryRow(entry, type) {
		const start = L.toMinutes(entry.start);
		const end = L.toMinutes(entry.end);
		const duration = end - start;
		const fallbackTitle =
			type === "school" ? "Time" : "Jobb";
		const title = entry.title || fallbackTitle;
		const dayName = DAYS[Number(entry.day)].long;
		const typeLabel = type === "school" ? "Skole" : "Jobb";
		const isEditing = editing[type] === entry.id;
		const color = entryColor(entry, type);

		return `
      <div class="entry-row${isEditing ? " is-editing" : ""}">
        <span class="entry-bar ${type}" style="--entry-color:${color}" aria-hidden="true"></span>
        <div class="entry-main">
          <span class="entry-title">${escapeHtml(title)}</span>
          <span class="entry-time">${entry.start}–${entry.end}</span>
          ${metaText(entry, true) ? `<span class="entry-meta">${escapeHtml(metaText(entry, true))}</span>` : ""}
        </div>
        <span class="entry-duration">${L.formatDuration(duration)}</span>
        <div class="entry-actions">
          ${
						entry.locked
							? `<span class="entry-lock" title="Låst – importert fra Visma" aria-label="Låst, importert fra Visma">${icon("lock")}</span>
          <button class="icon-btn" type="button" data-action="duplicate-${type}" data-id="${escapeAttr(entry.id)}" aria-label="Dupliser ${escapeAttr(title)}, ${typeLabel} på ${dayName}" title="Dupliser">${icon("copy")}</button>`
							: `<button class="icon-btn" type="button" data-action="edit-${type}" data-id="${escapeAttr(entry.id)}" aria-label="Rediger ${escapeAttr(title)}, ${typeLabel} på ${dayName}" title="Rediger">${icon("pencil")}</button>
          <button class="icon-btn" type="button" data-action="duplicate-${type}" data-id="${escapeAttr(entry.id)}" aria-label="Dupliser ${escapeAttr(title)}, ${typeLabel} på ${dayName}" title="Dupliser">${icon("copy")}</button>
          <button class="icon-btn danger" type="button" data-action="delete-${type}" data-id="${escapeAttr(entry.id)}" aria-label="Fjern ${escapeAttr(title)}, ${typeLabel} på ${dayName}" title="Fjern">${icon("trash")}</button>`
					}
        </div>
      </div>
    `;
	}

	function emptyListMarkup(type) {
		const isSchool = type === "school";
		return `
      <div class="empty-list">
        <span class="empty-icon">${icon(isSchool ? "calendar" : "briefcase")}</span>
        <h3>${isSchool ? "Ingen timer ennå" : "Ingen vakter ennå"}</h3>
        <p>${
					isSchool
						? "Legg til din første time i skjemaet – det tar bare noen sekunder."
						: "Legg til din første vakt i skjemaet. Helger er også med."
				}</p>
      </div>
    `;
	}

	/* «Lille fri» for korte pauser, «Store fri» for lange (30 min eller mer). */
	const LONG_BREAK_MINUTES = 30;
	function breakLabel(minutes) {
		return minutes >= LONG_BREAK_MINUTES
			? "Store fri"
			: "Lille fri";
	}

	function autoBreakId(day, start, end) {
		return `auto:${day}:${start}-${end}`;
	}

	function breakTitle(item) {
		const duration =
			L.toMinutes(item.end) - L.toMinutes(item.start);
		return item.title || breakLabel(duration);
	}

	function customBreaksForDay(day) {
		return (state.breaks || [])
			.filter((item) => Number(item.day) === Number(day))
			.sort(
				(a, b) =>
					L.toMinutes(a.start) - L.toMinutes(b.start)
			);
	}

	function autoBreaksForDay(day) {
		const entries = sortedEntries(state.school).filter(
			(entry) => Number(entry.day) === Number(day)
		);
		const hidden = new Set(state.hiddenBreaks || []);
		const breaks = [];
		let coveredUntil = null;

		entries.forEach((entry) => {
			const start = L.toMinutes(entry.start);
			const end = L.toMinutes(entry.end);
			if (
				coveredUntil !== null &&
				start > coveredUntil
			) {
				const id = autoBreakId(
					day,
					L.fromMinutes(coveredUntil),
					L.fromMinutes(start)
				);
				if (!hidden.has(id)) {
					breaks.push({
						id,
						auto: true,
						day: Number(day),
						start: L.fromMinutes(coveredUntil),
						end: L.fromMinutes(start),
						title: breakLabel(start - coveredUntil)
					});
				}
			}
			coveredUntil =
				coveredUntil === null
					? end
					: Math.max(coveredUntil, end);
		});

		return breaks;
	}

	function breaksForDay(day) {
		return [...autoBreaksForDay(day), ...customBreaksForDay(day)]
			.sort(
				(a, b) =>
					L.toMinutes(a.start) - L.toMinutes(b.start)
			);
	}

	function findBreakById(id) {
		const custom = (state.breaks || []).find(
			(item) => item.id === id
		);
		if (custom) return custom;
		for (let day = 0; day < 7; day += 1) {
			const auto = autoBreaksForDay(day).find(
				(item) => item.id === id
			);
			if (auto) return auto;
		}
		return null;
	}

	function hideAutoBreak(id) {
		if (!id) return;
		state.hiddenBreaks = Array.from(
			new Set([...(state.hiddenBreaks || []), id])
		);
	}

	function hideAutoBreaksOverlapping(day, start, end) {
		const startMin = L.toMinutes(start);
		const endMin = L.toMinutes(end);
		if (startMin == null || endMin == null) return;
		autoBreaksForDay(day).forEach((item) => {
			if (
				L.toMinutes(item.start) < endMin &&
				L.toMinutes(item.end) > startMin
			) {
				hideAutoBreak(item.id);
			}
		});
	}

	function showBreakError(message) {
		if (!el.breakError) return;
		el.breakError.textContent = message;
		el.breakError.hidden = false;
	}

	function hideBreakError() {
		if (el.breakError) el.breakError.hidden = true;
	}

	function openBreakDialog(options) {
		const settings = options || {};
		if (!el.breakDialog) return;

		editingBreak = settings.item || null;
		const item = editingBreak;
		const today = (new Date().getDay() + 6) % 7;
		const fallbackDay = today <= 4 ? today : 0;
		const start = item ? item.start : "10:00";
		const end = item
			? item.end
			: L.fromMinutes(Math.min(L.toMinutes(start) + 15, 23 * 60 + 45));

		el.breakTitle.value =
			item && !item.auto ? item.title || "" : "";
		el.breakTitle.placeholder = item
			? breakTitle(item)
			: "f.eks. Lunsj";
		el.breakDay.value = String(
			item ? Number(item.day) : fallbackDay
		);
		el.breakStart.value = start;
		el.breakEnd.value = end;
		el.breakDialogTitle.textContent = item
			? "Rediger pause"
			: "Legg til pause";
		el.breakDialogText.textContent = item
			? "Endre navn eller tidspunkt, eller fjern pausen."
			: "Legg inn en pause mellom skoleøktene. Navnet er valgfritt – ellers velger vi «Lille fri» eller «Store fri» etter lengden.";
		el.breakDelete.hidden = !item;
		hideBreakError();

		if (typeof el.breakDialog.showModal === "function") {
			if (!el.breakDialog.open) el.breakDialog.showModal();
			el.breakTitle.focus();
		} else {
			el.breakDialog.setAttribute("open", "");
		}
	}

	function closeBreakDialog() {
		if (!el.breakDialog) return;
		if (
			el.breakDialog.open &&
			typeof el.breakDialog.close === "function"
		) {
			el.breakDialog.close();
		} else {
			el.breakDialog.removeAttribute("open");
		}
		editingBreak = null;
	}

	function deleteBreakById(id) {
		const item = findBreakById(id);
		if (!item) return;
		if (item.auto) {
			hideAutoBreak(item.id);
		} else {
			state.breaks = (state.breaks || []).filter(
				(entry) => entry.id !== item.id
			);
		}
		saveState();
		renderAll();
		toast("Pausen er fjernet.");
	}

	function handleBreakSubmit(event) {
		event.preventDefault();
		const day = Number(el.breakDay.value);
		const start = el.breakStart.value;
		const end = el.breakEnd.value;
		const error = L.validateEntry({ day, start, end });
		if (error) {
			showBreakError(error);
			return;
		}

		const title = el.breakTitle.value.trim().slice(0, 40);
		const editingId =
			editingBreak && !editingBreak.auto
				? editingBreak.id
				: null;
		const oldAutoId =
			editingBreak && editingBreak.auto
				? editingBreak.id
				: null;

		if (oldAutoId) hideAutoBreak(oldAutoId);
		hideAutoBreaksOverlapping(day, start, end);

		const payload = {
			id: editingId || makeId(),
			day,
			start,
			end,
			title
		};

		if (editingId) {
			state.breaks = (state.breaks || []).map((item) =>
				item.id === editingId ? payload : item
			);
		} else {
			state.breaks = [...(state.breaks || []), payload];
		}

		saveState();
		renderAll();
		closeBreakDialog();
		toast(editingId || oldAutoId ? "Pausen er oppdatert." : "Pausen er lagt til.");
	}

	function breakRow(item) {
		const start = L.toMinutes(item.start);
		const end = L.toMinutes(item.end);
		const title = breakTitle(item);
		return `
      <div class="break-row">
        <span class="break-label">${escapeHtml(title)}</span>
        <span class="entry-time">${L.fromMinutes(start)}–${L.fromMinutes(end)}</span>
        <span class="entry-duration">${L.formatDuration(end - start)}</span>
      </div>
    `;
	}

	/* Rader for én dag. På skolesiden vises tomrom mellom timer som «Pause». */
	function rowsWithBreaks(dayEntries, type, day) {
		if (type !== "school") {
			return dayEntries
				.map((entry) => entryRow(entry, type))
				.join("");
		}

		const timeline = [
			...dayEntries.map((entry) => ({
				kind: "entry",
				start: L.toMinutes(entry.start),
				entry
			})),
			...breaksForDay(day).map((item) => ({
				kind: "break",
				start: L.toMinutes(item.start),
				item
			}))
		].sort(
			(a, b) =>
				a.start - b.start ||
				(a.kind === "entry" ? -1 : 1)
		);

		return timeline
			.map((piece) =>
				piece.kind === "entry"
					? entryRow(piece.entry, type)
					: breakRow(piece.item)
			)
			.join("");
	}

	function schoolDayRange(dayEntries) {
		const starts = dayEntries.map((entry) =>
			L.toMinutes(entry.start)
		);
		const ends = dayEntries.map((entry) =>
			L.toMinutes(entry.end)
		);
		return `${L.fromMinutes(Math.min(...starts))}–${L.fromMinutes(Math.max(...ends))}`;
	}

	function renderEntryList(type) {
		const entries =
			type === "school" ? state.school : state.work;
		const hasBreaks =
			type === "school" && (state.breaks || []).length > 0;
		if (!entries.length && !hasBreaks)
			return emptyListMarkup(type);

		const rules = L.rulesForAge(
			state.age,
			state.inLowerSecondary
		);
		const minutesByDay = L.minutesByDay(entries);
		const schoolDays = new Set(
			state.school.map((entry) => Number(entry.day))
		);
		const sorted = sortedEntries(entries);

		let html = "";
		for (let day = 0; day < 7; day += 1) {
			const dayEntries = sorted.filter(
				(entry) => Number(entry.day) === day
			);
			const dayBreaks =
				type === "school" ? breaksForDay(day) : [];
			if (!dayEntries.length && !dayBreaks.length)
				continue;

			const total = minutesByDay[day];
			let totalLabel = L.formatDuration(total);
			let over = false;

			if (type === "work" && rules && rules.enforce) {
				const limit = L.dailyLimitFor(
					rules,
					schoolDays.has(day)
				);
				over = total > limit;
				totalLabel = `${L.formatDuration(total)} <span class="day-max">/ ${L.formatDuration(
					limit
				)} maks</span>`;
			}

			let rangeText = "";
			if (type === "school") {
				const rangeItems = dayEntries.length
					? dayEntries
					: dayBreaks;
				if (rangeItems.length) {
					rangeText =
						dayEntries.length
							? schoolDayRange(dayEntries)
							: `${L.fromMinutes(
									Math.min(
										...rangeItems.map((item) =>
											L.toMinutes(item.start)
										)
									)
								)}–${L.fromMinutes(
									Math.max(
										...rangeItems.map((item) =>
											L.toMinutes(item.end)
										)
									)
								)}`;
				}
			}

			html += `
        <div class="day-group">
          <div class="day-group-head">
            <h3>${DAYS[day].long}${rangeText ? ` <span class="day-range">· ${rangeText}</span>` : ""}</h3>
            <span class="day-total${over ? " is-over" : ""}">${totalLabel}</span>
          </div>
          ${rowsWithBreaks(dayEntries, type, day)}
        </div>
      `;
		}
		return html;
	}

	function renderSchoolView() {
		const total = L.minutesByDay(state.school).reduce(
			(sum, value) => sum + value,
			0
		);
		const dayCount = new Set(
			state.school.map((entry) => Number(entry.day))
		).size;
		const count = state.school.length;
		const breakCount = (state.breaks || []).length;

		updateVismaControls();
		el.schoolTotal.textContent = L.formatDuration(total);
		el.schoolSummary.textContent = count
			? `${count} ${plural(count, "time", "timer")} · ${dayCount} ${plural(
					dayCount,
					"dag",
					"dager"
				)}`
			: breakCount
				? `${breakCount} ${plural(breakCount, "pause", "pauser")}`
				: "Ingen timer ennå";
		el.schoolList.innerHTML = renderEntryList("school");
	}

	/* Slipper bare gjennom sifre som gir et gyldig klokkeslett (maks 23:59). */
	function sanitizeTimeTyping(raw) {
		let digits = "";
		for (const d of String(raw).replace(/\D/g, "")) {
			if (digits.length === 0) {
				/* 3–9 som første siffer betyr 03–09 */
				digits = d > "2" ? `0${d}` : d;
			} else if (digits.length === 1) {
				if (digits === "2" && d > "3")
					continue; /* maks 23 */
				digits += d;
			} else if (digits.length === 2) {
				if (d > "5") continue; /* minutter maks 59 */
				digits += d;
			} else if (digits.length === 3) {
				digits += d;
			}
		}
		return digits.length > 2
			? `${digits.slice(0, 2)}:${digits.slice(2)}`
			: digits;
	}

	/* 24-timers tidsfelt: tekstfelt som godtar HH:MM uavhengig av nettleserens språk/region */
	function setupTimeInputs() {
		$$(".time-input").forEach((input) => {
			input.addEventListener("input", () => {
				input.value = sanitizeTimeTyping(input.value);
			});
			input.addEventListener("blur", () => {
				const digits = input.value.replace(/\D/g, "");
				if (!digits) return;
				let hours;
				let minutes;
				if (digits.length <= 2) {
					hours = digits;
					minutes = "00";
				} else if (digits.length === 3) {
					hours = digits.slice(0, 1);
					minutes = digits.slice(1);
				} else {
					hours = digits.slice(0, 2);
					minutes = digits.slice(2, 4);
				}
				input.value = `${hours.padStart(2, "0")}:${minutes}`;
			});
		});
	}

	/* ---------- Import fra Visma (.json) – importerte timer er låst ---------- */
	function showVismaError(message) {
		const box = $("#visma-error");
		if (!box) return;
		box.textContent = message || "";
		box.hidden = !message;
	}

	function updateVismaControls() {
		const clear = $("#visma-clear");
		const hasImport = state.school.some(
			(item) => item.locked
		);
		if (clear) clear.hidden = !hasImport;
		const week = $("#visma-week");
		if (week) {
			const show = hasImport && isIsoDate(state.vismaWeek);
			week.hidden = !show;
			if (show) {
				const old = L.isTimetableOutdated(
					state.vismaWeek,
					new Date()
				);
				week.textContent = `Importert: ${weekRangeText(state.vismaWeek)}${old ? " – utdatert" : ""}`;
				week.classList.toggle("is-old", old);
			}
		}
	}

	/* ---------- Last ned timeplanfilen fra Visma (bokmerke) ---------- */
	/* Koden kjører på Visma-siden (ikke her), så den må ligge i et
	   bokmerke. Den bruker ingen backticks eller doble sitattegn, slik
	   at den er trygg å legge i en javascript:-adresse. */
	const BOOKMARKLET_CODE = [
		"(async()=>{try{",
		"const id=typeof index_typeId!=='undefined'?index_typeId:window.index_typeId;",
		"if(!id){alert('Fant ikke timeplan-ID. Kjor dette paa timeplan-siden i Visma, innlogget.');return}",
		"const d=new Date();",
		"if(d.getDay()===6)d.setDate(d.getDate()+2);else if(d.getDay()===0)d.setDate(d.getDate()+1);",
		"const p=n=>String(n).padStart(2,'0');",
		"const week=p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear();",
		"const r=await fetch(location.origin+'/control/timetablev2/learner/'+id+'/fetch/ALL/0/current?forWeek='+week+'&extra-info=true&types=LESSON,EVENT,ACTIVITY,SUBSTITUTION',{credentials:'same-origin',headers:{Accept:'application/json'}});",
		"if(!r.ok)throw new Error(r.status+' '+r.statusText);",
		"const data=await r.json();",
		"const a=document.createElement('a');",
		"a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));",
		"a.download='timeplan.json';",
		"document.body.appendChild(a);a.click();a.remove()",
		"}catch(e){alert('Kunne ikke laste ned timeplanen: '+e.message)}})();"
	].join("");

	function setupBookmarkletDialog() {
		const open = $("#visma-download");
		const dialog = $("#bookmarklet-dialog");
		if (!open || !dialog) return;
		if (typeof dialog.showModal !== "function") {
			open.hidden = true;
			return;
		}

		const link = $("#bookmarklet-link");
		if (link) {
			link.setAttribute("href", "javascript:" + BOOKMARKLET_CODE);
			/* Skal dras, ikke klikkes: kjører den her, finnes ingen Visma-side. */
			link.addEventListener("click", (event) => {
				event.preventDefault();
				toast(
					"Dra knappen opp til bokmerkelinjen i stedet for å klikke på den."
				);
			});
		}

		open.addEventListener("click", () => {
			if (!dialog.open) dialog.showModal();
		});
		$("#bookmarklet-close").addEventListener("click", () =>
			dialog.close()
		);

		const copy = $("#bookmarklet-copy");
		if (copy)
			copy.addEventListener("click", async () => {
				try {
					await navigator.clipboard.writeText(
						BOOKMARKLET_CODE
					);
					toast("Koden er kopiert.");
				} catch (error) {
					toast("Kunne ikke kopiere. Prøv bokmerket i stedet.");
				}
			});
	}

	/* ---------- Gammel timeplan: spør om du vil fortsette eller importere på nytt ---------- */
	function checkOutdatedTimetable() {
		const dialog = $("#outdated-dialog");
		if (
			!dialog ||
			dialog.open ||
			typeof dialog.showModal !== "function"
		)
			return;
		if (!state.school.some((item) => item.locked)) return;
		const now = new Date();
		if (!L.isTimetableOutdated(state.vismaWeek, now))
			return;
		if (state.vismaDismissed === L.currentMondayISO(now))
			return;
		const text = $("#outdated-text");
		if (text) {
			text.textContent = `Den importerte timeplanen er fra ${weekRangeText(state.vismaWeek)}. Nå er det uke ${isoWeekNumber(now)}.`;
		}
		dialog.showModal();
	}

	function setupOutdatedDialog() {
		const dialog = $("#outdated-dialog");
		if (!dialog) return;
		const keep = () => {
			state.vismaDismissed = L.currentMondayISO(new Date());
			saveState();
			if (dialog.open) dialog.close();
		};
		$("#outdated-keep").addEventListener("click", keep);
		/* Esc teller som «fortsett». */
		dialog.addEventListener("cancel", (event) => {
			event.preventDefault();
			keep();
		});
		$("#outdated-import").addEventListener("click", () => {
			dialog.close();
			showView("school");
			const input = $("#visma-file");
			if (input) input.click();
		});
	}

	function importVismaEntries(entries, weekStart) {
		/* Ny import erstatter forrige import; egne timer beholdes. */
		state.school = state.school.filter(
			(item) => !item.locked
		);
		entries.forEach((entry, index) => {
			state.school.push({
				id: makeId(),
				title: entry.title,
				day: entry.day,
				start: entry.start,
				end: entry.end,
				color:
					entry.color ||
					COLOR_PALETTE[index % COLOR_PALETTE.length].value,
				...(entry.room ? { room: entry.room } : {}),
				...(entry.teacher
					? { teacher: entry.teacher }
					: {}),
				locked: true
			});
		});
		editing.school = null;
		resetSchoolForm();
		delete state.vismaDismissed;
		if (weekStart) state.vismaWeek = weekStart;
		else delete state.vismaWeek;
		const old = L.isTimetableOutdated(
			weekStart,
			new Date()
		);
		/* Importerer du bevisst en gammel fil, spør vi ikke igjen denne uka. */
		if (old)
			state.vismaDismissed = L.currentMondayISO(new Date());
		saveState();
		renderAll();
		const count = entries.length;
		toast(
			`${count} ${plural(count, "time", "timer")} importert fra Visma. De er låst.` +
				(old
					? ` Obs: filen er fra ${weekRangeText(weekStart)}.`
					: "")
		);
	}

	function clearVismaImport() {
		const count = state.school.filter(
			(item) => item.locked
		).length;
		if (!count) return;
		if (
			!window.confirm(
				`Fjerne alle ${count} importerte timer fra Visma?`
			)
		)
			return;
		state.school = state.school.filter(
			(item) => !item.locked
		);
		delete state.vismaWeek;
		delete state.vismaDismissed;
		saveState();
		renderAll();
		toast("Den importerte timeplanen er fjernet.");
	}

	function setupVismaImport() {
		const button = $("#visma-import");
		const fileInput = $("#visma-file");
		const clear = $("#visma-clear");
		if (!button || !fileInput) return;
		button.addEventListener("click", () => {
			showVismaError("");
			fileInput.click();
		});
		if (clear)
			clear.addEventListener("click", clearVismaImport);
		fileInput.addEventListener("change", () => {
			const file = fileInput.files && fileInput.files[0];
			fileInput.value = "";
			if (!file) return;
			if (!/\.json$/i.test(file.name)) {
				showVismaError(
					"Velg en .json-fil med timeplanen fra Visma."
				);
				return;
			}
			if (file.size > 5 * 1024 * 1024) {
				showVismaError("Filen er for stor.");
				return;
			}
			const reader = new FileReader();
			reader.onerror = () =>
				showVismaError(
					"Kunne ikke lese filen. Prøv igjen."
				);
			reader.onload = () => {
				const result = L.parseVismaTimetable(
					String(reader.result || "")
				);
				if (result.error) {
					showVismaError(result.error);
					return;
				}
				showVismaError("");
				importVismaEntries(
					result.entries,
					result.weekStart
				);
			};
			reader.readAsText(file);
		});
	}

	function handleSchoolSubmit(event) {
		event.preventDefault();

		const day = Number(el.schoolDay.value);
		const start = el.schoolStart.value;
		const end = el.schoolEnd.value;
		const error = L.validateEntry({ day, start, end });
		if (error) {
			showFormError("school", error);
			return;
		}

		const title = (
			el.schoolTitle.value.trim() || "Time"
		).slice(0, 40);
		const color =
			L.normalizeHexColor(selectedColor.school) ||
			DEFAULT_COLORS.school;
		const wasEditing = Boolean(editing.school);
		const room = el.schoolRoom.value.trim().slice(0, 40);
		const teacher = el.schoolTeacher.value
			.trim()
			.slice(0, 60);

		if (editing.school) {
			const entry = state.school.find(
				(item) => item.id === editing.school
			);
			if (entry) {
				entry.title = title;
				entry.day = day;
				entry.start = start;
				entry.end = end;
				entry.color = color;
				if (room) entry.room = room;
				else delete entry.room;
				if (teacher) entry.teacher = teacher;
				else delete entry.teacher;
			}
		} else {
			state.school.push({
				id: makeId(),
				title,
				day,
				start,
				end,
				color,
				...(room ? { room } : {}),
				...(teacher ? { teacher } : {})
			});
		}

		saveState();
		editing.school = null;
		resetSchoolForm({ keepDay: true, keepTimes: true });
		renderAll();
		toast(
			wasEditing
				? "Timen er oppdatert."
				: "Timen er lagt til."
		);
		el.schoolTitle.focus();
	}

	function startSchoolEdit(id) {
		const entry = state.school.find(
			(item) => item.id === id
		);
		if (!entry || entry.locked) return;

		editing.school = id;
		el.schoolTitle.value = entry.title;
		el.schoolRoom.value = entry.room || "";
		el.schoolTeacher.value = entry.teacher || "";
		el.schoolDay.value = String(entry.day);
		el.schoolStart.value = entry.start;
		el.schoolEnd.value = entry.end;
		setFormColor("school", entryColor(entry, "school"));
		updateSchoolFormMode();
		hideFormError("school");
		renderSchoolView();
		el.schoolFormCard.scrollIntoView({
			behavior: scrollBehavior(),
			block: "start"
		});
		el.schoolTitle.focus({ preventScroll: true });
	}

	/* ------------------------------------------------------------------ */
	/* Jobbvisning                                                         */
	/* ------------------------------------------------------------------ */

	function currentRules() {
		return L.rulesForAge(state.age, state.inLowerSecondary);
	}

	function renderWorkLimit() {
		const rules = currentRules();
		if (!rules) {
			el.workLimit.hidden = true;
			el.workLimit.innerHTML = "";
			return;
		}

		el.workLimit.hidden = false;
		const total = L.minutesByDay(state.work).reduce(
			(sum, value) => sum + value,
			0
		);
		const monthly = L.monthlyFromWeekly(total);
		const max = rules.weeklyMax;
		const percentage = Math.max(
			0,
			Math.min(100, Math.round((total / max) * 100))
		);

		let stateClass = "";
		if (rules.enforce) {
			if (total > max) stateClass = "is-over";
			else if (total === max) stateClass = "is-reached";
		} else if (total > max) {
			stateClass = "is-reached";
		}

		const note =
			rules.group === "under15"
				? "2t på skoledager · 7t på dager uten skole"
				: rules.group === "under18"
					? "Maks 8t per dag · 40t per uke"
					: "Voksenregler – overtid er tillatt";
		const label = rules.enforce
			? "Din ukegrense"
			: "Normal arbeidsuke";

		el.workLimit.innerHTML = `
      <div class="limit-top">
        <div>
          <span class="limit-label">${label}</span>
          <div class="limit-value">${L.formatDuration(total)} <span class="of">av ${L.formatDuration(
						max
					)}</span></div>
        </div>
        <p class="limit-note">${note}</p>
      </div>
      <div class="progress ${stateClass}" role="progressbar" aria-label="Ukentlige arbeidstimer" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percentage}">
        <span style="width:${percentage}%"></span>
      </div>
      <p class="limit-month">
        Månedlig anslag <strong>≈ ${L.formatDuration(monthly)}</strong>
        <span>denne uken × ${L.WEEKS_PER_MONTH.toFixed(2)}</span>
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
		const hasSchool = state.school.some(
			(entry) => Number(entry.day) === day
		);
		const limit = L.dailyLimitFor(rules, hasSchool);

		if (rules.group === "under15") {
			el.workFormHint.textContent = hasSchool
				? `Skoledag – maks ${L.formatDuration(limit)} arbeid.`
				: `Ingen skole denne dagen – maks ${L.formatDuration(limit)} arbeid.`;
		} else {
			el.workFormHint.textContent = `Maks ${L.formatDuration(limit)} arbeid per dag.`;
		}
		el.workFormHint.hidden = false;
	}

	function setNotEmployed(value) {
		state.notEmployed = value === true;
		if (state.notEmployed) {
			state.work = [];
			editing.work = null;
			resetWorkForm();
		}
		saveState();
		renderAll();
	}

	function renderWorkView() {
		const total = L.minutesByDay(state.work).reduce(
			(sum, value) => sum + value,
			0
		);
		const dayCount = new Set(
			state.work.map((entry) => Number(entry.day))
		).size;
		const count = state.work.length;

		el.workTotal.textContent = L.formatDuration(total);
		el.workSummary.textContent = count
			? `${count} ${plural(count, "vakt", "vakter")} · ${dayCount} ${plural(dayCount, "dag", "dager")}`
			: state.notEmployed
				? "Ikke ansatt"
				: "Ingen vakter ennå";
		if (el.workNotEmployedBadge)
			el.workNotEmployedBadge.hidden = !state.notEmployed || count > 0;
		if (el.workGotJob)
			el.workGotJob.hidden = !state.notEmployed || count > 0;
		el.workList.innerHTML = renderEntryList("work");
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
			showFormError("work", error);
			return;
		}

		const title = (
			el.workTitle.value.trim() || "Jobb"
		).slice(0, 40);
		const color =
			L.normalizeHexColor(selectedColor.work) ||
			DEFAULT_COLORS.work;
		const wasEditing = Boolean(editing.work);

		if (editing.work) {
			const entry = state.work.find(
				(item) => item.id === editing.work
			);
			if (entry) {
				entry.title = title;
				entry.day = day;
				entry.start = start;
				entry.end = end;
				entry.color = color;
			}
		} else {
			state.work.push({
				id: makeId(),
				title,
				day,
				start,
				end,
				color
			});
		}

		state.notEmployed = false;
		saveState();
		editing.work = null;
		resetWorkForm({ keepDay: true, keepTimes: true });
		renderAll();
		toast(
			wasEditing
				? "Vakten er oppdatert."
				: "Vakten er lagt til."
		);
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
		setFormColor("work", entryColor(entry, "work"));
		updateWorkFormMode();
		hideFormError("work");
		renderWorkView();
		el.workFormCard.scrollIntoView({
			behavior: scrollBehavior(),
			block: "start"
		});
		el.workTitle.focus({ preventScroll: true });
	}

	/* ------------------------------------------------------------------ */
	/* Sletting                                                            */
	/* ------------------------------------------------------------------ */

	function deleteEntry(type, id) {
		const entries = state[type];
		const entry = entries.find((item) => item.id === id);
		if (!entry || entry.locked) return;

		const title =
			entry.title || (type === "school" ? "Time" : "Jobb");
		const dayName = DAYS[Number(entry.day)].long;

		if (!window.confirm(`Fjerne «${title}» på ${dayName}?`))
			return;

		state[type] = entries.filter((item) => item.id !== id);

		if (editing[type] === id) {
			if (type === "school") resetSchoolForm();
			else resetWorkForm();
		}

		saveState();
		renderAll();
		toast(
			type === "school"
				? "Timen er fjernet."
				: "Vakten er fjernet."
		);
	}

	function duplicateEntry(type, id) {
		const list = state[type];
		const index = list.findIndex((item) => item.id === id);
		if (index < 0) return;
		const source = list[index];
		const copy = {
			...source,
			id: makeId(),
			locked: false,
			importedFromVisma: false
		};
		list.splice(index + 1, 0, copy);
		if (type === "work") state.notEmployed = false;
		saveState();
		renderAll();
		toast(
			type === "school"
				? "Timen er duplisert."
				: "Vakten er duplisert."
		);
	}

	function handleEntryClick(event) {
		const button = event.target.closest(
			"button[data-action]"
		);
		if (!button) return;

		const action = button.dataset.action;
		const id = button.dataset.id;

		if (action === "edit-school") startSchoolEdit(id);
		else if (action === "duplicate-school")
			duplicateEntry("school", id);
		else if (action === "delete-school")
			deleteEntry("school", id);
		else if (action === "edit-work") startWorkEdit(id);
		else if (action === "duplicate-work")
			duplicateEntry("work", id);
		else if (action === "delete-work")
			deleteEntry("work", id);
	}

	/* ------------------------------------------------------------------ */
	/* Oversikt                                                            */
	/* ------------------------------------------------------------------ */

	function statusIconName(kind) {
		if (kind === "error") return "alert-triangle";
		if (kind === "warning") return "alert-circle";
		if (kind === "clear") return "check-circle";
		return "info";
	}

	function statusBanner(kind, title, message, action) {
		const actionHtml = action
			? ` <button type="button" class="text-link" data-nav="${action.nav}">${action.label}</button>`
			: "";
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
			warning.severity === "error"
				? "alert-triangle"
				: warning.severity === "warning"
					? "alert-circle"
					: warning.severity === "info"
						? "info"
						: "check-circle";

		return `
      <article class="alert alert-${warning.severity}">
        <span class="alert-icon">${icon(iconName)}</span>
        <div class="alert-body">
          <h3>${escapeHtml(warning.title)}</h3>
          <p>${escapeHtml(warning.message)}</p>
        </div>
        <button
          type="button"
          class="icon-btn alert-dismiss"
          data-action="dismiss-warning"
          data-id="${escapeAttr(warning.id)}"
          aria-label="Fjern varsel: ${escapeAttr(warning.title)}"
          title="Fjern varsel"
        >${icon("x")}</button>
      </article>
    `;
	}

	function renderWarnings(result) {
		const hasSchool = state.school.length > 0;
		const hasWork = state.work.length > 0;
		const dismissed = new Set(state.dismissedWarnings || []);
		const warnings = result.warnings.filter(
			(warning) => !dismissed.has(warning.id)
		);
		const errorCount = warnings.filter(
			(warning) => warning.severity === "error"
		).length;
		const warningCount = warnings.filter(
			(warning) => warning.severity === "warning"
		).length;
		const blocks = [];

		if (errorCount > 0) {
			blocks.push(
				statusBanner(
					"error",
					`${errorCount} ${plural(errorCount, "ting", "ting")} må rettes`,
					"Rett de røde punktene under for å holde deg innenfor reglene for alderen din."
				)
			);
		} else if (warningCount > 0) {
			blocks.push(
				statusBanner(
					"warning",
					`${warningCount} ${plural(warningCount, "ting", "ting")} å sjekke`,
					"Ingenting er feil, men dette er verdt å ta en titt på."
				)
			);
		} else if (hasSchool && hasWork) {
			blocks.push(
				statusBanner(
					"clear",
					"Uken din ser bra ut",
					"Ingen kollisjoner mellom skole og jobb, og arbeidstiden passer reglene for alderen din."
				)
			);
		}

		if (!hasSchool) {
			blocks.push(
				statusBanner(
					"info",
					"Ingen skole på timeplanen ennå",
					"Legg til timene dine slik at vi kan sjekke kollisjoner og bruke riktige dagsgrenser for alderen din.",
					{ nav: "school", label: "Legg til skole" }
				)
			);
		}

		if (!hasWork && !state.notEmployed) {
			blocks.push(
				statusBanner(
					"info",
					"Ingen arbeidsvakter ennå",
					"Skoleuken er lagt inn. Legg til jobb, så sjekker vi kollisjoner og ukegrenser.",
					{ nav: "work", label: "Legg til jobb" }
				)
			);
		}

		for (const warning of warnings) {
			blocks.push(warningCard(warning));
		}

		if (
			result.warnings.length > 0 &&
			warnings.length < result.warnings.length
		) {
			blocks.push(`
        <div class="warnings-actions">
          <button type="button" class="text-link" data-action="restore-warnings">Vis skjulte varsler igjen</button>
        </div>
      `);
		}

		el.overviewWarnings.innerHTML = blocks.join("");
	}

	function metricMarkup(label, value, sub, options) {
		const settings = options || {};
		const classes = settings.className
			? ` ${settings.className}`
			: "";
		let progress = "";
		if (typeof settings.progress === "number") {
			progress = `
        <div class="progress ${settings.progressClass || ""}" role="progressbar" aria-label="${escapeAttr(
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
		const percentage = Math.max(
			0,
			Math.min(100, Math.round((work / weeklyMax) * 100))
		);

		let workClass = "";
		let workSub = `av ${L.formatDuration(weeklyMax)} maks`;
		let progressClass = "";

		if (result.rules.enforce) {
			if (work > weeklyMax) {
				workClass = "is-over";
				progressClass = "is-over";
				workSub = `${L.formatDuration(work - weeklyMax)} over grensen på ${L.formatDuration(
					weeklyMax
				)}`;
			} else if (work === weeklyMax && work > 0) {
				workClass = "is-reached";
				progressClass = "is-reached";
				workSub = `Grensen på ${L.formatDuration(weeklyMax)} er nådd`;
			}
		} else {
			progressClass = work > weeklyMax ? "is-reached" : "";
			workSub =
				work > weeklyMax
					? `normaluke er ${L.formatDuration(weeklyMax)} · overtid kan gjelde`
					: `normaluke er ${L.formatDuration(weeklyMax)}`;
		}

		const schoolDays = result.schoolDays.size;
		const conflictDays = [
			...new Set(
				result.conflicts.map((conflict) => conflict.day)
			)
		].sort((a, b) => a - b);
		const conflictSub = conflictDays.length
			? conflictDays.length === 1
				? DAYS[conflictDays[0]].long
				: conflictDays
						.map((day) => DAYS[day].short)
						.join(", ")
			: "Ingen overlapp mellom skole og jobb";

		el.overviewMetrics.innerHTML = [
			metricMarkup(
				"Jobb denne uken",
				L.formatDuration(work),
				workSub,
				{
					className: workClass,
					progress: percentage,
					progressClass,
					progressLabel: "Ukentlige arbeidstimer"
				}
			),
			metricMarkup(
				"Jobb denne måneden",
				`≈ ${L.formatDuration(monthlyWork)}`,
				`anslag · ${L.formatDuration(work)}/uke × ${L.WEEKS_PER_MONTH.toFixed(2)}`
			),
			metricMarkup(
				"Skole denne uken",
				L.formatDuration(result.totals.school),
				schoolDays
					? `${schoolDays} ${plural(schoolDays, "skoledag", "skoledager")}`
					: "Ingen timer ennå"
			),
			metricMarkup(
				"Skole-/jobbkollisjoner",
				String(result.conflicts.length),
				conflictSub,
				{
					className: result.conflicts.length
						? "is-over"
						: "is-clear"
				}
			)
		].join("");
	}

	function renderCalendar(result) {
		const items = [];
		for (const entry of state.school) {
			const interval = L.entryToInterval(entry);
			if (interval)
				items.push({
					...entry,
					...interval,
					type: "school"
				});
		}
		for (const entry of state.work) {
			const interval = L.entryToInterval(entry);
			if (interval)
				items.push({ ...entry, ...interval, type: "work" });
		}

		const customBreaks = state.breaks || [];
		if (!items.length && !customBreaks.length) {
			el.calendar.innerHTML = "";
			return;
		}

		const rangeItems = [
			...items,
			...customBreaks.map((item) => ({
				start: L.toMinutes(item.start),
				end: L.toMinutes(item.end)
			}))
		];
		const defaultStart = 7 * 60;
		const defaultEnd = 21 * 60;
		let rangeStart = Math.min(
			defaultStart,
			...rangeItems.map((item) => item.start)
		);
		let rangeEnd = Math.max(
			defaultEnd,
			...rangeItems.map((item) => item.end)
		);
		rangeStart = Math.max(
			0,
			Math.floor(rangeStart / 60) * 60
		);
		rangeEnd = Math.min(
			L.MINUTES_PER_DAY,
			Math.ceil(rangeEnd / 60) * 60
		);
		const height = rangeEnd - rangeStart;

		const conflictDays = new Set(
			result.conflicts.map((conflict) => conflict.day)
		);
		const todayIndex = (new Date().getDay() + 6) % 7;

		const headCells = DAYS.map((day, index) => {
			const weekend = index >= 5 ? " is-weekend" : "";
			const today = index === todayIndex ? " is-today" : "";
			const dot = conflictDays.has(index)
				? '<span class="cal-conflict-dot" title="Skole og jobb overlapper" aria-label="Kollisjon"></span>'
				: "";
			const ariaCurrent =
				index === todayIndex ? ' aria-current="date"' : "";
			return `<div class="cal-day-head${weekend}${today}"${ariaCurrent}>${day.long}${dot}</div>`;
		}).join("");

		let timeLabels = "";
		for (
			let minute = rangeStart;
			minute < rangeEnd;
			minute += 60
		) {
			timeLabels += `<span class="cal-time" style="top:${minute - rangeStart}px">${L.fromMinutes(
				minute
			)}</span>`;
		}

		const columns = DAYS.map((day, index) => {
			const dayItems = items
				.filter((item) => Number(item.day) === index)
				.sort(
					(a, b) =>
						a.start - b.start ||
						(a.type === "school" ? -1 : 1)
				);

			const blocks = dayItems
				.map((item) => {
					const top = item.start - rangeStart;
					const blockHeight = item.end - item.start;
					const tiny = blockHeight < 24;
					const fallbackTitle =
						item.type === "school" ? "Time" : "Jobb";
					const title = item.title || fallbackTitle;
					const typeLabel =
						item.type === "school" ? "Skole" : "Jobb";
					const color = entryColor(item, item.type);
					const background = L.mixWithWhite(color, 0.86);
					const border = L.mixWithWhite(color, 0.62);
					const ink = L.readableInk(background);
					const label = `${day.long} · ${typeLabel} · ${title} · ${L.fromMinutes(
						item.start
					)}–${L.fromMinutes(item.end)}.${detailLabel(
						item
					)}${
						item.locked
							? " Låst, importert fra Visma."
							: " Dra for å flytte, eller dra i kanten for å endre lengde."
					}`;

					return `
            <div
              class="cal-block block-${item.type}${tiny ? " is-tiny" : ""}${item.locked ? " is-locked" : ""}"
              style="top:${top}px;height:${blockHeight}px;--entry-color:${color};--entry-bg:${background};--entry-border:${border};--entry-ink:${ink}"
              role="group"
              aria-label="${escapeAttr(label)}"
              title="${escapeAttr(label)}"
              data-id="${escapeAttr(item.id)}"
              data-type="${item.type}"
              data-range-start="${rangeStart}"
            >
              <div class="cal-block-actions">
                <button type="button" class="cal-block-action" data-action="duplicate-${item.type}" data-id="${escapeAttr(item.id)}" aria-label="Dupliser ${escapeAttr(title)}" title="Dupliser">${icon("copy")}</button>
                ${
									!item.locked
										? `<button type="button" class="cal-block-action cal-block-delete" data-action="delete-${item.type}" data-id="${escapeAttr(item.id)}" aria-label="Fjern ${escapeAttr(title)}" title="Fjern">${icon("x")}</button>`
										: ""
								}
              </div>
              <span class="cal-block-title">${escapeHtml(title)}</span>
              <span class="cal-block-time">${L.fromMinutes(item.start)}–${L.fromMinutes(
								item.end
							)}</span>
              ${blockHeight >= 42 && metaText(item, false) ? `<span class="cal-block-meta">${escapeHtml(metaText(item, false))}</span>` : ""}
            </div>
          `;
				})
				.join("");

			const overlays = result.conflicts
				.filter((conflict) => conflict.day === index)
				.map((conflict) => {
					const top = conflict.start - rangeStart;
					const overlayHeight =
						conflict.end - conflict.start;
					const tiny = overlayHeight < 22;
					return `
            <div class="conflict-overlay${tiny ? " is-tiny" : ""}" style="top:${top}px;height:${overlayHeight}px" role="group" aria-label="Skole og jobb overlapper ${L.fromMinutes(
							conflict.start
						)} til ${L.fromMinutes(conflict.end)}">
              <span class="conflict-label">Overlapp</span>
            </div>
          `;
				})
				.join("");

			/* Tomrom mellom skoletimer og egne pauser vises som «Pause». */
			const breaks = breaksForDay(index)
				.map((item) => {
					const top = L.toMinutes(item.start) - rangeStart;
					const breakHeight =
						L.toMinutes(item.end) -
						L.toMinutes(item.start);
					const tiny = breakHeight < 18;
					const title = breakTitle(item);
					const label = `${day.long} · ${title} · ${item.start}–${item.end}.`;
					return `
            <div
              class="cal-break${tiny ? " is-tiny" : ""}"
              style="top:${top}px;height:${breakHeight}px"
              role="group"
              aria-label="${escapeAttr(label)}"
              title="${escapeAttr(label)}"
            >
              <span>${escapeHtml(title)}</span>
            </div>
          `;
				})
				.join("");

			return `<div class="cal-col${index >= 5 ? " is-weekend" : ""}${index === todayIndex ? " is-today" : ""}" data-day="${index}" data-range-start="${rangeStart}">${breaks}${blocks}${overlays}</div>`;
		}).join("");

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
	/* Dra og endre størrelse på kalenderblokker                           */
	/* ------------------------------------------------------------------ */

	function prefillFromCalendar(event, col) {
		const day = Number(col.dataset.day);
		if (!Number.isInteger(day) || day < 0 || day > 6) return;
		const rect = col.getBoundingClientRect();
		const rangeStart = Number(col.dataset.rangeStart || 7 * 60);
		const cal = col.closest(".calendar");
		const height =
			parseFloat(
				cal?.style.getPropertyValue("--cal-height") || "0"
			) ||
			parseFloat(
				getComputedStyle(cal || col).getPropertyValue("--cal-height") ||
					"0"
			) ||
			rect.height ||
			840;
		const minutesFromTop = (event.clientY - rect.top) / height;
		let start = L.snapMinutes(rangeStart + minutesFromTop * height);
		start = L.clamp(start, 0, L.MINUTES_PER_DAY - 15);
		let end = L.clamp(start + 60, start + 15, L.MINUTES_PER_DAY);
		end = L.snapMinutes(end);

		const targetType =
			state.notEmployed || !state.school.length ? "school" : "work";
		const type = targetType === "work" ? "work" : "school";
		if (type === "work") {
			editing.work = null;
			resetWorkForm({ keepDay: true, keepTimes: true });
			el.workDay.value = String(day);
			el.workStart.value = L.fromMinutes(start);
			el.workEnd.value = L.fromMinutes(end);
			updateWorkFormMode();
			renderWorkFormHint();
			showView("work");
			el.workTitle.focus();
			toast("Tidspunkt valgt i kalenderen. Fyll ut vakten.");
		} else {
			editing.school = null;
			resetSchoolForm({ keepDay: true, keepTimes: true });
			el.schoolDay.value = String(day);
			el.schoolStart.value = L.fromMinutes(start);
			el.schoolEnd.value = L.fromMinutes(end);
			updateSchoolFormMode();
			renderSchoolFormHint();
			showView("school");
			el.schoolTitle.focus();
			toast("Tidspunkt valgt i kalenderen. Fyll ut timen.");
		}
	}

	function getBlockEdgeMode(block, clientY) {
		const rect = block.getBoundingClientRect();
		const threshold = Math.min(
			EDGE_RESIZE_THRESHOLD,
			Math.floor(rect.height / 3)
		);
		if (threshold <= 0) return "move";
		if (clientY - rect.top <= threshold)
			return "resize-top";
		if (rect.bottom - clientY <= threshold)
			return "resize-bottom";
		return "move";
	}

	function handleCalendarHoverMove(event) {
		if (dragState) return;
		const block = event.target.closest(
			".cal-block[data-id]"
		);
		if (!block || block.classList.contains("is-locked"))
			return;
		const mode = getBlockEdgeMode(block, event.clientY);
		block.style.cursor =
			mode === "move" ? "grab" : "ns-resize";
	}

	function clearCalendarDrag() {
		if (!dragState) return;
		window.removeEventListener(
			"pointermove",
			handleCalendarPointerMove
		);
		window.removeEventListener(
			"pointerup",
			handleCalendarPointerUp
		);
		window.removeEventListener(
			"pointercancel",
			handleCalendarPointerUp
		);
		window.removeEventListener(
			"keydown",
			handleCalendarDragKeydown
		);

		if (dragState.block) {
			dragState.block.classList.remove("is-dragging");
			dragState.block.classList.remove("is-resizing");
			dragState.block.style.transform = "";
			dragState.block.style.cursor = "";
			dragState.block.style.top = `${dragState.originStart - dragState.rangeStart}px`;
			dragState.block.style.height = `${dragState.duration}px`;
		}
		if (
			dragState.timeLabel &&
			dragState.originalTimeText !== null
		) {
			dragState.timeLabel.textContent =
				dragState.originalTimeText;
		}
		dragState.columns.forEach((column) =>
			column.classList.remove("is-drop-target")
		);
		document.body.classList.remove("is-calendar-dragging");
		dragState = null;
	}

	function calendarDayFromPointer(drag, clientX) {
		let closestDay = drag.originDay;
		let closestDistance = Infinity;

		drag.columns.forEach((column, index) => {
			const rect = column.getBoundingClientRect();
			const inside =
				clientX >= rect.left && clientX <= rect.right;
			const distance = Math.abs(
				clientX - (rect.left + rect.width / 2)
			);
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
		if (event.pointerType === "mouse" && event.button !== 0)
			return;
		if (event.target.closest(".cal-block-action")) return;
		const block = event.target.closest(
			".cal-block[data-id]"
		);
		if (!block) return;

		const type = block.dataset.type;
		const id = block.dataset.id;
		const rangeStart =
			Number(block.dataset.rangeStart) || 0;
		const entries =
			type === "school" ? state.school : state.work;
		const entry = entries.find((item) => item.id === id);
		const interval = entry
			? L.entryToInterval(entry)
			: null;
		if (!entry || !interval || entry.locked) return;

		clearCalendarDrag();

		const columns = $$(".cal-col", el.calendar);
		if (!columns.length) return;

		const mode = getBlockEdgeMode(block, event.clientY);

		dragState = {
			pointerId: event.pointerId,
			mode,
			type,
			id,
			entry,
			block,
			columns,
			rangeStart,
			timeLabel: $(".cal-block-time", block),
			originalTimeText: $(".cal-block-time", block)
				? $(".cal-block-time", block).textContent
				: null,
			originDay: Number(entry.day),
			originStart: interval.start,
			originEnd: interval.end,
			duration: interval.end - interval.start,
			startX: event.clientX,
			startY: event.clientY,
			targetDay: Number(entry.day),
			targetStart: interval.start,
			targetEnd: interval.end,
			moved: false
		};

		if (block.setPointerCapture) {
			try {
				block.setPointerCapture(event.pointerId);
			} catch (error) {
				// Pointer capture kan feile hvis pekeren allerede er sluppet.
			}
		}

		window.addEventListener(
			"pointermove",
			handleCalendarPointerMove
		);
		window.addEventListener(
			"pointerup",
			handleCalendarPointerUp
		);
		window.addEventListener(
			"pointercancel",
			handleCalendarPointerUp
		);
		window.addEventListener(
			"keydown",
			handleCalendarDragKeydown
		);
	}

	function handleCalendarPointerMove(event) {
		if (
			!dragState ||
			event.pointerId !== dragState.pointerId
		)
			return;

		const dx = event.clientX - dragState.startX;
		const dy = event.clientY - dragState.startY;

		if (!dragState.moved) {
			if (Math.hypot(dx, dy) < 4) return;
			dragState.moved = true;
			dragState.block.classList.add("is-dragging");
			if (dragState.mode !== "move") {
				dragState.block.classList.add("is-resizing");
				dragState.block.style.cursor = "ns-resize";
			}
			document.body.classList.add("is-calendar-dragging");
		}

		event.preventDefault();

		const snappedMinutes = Math.round(dy / 15) * 15;

		if (dragState.mode === "resize-bottom") {
			const maxEnd = L.MINUTES_PER_DAY - 1;
			const newEnd = Math.max(
				dragState.originStart + MIN_BLOCK_DURATION,
				Math.min(
					maxEnd,
					dragState.originEnd + snappedMinutes
				)
			);
			const newDuration = newEnd - dragState.originStart;

			dragState.targetDay = dragState.originDay;
			dragState.targetStart = dragState.originStart;
			dragState.targetEnd = newEnd;

			dragState.block.style.height = `${newDuration}px`;
			dragState.block.classList.toggle(
				"is-tiny",
				newDuration < 24
			);

			if (dragState.timeLabel) {
				dragState.timeLabel.textContent = `${L.fromMinutes(
					dragState.originStart
				)}–${L.fromMinutes(newEnd)}`;
			}
			return;
		}

		if (dragState.mode === "resize-top") {
			const newStart = Math.max(
				0,
				Math.min(
					dragState.originEnd - MIN_BLOCK_DURATION,
					dragState.originStart + snappedMinutes
				)
			);
			const newDuration = dragState.originEnd - newStart;

			dragState.targetDay = dragState.originDay;
			dragState.targetStart = newStart;
			dragState.targetEnd = dragState.originEnd;

			dragState.block.style.top = `${newStart - dragState.rangeStart}px`;
			dragState.block.style.height = `${newDuration}px`;
			dragState.block.classList.toggle(
				"is-tiny",
				newDuration < 24
			);

			if (dragState.timeLabel) {
				dragState.timeLabel.textContent = `${L.fromMinutes(
					newStart
				)}–${L.fromMinutes(dragState.originEnd)}`;
			}
			return;
		}

		const maxStart =
			L.MINUTES_PER_DAY - 1 - dragState.duration;
		const newStart = Math.max(
			0,
			Math.min(
				maxStart,
				dragState.originStart + snappedMinutes
			)
		);
		const newEnd = newStart + dragState.duration;
		let newDay = calendarDayFromPointer(
			dragState,
			event.clientX
		);
		if (dragState.type === "school" && newDay > 4)
			newDay = 4;

		dragState.targetDay = newDay;
		dragState.targetStart = newStart;
		dragState.targetEnd = newEnd;

		const originColumn =
			dragState.columns[dragState.originDay];
		const targetColumn = dragState.columns[newDay];
		if (originColumn && targetColumn) {
			const shiftX =
				targetColumn.getBoundingClientRect().left -
				originColumn.getBoundingClientRect().left;
			dragState.block.style.transform = `translate(${shiftX}px, ${newStart - dragState.originStart}px)`;
		}

		if (dragState.timeLabel) {
			dragState.timeLabel.textContent = `${L.fromMinutes(newStart)}–${L.fromMinutes(
				newEnd
			)}`;
		}

		dragState.columns.forEach((column, index) => {
			column.classList.toggle(
				"is-drop-target",
				index === newDay
			);
		});
	}

	function handleCalendarDragKeydown(event) {
		if (event.key === "Escape" && dragState) {
			event.preventDefault();
			clearCalendarDrag();
		}
	}

	function handleCalendarPointerUp(event) {
		if (
			!dragState ||
			event.pointerId !== dragState.pointerId
		)
			return;

		const drag = dragState;
		const changed =
			drag.targetDay !== drag.originDay ||
			drag.targetStart !== drag.originStart ||
			drag.targetEnd !== drag.originEnd;

		if (!drag.moved || !changed) {
			clearCalendarDrag();
			return;
		}

		const entry = drag.entry;
		entry.day = drag.targetDay;
		entry.start = L.fromMinutes(drag.targetStart);
		entry.end = L.fromMinutes(drag.targetEnd);

		if (editing[drag.type] === drag.id) {
			if (drag.type === "school") {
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

		const noun = drag.type === "school" ? "Time" : "Vakt";
		const verb =
			drag.mode === "move" ? "flyttet til" : "endret til";
		toast(
			`${noun} ${verb} ${DAYS[entry.day].long}, ${entry.start}–${entry.end}.`
		);
	}

	function renderRules(result) {
		const rules = result.rules;
		const groupTitle = groupLabel(rules, state.age);
		el.rulesSummary.textContent = `${groupTitle} · ${rules.sublabel}`;

		let bullets;
		if (rules.group === "under15") {
			bullets = [
				"Maks <strong>2t</strong> arbeid på en skoledag og <strong>7t</strong> på en dag uten skole.",
				"Maks <strong>12t</strong> arbeid i en skoleuke.",
				"Arbeid kun mellom <strong>06:00 og 20:00</strong>.",
				"Minst <strong>14t</strong> sammenhengende hvile mellom arbeidsdager.",
				"<strong>Ingen overtid</strong> er tillatt."
			];
		} else if (rules.group === "under18") {
			bullets = [
				"Maks <strong>8t</strong> arbeid per dag og <strong>40t</strong> per uke, inkludert på tvers av flere jobber.",
				"Hovedregel: <strong>ikke arbeid mellom 21:00 og 06:00</strong>. Noen typer arbeid er unntatt.",
				"Minst <strong>12t</strong> sammenhengende hvile mellom arbeidsdager.",
				"<strong>Ingen overtid</strong> er tillatt."
			];
		} else {
			bullets = [
				"Alminnelig arbeidstid er <strong>40t per uke</strong> og <strong>9t per dag</strong>; overtid følger voksenregler.",
				"Arbeidstidsgrensene for ungdom <strong>gjelder ikke</strong>.",
				"Kollisjoner mellom skole og jobb <strong>sjekkes fortsatt</strong>."
			];
		}

		el.rulesContent.innerHTML = `
      <ul class="rules-list">
        ${bullets.map((bullet) => `<li>${bullet}</li>`).join("")}
      </ul>
      <p class="rules-note">
        <strong>MVP-forutsetninger:</strong> en vanlig skoleuke; vakter starter og slutter samme dag;
        15–16-åringer blir spurt om de fortsatt går på ungdomsskolen; 17-åringer regnes som ferdig med ungdomsskolen.
        Sjekkes ikke: pauser, 48t ukentlig hvile, skoleferiegrenser (7t/dag og 35t/uke for
        under 15), samlede grenser for arbeid som er del av opplæring, samt unntak som
        kultur-/idrettsarbeid eller enkelte nattjobber. Dette er veiledning, ikke juridisk rådgivning.
      </p>
      <a class="rules-source" href="https://www.arbeidstilsynet.no/arbeidstid-og-organisering/tilrettelegging/ungdom-i-arbeid/arbeidstid-for-personer-under-18-ar/" target="_blank" rel="noopener">
        Les reglene hos Arbeidstilsynet
        ${icon("external")}
      </a>
    `;
	}

	function renderOverviewView() {
		if (!state.age) return;

		const result = L.evaluate(state);
		if (!result) return;

		el.overviewAgePill.textContent = `Alder ${state.age} · ${groupLabel(result.rules, state.age)}`;
		if (el.overviewNotEmployed)
			el.overviewNotEmployed.hidden = !state.notEmployed || state.work.length > 0;
		if (el.overviewGotJob)
			el.overviewGotJob.hidden = !state.notEmployed || state.work.length > 0;

		const hasSchool = state.school.length > 0;
		const hasWork = state.work.length > 0;
		const hasBreaks = (state.breaks || []).length > 0;

		if (!hasSchool && !hasWork && !hasBreaks) {
			el.weekEmpty.hidden = false;
			el.weekContent.hidden = true;
		} else {
			el.weekEmpty.hidden = true;
			el.weekContent.hidden = false;
			renderWarnings(result);
			renderMetrics(result);
			renderCalendar(result);
		}

		renderVismaOutdatedWarning();
		renderRules(result);
	}

	function renderVismaOutdatedWarning() {
		const hasLockedEntries = state.school.some((item) => item.locked);
		const hasVismaWeek = isIsoDate(state.vismaWeek);
		if (!hasLockedEntries || !hasVismaWeek) {
			el.overviewVismaWarning.hidden = true;
			return;
		}
		const old = L.isTimetableOutdated(state.vismaWeek, new Date());
		if (!old) {
			el.overviewVismaWarning.hidden = true;
			return;
		}
		el.overviewVismaWarningText.textContent = `Den importerte timeplanen er fra ${weekRangeText(state.vismaWeek)}. Nå er det uke ${isoWeekNumber(new Date())}.`;
		el.overviewVismaWarning.hidden = false;

		// Set up "Behold denne uken" button
		el.overviewVismaKeep.onclick = () => {
			state.vismaDismissed = L.currentMondayISO(new Date());
			saveState();
			el.overviewVismaWarning.hidden = true;
			toast("Ok, vi spør ikke igjen denne uken.");
		};

		// Set up "Importer ny" button - open file picker directly
		el.overviewVismaImport.onclick = () => {
			showView("school");
			const input = $("#visma-file");
			if (input) input.click();
		};
	}

	/* ------------------------------------------------------------------ */
	/* Navigasjon + visning                                                */
	/* ------------------------------------------------------------------ */

	function updateDocumentTitle() {
		const titles = {
			age: "UngVakt – din alder",
			school: "UngVakt – timeplan for skole",
			work: "UngVakt – arbeidsplan",
			overview: "UngVakt – uken din"
		};
		document.title = titles[currentView] || "UngVakt";
	}

	function renderStepper() {
		const hideStepper =
			state.hasSeenOverview === true &&
			(state.work.length > 0 || state.notEmployed === true);
		if (el.stepper) el.stepper.hidden = hideStepper;

		const completed = {
			age: Boolean(state.age),
			school: state.school.length > 0,
			work: state.work.length > 0,
			overview: false
		};

		$$(".step").forEach((step) => {
			const name = step.dataset.nav;
			if (!VIEWS.includes(name)) return;
			const active = name === currentView;
			const done = !active && completed[name];

			step.classList.toggle("is-active", active);
			step.classList.toggle("is-complete", done);

			if (active) step.setAttribute("aria-current", "step");
			else step.removeAttribute("aria-current");

			const number = $(".step-num", step);
			if (done) {
				number.innerHTML = icon("check-circle");
			} else {
				number.textContent = String(
					VIEWS.indexOf(name) + 1
				);
			}
		});
	}

	function showView(name, options) {
		const settings = options || {};
		let target = VIEWS.includes(name) ? name : "age";

		if (target !== "age" && !state.age) {
			toast("Skriv inn alderen din først.");
			target = "age";
		}

		currentView = target;

		if (
			target === "overview" &&
			(state.work.length > 0 || state.notEmployed === true) &&
			!state.hasSeenOverview
		) {
			state.hasSeenOverview = true;
			saveState();
		}

		VIEWS.forEach((viewName) => {
			const view = $(`#view-${viewName}`);
			if (!view) return;
			const active = viewName === target;
			view.hidden = !active;
			view.classList.toggle("is-active", active);
		});

		renderStepper();
		updateDocumentTitle();

		if (target === "age") renderAgeView();
		else if (target === "school") renderSchoolView();
		else if (target === "work") renderWorkView();
		else if (target === "overview") renderOverviewView();

		if (settings.scroll !== false) {
			window.scrollTo({
				top: 0,
				behavior: scrollBehavior()
			});
		}

		if (settings.focus !== false) {
			const heading = $(`#view-${target} h1`);
			if (heading) {
				heading.setAttribute("tabindex", "-1");
				heading.focus({ preventScroll: true });
			}
		}
	}

	function renderAll() {
		renderWeekLabel();
		renderStepper();
		renderAgeView();
		renderSchoolView();
		renderWorkView();
		if (state.age) renderOverviewView();
	}

	/* ------------------------------------------------------------------ */
	/* Demo + nullstill                                                    */
	/* ------------------------------------------------------------------ */

	function loadDemo(options) {
		const settings = options || {};

		if (
			settings.confirmReplace &&
			(state.school.length > 0 ||
				state.work.length > 0 ||
				(state.breaks || []).length > 0) &&
			!window.confirm(
				"Erstatte nåværende timeplan med demouken?"
			)
		) {
			return;
		}

		const demo = L.demoState();
		state = {
			age: demo.age,
			inLowerSecondary: false,
			notEmployed: false,
			school: demo.school.map((entry) => ({
				...entry,
				color: entryColor(entry, "school")
			})),
			work: demo.work.map((entry) => ({
				...entry,
				color: entryColor(entry, "work")
			})),
			breaks: [],
			hiddenBreaks: [],
			dismissedWarnings: []
		};
		editing = { school: null, work: null };
		saveState();
		resetSchoolForm();
		resetWorkForm();
		renderAll();

		showView("overview", {
			scroll: settings.scroll !== false,
			focus: settings.focus !== false
		});
		toast(
			"Demo lastet inn: 14 år med kollisjon på tirsdag."
		);
	}

	function resetEverything() {
		if (
			!window.confirm(
				"Slette alderen din og alle oppføringer (skole, jobb og pauser)?"
			)
		)
			return;

		state = emptyState();
		editing = { school: null, work: null };
		try {
			window.localStorage.removeItem(STORAGE_KEY);
		} catch (error) {
			// Ignorer lagringsfeil.
		}

		resetSchoolForm();
		resetWorkForm();
		renderAll();
		showView("age");
		toast("Nullstilt – starter på nytt.");
	}

	/* ------------------------------------------------------------------ */
	/* Hendelser                                                           */
	/* ------------------------------------------------------------------ */

	function bindEvents() {
		/* Navigasjon */
		document.addEventListener("click", (event) => {
			const nav = event.target.closest("[data-nav]");
			if (!nav) return;
			event.preventDefault();
			showView(nav.dataset.nav);
		});

		/* Alder */
		el.ageForm.addEventListener("submit", handleAgeSubmit);
		el.ageInput.addEventListener("input", updateAgeUI);
		lowerRadios.forEach((radio) =>
			radio.addEventListener("change", updateAgeUI)
		);
		el.demoBtn.addEventListener("click", () =>
			loadDemo({ confirmReplace: true })
		);

		/* Skoleskjema */
		el.schoolForm.addEventListener(
			"submit",
			handleSchoolSubmit
		);
		el.schoolCancel.addEventListener("click", () =>
			resetSchoolForm()
		);
		el.schoolDay.addEventListener("change", () =>
			hideFormError("school")
		);
		["school-title", "school-start", "school-end"].forEach(
			(id) => {
				const input = document.getElementById(id);
				if (input)
					input.addEventListener("input", () =>
						hideFormError("school")
					);
			}
		);
		el.schoolList.addEventListener(
			"click",
			handleEntryClick
		);
		el.schoolSkip.addEventListener("click", () =>
			showView("work")
		);

		/* Pauser er skrivebeskyttet og beregnes fra skoletimene. */
		if (el.breakForm) {
			el.breakForm.addEventListener(
				"submit",
				handleBreakSubmit
			);
		}
		if (el.breakCancel) {
			el.breakCancel.addEventListener("click", () =>
				closeBreakDialog()
			);
		}
		if (el.breakDelete) {
			el.breakDelete.addEventListener("click", () => {
				if (!editingBreak) return;
				deleteBreakById(editingBreak.id);
				closeBreakDialog();
			});
		}
		["break-title", "break-start", "break-end"].forEach(
			(id) => {
				const input = document.getElementById(id);
				if (input)
					input.addEventListener("input", hideBreakError);
			}
		);
		if (el.breakDay) {
			el.breakDay.addEventListener(
				"change",
				hideBreakError
			);
		}
		if (el.breakDialog) {
			el.breakDialog.addEventListener("close", () => {
				editingBreak = null;
			});
		}

		setupTimeInputs();
		setupOutdatedDialog();
		renderWeekLabel();
		setInterval(
			() => {
				renderWeekLabel();
				checkOutdatedTimetable();
			},
			10 * 60 * 1000
		);
		document.addEventListener("visibilitychange", () => {
			renderWeekLabel();
			checkOutdatedTimetable();
		});
		setupVismaImport();
		setupBookmarkletDialog();

		/* Jobbskjema */
		el.workForm.addEventListener(
			"submit",
			handleWorkSubmit
		);
		el.workCancel.addEventListener("click", () =>
			resetWorkForm()
		);
		el.workDay.addEventListener("change", () => {
			hideFormError("work");
			renderWorkFormHint();
		});
		["work-title", "work-start", "work-end"].forEach(
			(id) => {
				const input = document.getElementById(id);
				if (input)
					input.addEventListener("input", () =>
						hideFormError("work")
					);
			}
		);
		el.workList.addEventListener("click", handleEntryClick);
		el.workSkip.addEventListener("click", () => {
			if (
				state.work.length > 0 &&
				!window.confirm(
					"Fjerne alle arbeidsvakter og merke deg som ikke ansatt?"
				)
			) {
				return;
			}
			state.work = [];
			state.notEmployed = true;
			state.hasSeenOverview = true;
			editing.work = null;
			resetWorkForm();
			saveState();
			renderAll();
			toast("Satt som ikke ansatt. Arbeidsvakter er fjernet.");
			showView("overview");
		});
		if (el.workGotJob) {
			el.workGotJob.addEventListener("click", () => {
				setNotEmployed(false);
				toast("Ikke lenger markert som ikke ansatt.");
				showView("work");
			});
		}
		if (el.overviewGotJob) {
			el.overviewGotJob.addEventListener("click", () => {
				setNotEmployed(false);
				toast("Ikke lenger markert som ikke ansatt.");
				showView("work");
			});
		}

		/* Farger */
		[el.schoolColors, el.workColors].forEach((picker) => {
			if (picker)
				picker.addEventListener(
					"click",
					handleColorPickerClick
				);
		});
		if (el.schoolColorCustom) {
			el.schoolColorCustom.addEventListener("input", () =>
				setFormColor("school", el.schoolColorCustom.value)
			);
		}
		if (el.workColorCustom) {
			el.workColorCustom.addEventListener("input", () =>
				setFormColor("work", el.workColorCustom.value)
			);
		}

		/* Oversikt */
		el.overviewWarnings.addEventListener("click", (event) => {
			const dismiss = event.target.closest(
				'button[data-action="dismiss-warning"]'
			);
			if (dismiss) {
				const id = dismiss.dataset.id;
				if (!id) return;
				const dismissed = new Set(state.dismissedWarnings || []);
				dismissed.add(id);
				state.dismissedWarnings = Array.from(dismissed);
				saveState();
				renderOverviewView();
				return;
			}
			const restore = event.target.closest(
				'button[data-action="restore-warnings"]'
			);
			if (restore) {
				state.dismissedWarnings = [];
				saveState();
				renderOverviewView();
			}
		});
		el.calendar.addEventListener("click", (event) => {
			const button = event.target.closest(
				".cal-block-action[data-action]"
			);
			if (button) {
				event.preventDefault();
				event.stopPropagation();
				const action = button.dataset.action;
				const id = button.dataset.id;
				if (action === "delete-school") deleteEntry("school", id);
				else if (action === "delete-work") deleteEntry("work", id);
				else if (action === "duplicate-school")
					duplicateEntry("school", id);
				else if (action === "duplicate-work")
					duplicateEntry("work", id);
				return;
			}

			if (dragState) return;
			const col = event.target.closest(".cal-col[data-day]");
			if (!col) return;
			if (event.target.closest(".cal-block, .conflict-overlay"))
				return;
			prefillFromCalendar(event, col);
		});
		el.calendar.addEventListener(
			"pointermove",
			handleCalendarHoverMove
		);
		el.calendar.addEventListener(
			"pointerdown",
			handleCalendarPointerDown
		);
		el.resetBtn.addEventListener("click", resetEverything);

		if (el.themeToggle) {
			el.themeToggle.addEventListener("click", () => {
				const dark =
					document.documentElement.dataset.theme === "dark";
				applyTheme(dark ? "light" : "dark");
			});
		}
	}

	/* ------------------------------------------------------------------ */
	/* Oppstart                                                            */
	/* ------------------------------------------------------------------ */

	function init() {
		applyTheme(preferredTheme());
		state = loadState();
		buildColorPickers();
		setLowerSecondaryChoice(
			state.age >= 15 && state.age <= 17
				? state.inLowerSecondary
				: null
		);
		updateAgeUI();
		bindEvents();
		setupPwa();
		renderAll();

		const params = new URLSearchParams(
			window.location.search
		);
		if (params.has("demo")) {
			loadDemo({ scroll: false, focus: false });
			try {
				window.history.replaceState(
					null,
					"",
					window.location.pathname
				);
			} catch (error) {
				// Ignorer historikkfeil på uvanlige file://-oppsett.
			}
			return;
		}

		if (state.age) {
			showView("overview", { scroll: false, focus: false });
		} else {
			showView("age", { scroll: false, focus: false });
		}
		checkOutdatedTimetable();
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", init);
	} else {
		init();
	}
})();
