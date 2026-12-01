"use strict";

const assert = require("node:assert/strict");
const L = require("./logic.js");

let passed = 0;
let failed = 0;

function test(name, fn) {
	try {
		fn();
		passed += 1;
		console.log(`  ✓ ${name}`);
	} catch (error) {
		failed += 1;
		console.error(`  ✗ ${name}`);
		console.error(`    ${error.message}`);
	}
}

function entry(day, start, end, title = "Test") {
	return { id: `${day}-${start}`, title, day, start, end };
}

console.log("\nUngVakt logic tests\n");

test("converts times to and from minutes", () => {
	assert.equal(L.toMinutes("08:30"), 510);
	assert.equal(L.toMinutes("24:00"), null);
	assert.equal(L.toMinutes("nope"), null);
	assert.equal(L.fromMinutes(510), "08:30");
	assert.equal(L.fromMinutes(1440), "24:00");
});

test("formats durations", () => {
	assert.equal(L.formatDuration(0), "0h");
	assert.equal(L.formatDuration(45), "45m");
	assert.equal(L.formatDuration(60), "1h");
	assert.equal(L.formatDuration(810), "13h 30m");
});

test("merges touching intervals but not gaps", () => {
	const merged = L.mergeIntervals([
		{ start: 600, end: 720 },
		{ start: 540, end: 600 },
		{ start: 800, end: 900 }
	]);
	assert.deepEqual(merged, [
		{ start: 540, end: 720 },
		{ start: 800, end: 900 }
	]);
});

test("counts 12h as the under-15 weekly limit", () => {
	const rules = L.rulesForAge(14);
	assert.equal(rules.weeklyMax, 720);
	assert.equal(L.rulesForAge(13).group, "under15");
	assert.equal(L.rulesForAge(15).group, "under18");
	assert.equal(L.rulesForAge(17).group, "under18");
	assert.equal(L.rulesForAge(18).group, "adult");
	assert.equal(L.rulesForAge(12), null);
});

test("keeps 15–17-year-olds in lower secondary on the strict rules", () => {
	assert.equal(L.rulesForAge(15, true).group, "under15");
	assert.equal(L.rulesForAge(16, true).group, "under15");
	assert.equal(L.rulesForAge(17, true).group, "under15");
	assert.equal(L.rulesForAge(15, false).group, "under18");
	assert.equal(L.rulesForAge(16, false).group, "under18");
	assert.equal(L.rulesForAge(17, false).group, "under18");
	assert.equal(L.rulesForAge(18, true).group, "adult");
});

test("under-15 daily limit is 2h on school days and 7h otherwise", () => {
	const rules = L.rulesForAge(14);
	assert.equal(L.dailyLimitFor(rules, true), 120);
	assert.equal(L.dailyLimitFor(rules, false), 420);
	assert.equal(
		L.dailyLimitFor(L.rulesForAge(16), true),
		480
	);
});

test("finds and merges school/work overlaps per day", () => {
	const school = [entry(1, "08:30", "14:00")];
	const work = [
		entry(1, "13:00", "16:00"),
		entry(2, "13:00", "14:00")
	];
	const conflicts = L.findSchoolWorkConflicts(school, work);
	assert.deepEqual(conflicts, [
		{ day: 1, start: 780, end: 840 }
	]);
});

test("does not count touching times as an overlap", () => {
	const school = [entry(0, "08:00", "14:00")];
	const work = [entry(0, "14:00", "18:00")];
	assert.deepEqual(
		L.findSchoolWorkConflicts(school, work),
		[]
	);
});

test("catches two shifts that double-book each other", () => {
	const work = [
		entry(2, "16:00", "20:00"),
		entry(2, "18:00", "22:00")
	];
	const overlaps = L.findEntryOverlaps(work);
	assert.deepEqual(overlaps, [
		{ day: 2, start: 1080, end: 1200 }
	]);
});

test("rejects invalid entries", () => {
	assert.match(
		L.validateEntry(entry(0, "14:00", "14:00")),
		/later/i
	);
	assert.match(
		L.validateEntry(entry(7, "14:00", "15:00")),
		/day/i
	);
	assert.match(
		L.validateEntry({ day: 0, start: "", end: "15:00" }),
		/time/i
	);
	assert.equal(
		L.validateEntry(entry(0, "09:00", "10:00")),
		null
	);
});

test("passes a clean under-15 school week", () => {
	const school = [
		entry(0, "08:30", "14:00"),
		entry(1, "08:30", "14:00"),
		entry(2, "08:30", "14:00"),
		entry(3, "08:30", "14:00"),
		entry(4, "08:30", "13:00")
	];
	const work = [
		entry(0, "16:00", "18:00"),
		entry(1, "16:00", "18:00"),
		entry(2, "16:00", "18:00"),
		entry(3, "16:00", "18:00"),
		entry(4, "16:00", "18:00"),
		entry(5, "10:00", "12:00")
	];
	const result = L.evaluate({ age: 14, school, work });
	assert.equal(result.totals.work, 12 * 60);
	assert.equal(result.errorCount, 0);
	assert.equal(result.warningCount, 1);
	assert.equal(result.warnings[0].kind, "weekly-limit");
	assert.match(result.warnings[0].title, /reached/i);
});

test("flags an under-15 week over 12h", () => {
	const work = [
		entry(5, "10:00", "16:00"),
		entry(6, "10:00", "18:00")
	];
	const result = L.evaluate({ age: 14, school: [], work });
	assert.equal(result.totals.work, 14 * 60);
	assert.ok(
		result.warnings.some(
			(w) =>
				w.kind === "weekly-limit" && w.severity === "error"
		)
	);
	assert.ok(
		result.warnings.some(
			(w) =>
				w.kind === "daily-limit" &&
				w.severity === "error" &&
				w.day === 6
		)
	);
});

test("15 in ungdomsskolen gets the under-15 weekly cap", () => {
	const work = [0, 1, 2, 3, 4].map((day) =>
		entry(day, "16:00", "19:00")
	);
	const school = [0, 1, 2, 3, 4].map((day) =>
		entry(day, "08:30", "14:00")
	);
	const result = L.evaluate({
		age: 15,
		inLowerSecondary: true,
		school,
		work
	});
	assert.equal(result.rules.group, "under15");
	assert.ok(
		result.warnings.some(
			(w) =>
				w.kind === "weekly-limit" && w.severity === "error"
		)
	);
});

test("15 who finished ungdomsskolen gets the 40h cap", () => {
	const work = [
		entry(0, "16:00", "19:00"),
		entry(1, "16:00", "19:00")
	];
	const result = L.evaluate({
		age: 15,
		inLowerSecondary: false,
		school: [],
		work
	});
	assert.ok(
		!result.warnings.some((w) => w.kind === "weekly-limit")
	);
});

test("15–17 rules allow 40h but flag 41h", () => {
	const work = [
		entry(0, "08:00", "16:00"),
		entry(1, "08:00", "16:00"),
		entry(2, "08:00", "16:00"),
		entry(3, "08:00", "16:00"),
		entry(4, "08:00", "17:00")
	];
	const result = L.evaluate({ age: 16, school: [], work });
	assert.equal(result.totals.work, 41 * 60);
	assert.ok(
		result.warnings.some(
			(w) =>
				w.kind === "weekly-limit" && w.severity === "error"
		)
	);
});

test("flags under-15 work after 20:00", () => {
	const result = L.evaluate({
		age: 14,
		school: [],
		work: [entry(5, "18:00", "21:00")]
	});
	const night = result.warnings.find(
		(w) => w.kind === "night-work"
	);
	assert.ok(night);
	assert.equal(night.severity, "error");
});

test("flags 15–17 late-night work as a warning", () => {
	const result = L.evaluate({
		age: 16,
		school: [],
		work: [entry(4, "19:00", "22:00")]
	});
	const night = result.warnings.find(
		(w) => w.kind === "night-work"
	);
	assert.ok(night);
	assert.equal(night.severity, "warning");
});

test("allows an under-15 shift ending exactly at 20:00", () => {
	const result = L.evaluate({
		age: 14,
		school: [],
		work: [entry(5, "18:00", "20:00")]
	});
	assert.equal(result.errorCount, 0);
	assert.ok(
		!result.warnings.some((w) => w.kind === "night-work")
	);
});

test("flags too little rest between consecutive work days", () => {
	const result = L.evaluate({
		age: 14,
		school: [],
		work: [
			entry(0, "18:00", "20:00"),
			entry(1, "08:00", "10:00")
		]
	});
	const rest = result.warnings.find(
		(w) => w.kind === "rest"
	);
	assert.ok(rest);
	assert.match(rest.message, /14h/);
});

test("adults get overlaps but no youth hour caps", () => {
	const school = [entry(0, "08:00", "14:00")];
	const work = [
		entry(0, "13:00", "16:00"),
		entry(1, "08:00", "20:00"),
		entry(2, "08:00", "20:00"),
		entry(3, "08:00", "20:00"),
		entry(4, "08:00", "20:00")
	];
	const result = L.evaluate({ age: 19, school, work });
	assert.equal(result.conflicts.length, 1);
	assert.equal(result.errorCount, 1);
	assert.ok(
		result.warnings.some(
			(w) =>
				w.kind === "adult-week" && w.severity === "info"
		)
	);
	assert.ok(
		!result.warnings.some((w) => w.kind === "weekly-limit")
	);
});

test("demo week produces the intended teaching moments", () => {
	const demo = L.demoState();
	const result = L.evaluate(demo);
	assert.equal(result.totals.work, 13 * 60);
	assert.equal(result.conflicts.length, 1);
	assert.equal(result.conflicts[0].day, 1);
	assert.ok(
		result.warnings.some(
			(w) => w.kind === "school-work-overlap"
		)
	);
	assert.ok(
		result.warnings.some(
			(w) =>
				w.kind === "weekly-limit" && w.severity === "error"
		)
	);
	assert.ok(
		result.warnings.some(
			(w) => w.kind === "daily-limit" && w.day === 1
		)
	);
	assert.equal(result.errorCount, 3);
});

test("imports a Visma timetable, with room and teacher, and merges back-to-back lessons", () => {
	const item = (
		date,
		startTime,
		endTime,
		subject,
		label,
		colour,
		room,
		teacher
	) => ({
		date,
		startTime,
		endTime,
		type: "LESSON",
		subject,
		label,
		colour,
		mainRoom: room,
		teachers: [teacher]
	});
	const json = JSON.stringify({
		timetableItems: [
			item(
				"23/11/2026",
				"09:00",
				"09:45",
				"Utvikling",
				"2IMIT/ITK2003",
				"c95d7c",
				"V214B",
				"Magnus Tvilde"
			),
			item(
				"23/11/2026",
				"08:15",
				"09:00",
				"Utvikling",
				"2IMIT/ITK2003",
				"c95d7c",
				"V214B",
				"Magnus Tvilde"
			),
			item(
				"23/11/2026",
				"09:45",
				"10:30",
				"Utvikling",
				"2IMIT/ITK2003",
				"c95d7c",
				"V214B",
				"Annen Lærer"
			),
			item(
				"23/11/2026",
				"14:00",
				"14:45",
				"2IMMP/NOR1262 (stor gruppe)",
				"Norsk",
				"0d723a",
				"Ø348",
				"Kari Nordmann"
			),
			item(
				"28/11/2026",
				"10:00",
				"11:00",
				"Lørdag",
				"Lørdag",
				"000000",
				"X1",
				"Y"
			)
		]
	});
	const result = L.parseVismaTimetable(json);
	assert.equal(result.error, null);
	assert.deepEqual(result.entries, [
		{
			title: "Utvikling",
			day: 0,
			start: "08:15",
			end: "09:45",
			color: "#c95d7c",
			room: "V214B",
			teacher: "Magnus Tvilde"
		},
		{
			title: "Utvikling",
			day: 0,
			start: "09:45",
			end: "10:30",
			color: "#c95d7c",
			room: "V214B",
			teacher: "Annen Lærer"
		},
		{
			title: "Norsk",
			day: 0,
			start: "14:00",
			end: "14:45",
			color: "#0d723a",
			room: "Ø348",
			teacher: "Kari Nordmann"
		}
	]);
});

test("rejects files that are not Visma timetables", () => {
	assert.match(L.parseVismaTimetable("nope").error, /JSON/);
	assert.match(
		L.parseVismaTimetable("{}").error,
		/timetableItems/
	);
	assert.match(
		L.parseVismaTimetable(
			JSON.stringify({ timetableItems: [] })
		).error,
		/Fant ingen/
	);
});

test("knows which week a Visma file is for and when it is outdated", () => {
	const json = JSON.stringify({
		startDate: "23/11/2026",
		timetableItems: [
			{
				date: "25/11/2026",
				startTime: "08:00",
				endTime: "09:00",
				label: "Norsk",
				subject: "Norsk"
			}
		]
	});
	const result = L.parseVismaTimetable(json);
	assert.equal(result.weekStart, "2026-11-23");
	assert.equal(
		L.currentMondayISO(new Date(2026, 11, 1)),
		"2026-11-30"
	);
	assert.equal(
		L.currentMondayISO(new Date(2026, 11, 6)),
		"2026-11-30"
	);
	assert.equal(
		L.isTimetableOutdated(
			"2026-11-23",
			new Date(2026, 11, 1)
		),
		true
	);
	assert.equal(
		L.isTimetableOutdated(
			"2026-11-30",
			new Date(2026, 11, 6)
		),
		false
	);
	assert.equal(
		L.isTimetableOutdated(
			"2026-12-07",
			new Date(2026, 11, 1)
		),
		false
	);
	assert.equal(
		L.isTimetableOutdated(null, new Date()),
		false
	);
});

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
