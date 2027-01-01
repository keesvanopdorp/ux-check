// The findings of one report; report.mjs makes the page from them. Everything after "window.report =" is strict JSON:
// double quotes, no comments. Write in the user's language, but keep priority and status in English.
//
// feature: its name as SKILL.md says under "Find and name the feature". project: the name of the app as people know it. users: who they are and their two or three tasks.
// verdict: can people do the main tasks, and what is the biggest problem?
// risk: High, Medium or Low, and in one sentence what goes wrong for whom when this feature is unclear.
// scope: before the first check the screens and where to find them; after it three lines: checked fully, quick look (or connected but skipped), not opened. Name screens with their address.
// runs: every check, and every time you looked again after fixing, oldest first. A run is never changed or removed.
//   { "id": "R1", "kind": "check", "date": "2027-01-31", "version": "a1b2c3d", "what": "" }
//   id: R1, R2, R3 and so on. kind: check or look again. version: commit, or what you looked at without one.
//   what: which sizes, themes and data, who looked, and what came out.
// controls: the lines from step 2, one per button, choice and field.
// keep: two or three things a redesign should not lose. notChecked: what you could not see or try.
// realUser: one or two tasks where only watching a real person gives the answer.
// findings: one entry each, in one report only; refer to a finding that is already in another report.
//   { "nr": 1, "priority": "Must", "harm": "stuck", "where": "Step 2, phone", "problem": "",
//     "situation": "", "steps": [""], "evidence": "", "expected": "", "why": "", "fix": "", "foundIn": "R1", "foundBy": "", "sources": ["fitts"], "note": "",
//     "before": { "file": "R1-step2-390-light.png", "size": [390, 844], "box": [24, 300, 16, 16], "shows": "" } }
//   nr: permanent, never renumbered or used again. key: leave it out of a new finding; report.mjs gives it, such as 47 for
//     SEM-47, and nobody changes it or copies it to another finding. uid: the same, for people who send each other reports. priority: what you propose: Must, Should or Could.
//   harm: only for a Must, what people lose: gives access, costs money, cannot be undone, loses work, looks done but
//     is not, or stuck. Take the first one that fits; it decides the order of the list.
//   foundIn: the run that found it. fixedIn: the run where you saw it fixed; leave it out before that, and remove it
//     when the problem came back (say so in note). What people decide (fix it or not, their priority, the order)
//     is not in this file but in board.json; only "report.mjs set" and the board in the browser write that.
//   problem, situation, steps, evidence (what happened), expected and why: the bug report, as agents/tester.md says. Write
//     for someone who was not there and does not know the feature. question: what stayed unclear after two rounds with
//     the reader; leave it out otherwise.
//   sketch: how the first-time user (or the tester) thought it went, and how it really went; agents/tester.md says how.
//     Only one made while puzzling, never afterwards.
//   note: for example what a fix left out.
//   where: starts with the name of the screen. foundBy: walkthrough, fresh eyes, both, tester, or user.
//   sources: ids from sources.js that explain why this matters, at most two. [] when none really fits: a finding
//     does not need one, and a source never replaces the evidence.
//   before: the picture, or a list of at most three, each with a "caption": what to look at. Name it after run, screen, size and theme, never after the problem.
//     size: the window while taking it. box: x, y, width and height of the spot, from getBoundingClientRect() at
//     that moment; mark where something missing belongs. Capture the window, not the full page. Several
//     findings can share a picture. Only when it cannot be shown: "before": "in words" and "noPicture": "why not".
//     shows: which name, address or code you can read in it that not everyone may see, also of a test person; "" for none.
//   after: the same, added when you saw it fixed.
window.report = {
  "feature": "",
  "project": "",
  "users": "",
  "risk": "",
  "verdict": "",
  "scope": [],
  "runs": [],
  "findings": [],
  "keep": [],
  "notChecked": [],
  "realUser": [],
  "controls": []
}
