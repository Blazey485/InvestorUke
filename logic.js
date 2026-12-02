/*
 * UngVakt — timeplanlogikk
 * Rene funksjoner for tidshåndtering, overlappsjekk og de
 * norske arbeidstidsreglene for ungdom i arbeid (Arbeidstilsynet).
 *
 * Fungerer i nettleseren (window.ScheduleLogic) og i Node (module.exports).
 */
(function (root, factory) {
	const api = factory();
	if (typeof module === "object" && module.exports) {
		module.exports = api;
	} else {
		root.ScheduleLogic = api;
	}
})(
	typeof globalThis !== "undefined" ? globalThis : this,
	function () {
		"use strict";

		const DAYS = [
			{ short: "Man", long: "Mandag" },
			{ short: "Tir", long: "Tirsdag" },
			{ short: "Ons", long: "Onsdag" },
			{ short: "Tor", long: "Torsdag" },
			{ short: "Fre", long: "Fredag" },
			{ short: "Lør", long: "Lørdag" },
			{ short: "Søn", long: "Søndag" }
		];

		const MINUTES_PER_DAY = 24 * 60;
		const WEEKS_PER_MONTH = 52 / 12;
		const DEFAULT_INK = "#101828";

		/* ------------------------------------------------------------------ */
		/* Tidshjelpere                                                        */
		/* ------------------------------------------------------------------ */

		function toMinutes(time) {
			if (typeof time !== "string") return null;
			const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
			if (!match) return null;
			const hours = Number(match[1]);
			const minutes = Number(match[2]);
			if (
				hours < 0 ||
				hours > 23 ||
				minutes < 0 ||
				minutes > 59
			)
				return null;
			return hours * 60 + minutes;
		}

		function fromMinutes(total) {
			const value = Math.max(
				0,
				Math.min(MINUTES_PER_DAY, Math.round(total))
			);
			const hours = Math.floor(value / 60);
			const minutes = value % 60;
			return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
		}

		function formatDuration(minutes) {
			const value = Math.max(0, Math.round(minutes));
			const hours = Math.floor(value / 60);
			const rest = value % 60;
			if (value === 0) return "0t";
			if (hours === 0) return `${rest}m`;
			if (rest === 0) return `${hours}t`;
			return `${hours}t ${rest}m`;
		}

		function monthlyFromWeekly(weeklyMinutes) {
			const value = Number(weeklyMinutes);
			if (!Number.isFinite(value) || value <= 0) return 0;
			return Math.round(value * WEEKS_PER_MONTH);
		}

		/* ------------------------------------------------------------------ */
		/* Fargehjelpere                                                       */
		/* ------------------------------------------------------------------ */

		function normalizeHexColor(value) {
			if (typeof value !== "string") return null;
			const input = value.trim();
			const short =
				/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(input);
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
				b: parseInt(color.slice(5, 7), 16)
			};
		}

		function rgbToHex(rgb) {
			const channel = (value) =>
				Math.max(0, Math.min(255, Math.round(value)))
					.toString(16)
					.padStart(2, "0");
			return `#${channel(rgb.r)}${channel(rgb.g)}${channel(rgb.b)}`;
		}

		function mixWithWhite(hex, amount) {
			const rgb = hexToRgb(hex);
			if (!rgb) return null;
			const raw = Number(amount);
			const ratio = Number.isFinite(raw)
				? Math.max(0, Math.min(1, raw))
				: 0;
			return rgbToHex({
				r: rgb.r + (255 - rgb.r) * ratio,
				g: rgb.g + (255 - rgb.g) * ratio,
				b: rgb.b + (255 - rgb.b) * ratio
			});
		}

		function relativeLuminance(hex) {
			const rgb = hexToRgb(hex);
			if (!rgb) return 0;
			const linear = (value) => {
				const channel = value / 255;
				return channel <= 0.03928
					? channel / 12.92
					: ((channel + 0.055) / 1.055) ** 2.4;
			};
			return (
				0.2126 * linear(rgb.r) +
				0.7152 * linear(rgb.g) +
				0.0722 * linear(rgb.b)
			);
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
			return contrastRatio(hex, "#ffffff") >=
				contrastRatio(hex, DEFAULT_INK)
				? "#ffffff"
				: DEFAULT_INK;
		}

		/* ------------------------------------------------------------------ */
		/* Intervallhjelpere                                                   */
		/* ------------------------------------------------------------------ */

		function entryToInterval(entry) {
			if (!entry || typeof entry !== "object") return null;
			const start = toMinutes(entry.start);
			const end = toMinutes(entry.end);
			if (start == null || end == null || end <= start)
				return null;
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
				.filter(
					(interval) =>
						interval && interval.end > interval.start
				)
				.map((interval) => ({
					start: interval.start,
					end: interval.end
				}))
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
				(sum, interval) =>
					sum + (interval.end - interval.start),
				0
			);
		}

		function minutesByDay(entries) {
			return Array.from({ length: 7 }, (_, day) =>
				totalMinutes(intervalsForDay(entries, day))
			);
		}

		/* ------------------------------------------------------------------ */
		/* Overlappsjekk                                                       */
		/* ------------------------------------------------------------------ */

		function findSchoolWorkConflicts(school, work) {
			const conflicts = [];
			for (let day = 0; day < 7; day += 1) {
				const schoolIntervals = intervalsForDay(
					school,
					day
				);
				const workIntervals = intervalsForDay(work, day);
				if (
					!schoolIntervals.length ||
					!workIntervals.length
				)
					continue;

				const overlaps = [];
				for (const schoolBlock of schoolIntervals) {
					for (const workBlock of workIntervals) {
						const overlap = intersectIntervals(
							schoolBlock,
							workBlock
						);
						if (overlap) overlaps.push(overlap);
					}
				}

				for (const overlap of mergeIntervals(overlaps)) {
					conflicts.push({
						day,
						start: overlap.start,
						end: overlap.end
					});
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
					for (
						let j = i + 1;
						j < intervals.length;
						j += 1
					) {
						const overlap = intersectIntervals(
							intervals[i],
							intervals[j]
						);
						if (overlap) found.push(overlap);
					}
				}
				for (const overlap of mergeIntervals(found)) {
					overlaps.push({
						day,
						start: overlap.start,
						end: overlap.end
					});
				}
			}
			return overlaps;
		}

		/* ------------------------------------------------------------------ */
		/* Aldersregler                                                        */
		/* ------------------------------------------------------------------ */

		function rulesForAge(age, inLowerSecondary) {
			const value = Number(age);
			if (
				!Number.isInteger(value) ||
				value < 13 ||
				value > 120
			)
				return null;

			/*
			 * Arbeidstilsynets første gruppe er «under 15 år eller fortsatt på
			 * ungdomsskolen». En 15–17-åring kan fortsatt gå i 10. klasse, så
			 * alder alene er ikke alltid nok til å velge riktige regler.
			 */
			const inStrictGroup =
				value < 15 ||
				(value <= 17 && inLowerSecondary === true);

			if (inStrictGroup) {
				return {
					group: "under15",
					label: "Under 15",
					sublabel: "skoleukeregler",
					enforce: true,
					weeklyMax: 12 * 60,
					schoolDayMax: 2 * 60,
					dayOffMax: 7 * 60,
					dailyMax: null,
					nightStart: 20 * 60,
					nightEnd: 6 * 60,
					restMinutes: 14 * 60
				};
			}

			if (value < 18) {
				return {
					group: "under18",
					label: "15–17",
					sublabel: "fullført ungdomsskole",
					enforce: true,
					weeklyMax: 40 * 60,
					schoolDayMax: null,
					dayOffMax: null,
					dailyMax: 8 * 60,
					nightStart: 21 * 60,
					nightEnd: 6 * 60,
					restMinutes: 12 * 60
				};
			}

			return {
				group: "adult",
				label: "18+",
				sublabel: "voksenregler",
				enforce: false,
				weeklyMax: 40 * 60,
				schoolDayMax: null,
				dayOffMax: null,
				dailyMax: 9 * 60,
				nightStart: null,
				nightEnd: null,
				restMinutes: 11 * 60
			};
		}

		function dailyLimitFor(rules, hasSchool) {
			if (!rules) return null;
			if (rules.group === "under15") {
				return hasSchool
					? rules.schoolDayMax
					: rules.dayOffMax;
			}
			return rules.dailyMax;
		}

		function validateEntry(entry) {
			const day = Number(entry && entry.day);
			if (!Number.isInteger(day) || day < 0 || day > 6) {
				return "Velg en ukedag.";
			}
			const start = toMinutes(entry.start);
			const end = toMinutes(entry.end);
			if (start == null || end == null) {
				return "Legg inn et starttidspunkt og et sluttidspunkt.";
			}
			if (end <= start) {
				return "Sluttidspunktet må være senere enn starttidspunktet. Vakter over midnatt støttes ikke ennå.";
			}
			return null;
		}

		/* ------------------------------------------------------------------ */
		/* Full vurdering                                                      */
		/* ------------------------------------------------------------------ */

		function evaluate(input) {
			const data =
				input && typeof input === "object" ? input : {};
			const age = Number(data.age);
			const school = Array.isArray(data.school)
				? data.school
				: [];
			const work = Array.isArray(data.work)
				? data.work
				: [];
			const rules = rulesForAge(
				age,
				data.inLowerSecondary === true
			);
			if (!rules) return null;

			const schoolByDay = minutesByDay(school);
			const workByDay = minutesByDay(work);
			const schoolDays = new Set(
				school
					.filter((entry) => entryToInterval(entry))
					.map((entry) => Number(entry.day))
			);
			const conflicts = findSchoolWorkConflicts(
				school,
				work
			);
			const workOverlaps = findEntryOverlaps(work);
			const totalWork = workByDay.reduce(
				(sum, value) => sum + value,
				0
			);
			const totalSchool = schoolByDay.reduce(
				(sum, value) => sum + value,
				0
			);

			const warnings = [];

			/* 1. Skole og jobb på samme tidspunkt. */
			for (const conflict of conflicts) {
				warnings.push({
					id: `conflict-${conflict.day}-${conflict.start}-${conflict.end}`,
					severity: "error",
					kind: "school-work-overlap",
					day: conflict.day,
					title: `${DAYS[conflict.day].long}: skole og jobb kolliderer`,
					message:
						`Timeplanen din på ${DAYS[conflict.day].long} kolliderer – jobb og skole i samme tidsrom ` +
						`(${fromMinutes(conflict.start)}–${fromMinutes(conflict.end)}). Flytt én av dem for å løse kollisjonen.`
				});
			}

			/* 2. Ukentlig arbeidstidsgrense. */
			if (rules.enforce) {
				if (totalWork > rules.weeklyMax) {
					const over = totalWork - rules.weeklyMax;
					warnings.push({
						id: "weekly-over",
						severity: "error",
						kind: "weekly-limit",
						title: "Ukentlig arbeidstidsgrense overskredet",
						message:
							`Du har lagt inn ${formatDuration(totalWork)} med arbeid denne uken. ` +
							`Grensen er ${formatDuration(rules.weeklyMax)}. Fjern minst ${formatDuration(over)}.`
					});
				} else if (
					totalWork === rules.weeklyMax &&
					totalWork > 0
				) {
					warnings.push({
						id: "weekly-reached",
						severity: "warning",
						kind: "weekly-limit",
						title: "Ukentlig arbeidstidsgrense nådd",
						message:
							`Du har lagt inn ${formatDuration(totalWork)} – hele grensen for alderen din. ` +
							"Legger du til mer arbeid, bryter du reglene."
					});
				}
			} else if (totalWork > rules.weeklyMax) {
				warnings.push({
					id: "adult-over",
					severity: "info",
					kind: "adult-week",
					title: "Over en normal arbeidsuke",
					message:
						`Du har lagt inn ${formatDuration(totalWork)}. Normalarbeidstiden er ${formatDuration(rules.weeklyMax)} i uken; ` +
						"overtid er tillatt etter voksenregler."
				});
			}

			/* 3. Daglige arbeidstidsgrenser. */
			if (rules.enforce) {
				for (let day = 0; day < 7; day += 1) {
					const minutes = workByDay[day];
					if (!minutes) continue;
					const hasSchool = schoolDays.has(day);
					const limit = dailyLimitFor(rules, hasSchool);
					if (minutes > limit) {
						let detail;
						if (rules.group === "under15") {
							detail = hasSchool
								? `Maksgrensen er ${formatDuration(limit)} på en skoledag.`
								: `Maksgrensen er ${formatDuration(limit)} på en dag uten skole.`;
						} else {
							detail = `Maksgrensen er ${formatDuration(limit)} per dag for arbeidstakere under 18.`;
						}
						warnings.push({
							id: `daily-${day}`,
							severity: "error",
							kind: "daily-limit",
							day,
							title: `${DAYS[day].long}: daglig arbeidstidsgrense overskredet`,
							message: `${formatDuration(minutes)} planlagt. ${detail}`
						});
					}
				}
			}

			/* 4. Nattarbeid. */
			if (rules.enforce && rules.nightStart != null) {
				const offending = Array.from(
					{ length: 7 },
					() => []
				);
				for (const entry of work) {
					const interval = entryToInterval(entry);
					const day = Number(entry.day);
					if (
						!interval ||
						!Number.isInteger(day) ||
						day < 0 ||
						day > 6
					)
						continue;
					if (
						interval.start < rules.nightEnd ||
						interval.end > rules.nightStart
					) {
						offending[day].push(interval);
					}
				}

				offending.forEach((intervals, day) => {
					if (!intervals.length) return;
					const times = intervals
						.sort((a, b) => a.start - b.start)
						.map(
							(interval) =>
								`${fromMinutes(interval.start)}–${fromMinutes(interval.end)}`
						)
						.join(", ");

					if (rules.group === "under15") {
						warnings.push({
							id: `night-${day}`,
							severity: "error",
							kind: "night-work",
							day,
							title: `${DAYS[day].long}: arbeid utenfor tillatt tidsrom`,
							message:
								`Under 15 er arbeid kun tillatt mellom 06:00 og 20:00. ` +
								`${DAYS[day].long} har en vakt ${times}.`
						});
					} else {
						warnings.push({
							id: `night-${day}`,
							severity: "warning",
							kind: "night-work",
							day,
							title: `${DAYS[day].long}: arbeid sent på kvelden`,
							message:
								`Under 18 er hovedregelen at det ikke skal arbeides mellom 21:00 og 06:00. ` +
								`${DAYS[day].long} har en vakt ${times}. Noen typer arbeid er unntatt.`
						});
					}
				});
			}

			/* 5. Daglig hviletid mellom vakter på påfølgende dager. */
			if (rules.enforce) {
				for (let day = 0; day < 6; day += 1) {
					if (!workByDay[day] || !workByDay[day + 1])
						continue;
					const todayIntervals = intervalsForDay(work, day);
					const nextIntervals = intervalsForDay(
						work,
						day + 1
					);
					if (
						!todayIntervals.length ||
						!nextIntervals.length
					)
						continue;

					const lastEnd = Math.max(
						...todayIntervals.map(
							(interval) => interval.end
						)
					);
					const nextStart =
						Math.min(
							...nextIntervals.map(
								(interval) => interval.start
							)
						) + MINUTES_PER_DAY;
					const rest = nextStart - lastEnd;

					if (rest < rules.restMinutes) {
						warnings.push({
							id: `rest-${day}`,
							severity: "warning",
							kind: "rest",
							day,
							title: `Kort hviletid mellom ${DAYS[day].long} og ${DAYS[day + 1].long}`,
							message:
								`Bare ${formatDuration(rest)} mellom vaktene. ` +
								`Du trenger minst ${formatDuration(rules.restMinutes)} sammenhengende hvile.`
						});
					}
				}
			}

			/* 6. Arbeidsvakter som overlapper hverandre. */
			for (const overlap of workOverlaps) {
				warnings.push({
					id: `work-overlap-${overlap.day}-${overlap.start}-${overlap.end}`,
					severity: "warning",
					kind: "work-overlap",
					day: overlap.day,
					title: `${DAYS[overlap.day].long}: to arbeidsvakter overlapper`,
					message:
						`Arbeidsvaktene dine overlapper ${fromMinutes(overlap.start)}–${fromMinutes(overlap.end)}. ` +
						"Juster tidspunktene så du ikke er dobbeltbooket."
				});
			}

			const errorCount = warnings.filter(
				(warning) => warning.severity === "error"
			).length;
			const warningCount = warnings.filter(
				(warning) => warning.severity === "warning"
			).length;
			const infoCount = warnings.filter(
				(warning) => warning.severity === "info"
			).length;

			return {
				rules,
				schoolByDay,
				workByDay,
				schoolDays,
				conflicts,
				workOverlaps,
				totals: {
					work: totalWork,
					school: totalSchool
				},
				warnings,
				errorCount,
				warningCount,
				infoCount,
				status: errorCount
					? "error"
					: warningCount
						? "warning"
						: "clear"
			};
		}

		/* ------------------------------------------------------------------ */
		/* Demodata                                                            */
		/* ------------------------------------------------------------------ */

		function demoState() {
			return {
				age: 14,
				school: [
					{
						id: "demo-school-1",
						title: "Skole",
						day: 0,
						start: "08:15",
						end: "15:30"
					},
					{
						id: "demo-school-2",
						title: "Skole",
						day: 1,
						start: "08:15",
						end: "15:30"
					},
					{
						id: "demo-school-3",
						title: "Skole",
						day: 2,
						start: "08:15",
						end: "15:30"
					},
					{
						id: "demo-school-4",
						title: "Skole",
						day: 3,
						start: "08:15",
						end: "15:30"
					},
					{
						id: "demo-school-5",
						title: "Skole",
						day: 4,
						start: "08:15",
						end: "15:30"
					}
				],
				work: [
					{
						id: "demo-work-1",
						title: "Matbutikk",
						day: 0,
						start: "16:00",
						end: "18:00"
					},
					{
						id: "demo-work-2",
						title: "Matbutikk",
						day: 1,
						start: "13:00",
						end: "16:00"
					},
					{
						id: "demo-work-3",
						title: "Matbutikk",
						day: 3,
						start: "16:00",
						end: "18:00"
					},
					{
						id: "demo-work-4",
						title: "Matbutikk",
						day: 5,
						start: "10:00",
						end: "16:00"
					}
				]
			};
		}

		/* Visma-timeplan (.json): én uke med timer, lest om til skoleøkter.
		   Returnerer { entries, error }. Etterfølgende timer med samme navn
		   som henger sammen (f.eks. 08:15–09:00 og 09:00–09:45) slås sammen. */
		function vismaDateParts(value) {
			const text = String(value || "").trim();
			let match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(
				text
			);
			let y;
			let m;
			let d;
			if (match) {
				[, d, m, y] = match;
			} else {
				match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
				if (!match) return null;
				[, y, m, d] = match;
			}
			const date = new Date(Date.UTC(+y, +m - 1, +d));
			if (
				date.getUTCFullYear() !== +y ||
				date.getUTCMonth() !== +m - 1 ||
				date.getUTCDate() !== +d
			) {
				return null;
			}
			return { y: +y, m: +m, d: +d };
		}

		function parseVismaDate(value) {
			const parts = vismaDateParts(value);
			if (!parts) return null;
			const date = new Date(
				Date.UTC(parts.y, parts.m - 1, parts.d)
			);
			return (date.getUTCDay() + 6) % 7; /* 0 = mandag */
		}

		function pad2(number) {
			return String(number).padStart(2, "0");
		}

		/* Mandagen i uka til en dato, som «ÅÅÅÅ-MM-DD». */
		function mondayISOFromParts(parts) {
			const date = new Date(
				Date.UTC(parts.y, parts.m - 1, parts.d)
			);
			date.setUTCDate(
				date.getUTCDate() - ((date.getUTCDay() + 6) % 7)
			);
			return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
		}

		/* Mandagen i inneværende uke (etter lokal tid) som «ÅÅÅÅ-MM-DD». */
		function currentMondayISO(now) {
			const date = now || new Date();
			return mondayISOFromParts({
				y: date.getFullYear(),
				m: date.getMonth() + 1,
				d: date.getDate()
			});
		}

		/* Er den importerte timeplanen fra en uke før denne uka? */
		function isTimetableOutdated(weekStart, now) {
			return (
				typeof weekStart === "string" &&
				/^\d{4}-\d{2}-\d{2}$/.test(weekStart) &&
				weekStart < currentMondayISO(now)
			);
		}

		function vismaTitle(item) {
			const candidates = [item.subject, item.label];
			for (const value of candidates) {
				const text = String(value || "").trim();
				/* Gruppekoder som "2IMIT/ITK2003" er ikke gode navn. */
				if (text && !text.includes("/"))
					return text.slice(0, 40);
			}
			return (
				String(
					item.subject ||
						item.label ||
						item.subjectCode ||
						""
				)
					.trim()
					.slice(0, 40) || "Time"
			);
		}

		function parseVismaTimetable(text) {
			let data;
			try {
				data = JSON.parse(text);
			} catch (error) {
				return {
					entries: [],
					error: "Filen er ikke gyldig JSON."
				};
			}
			if (!data || !Array.isArray(data.timetableItems)) {
				return {
					entries: [],
					error:
						"Dette ser ikke ut som en Visma-timeplan (fant ikke «timetableItems»)."
				};
			}

			const slots = [];
			const mondays = [];
			const startParts = vismaDateParts(data.startDate);
			if (startParts)
				mondays.push(mondayISOFromParts(startParts));
			data.timetableItems.forEach((item) => {
				if (!item || typeof item !== "object") return;
				const parts = vismaDateParts(item.date);
				if (parts && !startParts)
					mondays.push(mondayISOFromParts(parts));
				if (/CANCEL/i.test(String(item.type || ""))) return;
				const day = parseVismaDate(item.date);
				if (day === null || day > 4)
					return; /* mandag–fredag */
				const start = String(item.startTime || "");
				const end = String(item.endTime || "");
				if (validateEntry({ day, start, end })) return;
				const roomNames = [];
				const pushRoom = (value) => {
					if (typeof value === "string" && value.trim()) {
						roomNames.push(value.trim());
						return;
					}
					if (value && typeof value === "object") {
						const name = String(
							value.name ||
								value.roomName ||
								value.locationName ||
								value.shortName ||
								""
						).trim();
						if (name) roomNames.push(name);
					}
				};
				pushRoom(item.mainRoom);
				if (Array.isArray(item.rooms)) item.rooms.forEach(pushRoom);
				if (Array.isArray(item.locations)) item.locations.forEach(pushRoom);

				const teacherNames = [];
				const pushTeacher = (value) => {
					if (typeof value === "string" && value.trim()) {
						teacherNames.push(value.trim());
						return;
					}
					if (value && typeof value === "object") {
						const name =
							[value.firstName, value.lastName]
								.filter(
									(part) =>
										typeof part === "string" && part.trim()
								)
								.join(" ")
								.trim() ||
							String(
								value.name ||
									value.displayName ||
									value.teacherName ||
									value.fullName ||
									""
							).trim();
						if (name) teacherNames.push(name);
					}
				};
				if (Array.isArray(item.teachers)) item.teachers.forEach(pushTeacher);
				if (Array.isArray(item.teacherNames)) item.teacherNames.forEach(pushTeacher);
				pushTeacher(item.teacherName);
				pushTeacher(item.teacher);
				pushTeacher(item.employeeName);

				slots.push({
					title: vismaTitle(item),
					day,
					start,
					end,
					color: normalizeHexColor(item.colour),
					room: roomNames.length ? roomNames[0].slice(0, 40) : "",
					teacher: [...new Set(teacherNames)]
						.join(", ")
						.slice(0, 60)
				});
			});

			slots.sort(
				(a, b) =>
					a.day - b.day ||
					toMinutes(a.start) - toMinutes(b.start)
			);

			const entries = [];
			slots.forEach((slot) => {
				const last = entries[entries.length - 1];
				if (
					last &&
					last.day === slot.day &&
					last.title.toLowerCase() ===
						slot.title.toLowerCase() &&
					last.room === slot.room &&
					last.teacher === slot.teacher &&
					toMinutes(slot.start) <= toMinutes(last.end)
				) {
					if (toMinutes(slot.end) > toMinutes(last.end))
						last.end = slot.end;
					return;
				}
				entries.push({ ...slot });
			});

			if (!entries.length) {
				return {
					entries,
					error: "Fant ingen timer mandag–fredag i filen."
				};
			}
			mondays.sort();
			return {
				entries,
				error: null,
				weekStart: mondays.length ? mondays[0] : null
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
			parseVismaTimetable,
			currentMondayISO,
			isTimetableOutdated,
			evaluate,
			demoState
		};
	}
);
