// The sources a finding may name, by their id. report.mjs refuses any other, and puts a copy of this list next to
// every report, so that a report still explains itself later. Everything after "window.sources =" is strict JSON.
// strength: standard (WCAG 2.2), well researched, rule of thumb (experts agree, little proof) or debated.
// basis: what that label rests on, or a limit. research: the study behind it.
// A new source: open the page first, write what it really says, and never raise a label without a study.
// All links opened on 2026-12-26, except the studies behind hick and zeigarnik: those sites refuse scripts, so
// their title and year were checked in the DOI register.
window.sources = {
  "wcag-1.4.1": {
    "name": "WCAG 1.4.1 Use of Color",
    "says": "Colour is never the only way to tell something.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html"
  },
  "wcag-1.4.3": {
    "name": "WCAG 1.4.3 Contrast (Minimum)",
    "says": "Text has a contrast of at least 4.5 to 1 with its background, large text 3 to 1.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html"
  },
  "wcag-1.4.10": {
    "name": "WCAG 1.4.10 Reflow",
    "says": "Everything works at a width of 320 px without scrolling sideways.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/reflow.html"
  },
  "wcag-1.4.11": {
    "name": "WCAG 1.4.11 Non-text Contrast",
    "says": "What you need to recognise a field, box or button has a contrast of at least 3 to 1.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html"
  },
  "wcag-2.1.1": {
    "name": "WCAG 2.1.1 Keyboard",
    "says": "Everything can be done with only the keyboard.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html"
  },
  "wcag-2.1.2": {
    "name": "WCAG 2.1.2 No Keyboard Trap",
    "says": "With only the keyboard you can always leave the part you are in.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html"
  },
  "wcag-2.2.2": {
    "name": "WCAG 2.2.2 Pause, Stop, Hide",
    "says": "What moves by itself for more than five seconds next to other content can be paused, stopped or hidden.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html"
  },
  "wcag-2.4.3": {
    "name": "WCAG 2.4.3 Focus Order",
    "says": "The keyboard goes through the screen in an order that makes sense.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html"
  },
  "wcag-2.4.7": {
    "name": "WCAG 2.4.7 Focus Visible",
    "says": "With the keyboard you can see where you are.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html"
  },
  "wcag-2.5.5": {
    "name": "WCAG 2.5.5 Target Size (Enhanced)",
    "says": "What you tap is at least 44 by 44 px.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html",
    "basis": "The stricter level; 24 px (2.5.8) is the usual requirement."
  },
  "wcag-2.5.8": {
    "name": "WCAG 2.5.8 Target Size (Minimum)",
    "says": "What you tap is at least 24 by 24 px, or has enough room around it.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html"
  },
  "wcag-3.2.4": {
    "name": "WCAG 3.2.4 Consistent Identification",
    "says": "What does the same is called the same everywhere.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification.html"
  },
  "wcag-3.3.1": {
    "name": "WCAG 3.3.1 Error Identification",
    "says": "An error says in words what is wrong, and where.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html"
  },
  "wcag-3.3.2": {
    "name": "WCAG 3.3.2 Labels or Instructions",
    "says": "Every field has a label, or says what to fill in.",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html"
  },
  "wcag-4.1.3": {
    "name": "WCAG 4.1.3 Status Messages",
    "says": "A screen reader also hears messages such as \"Saved\".",
    "strength": "standard",
    "link": "https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html"
  },
  "fitts": {
    "name": "Fitts's Law",
    "says": "The smaller and further away something is, the longer it takes to hit.",
    "strength": "well researched",
    "link": "https://lawsofux.com/fittss-law/"
  },
  "proximity": {
    "name": "Law of Proximity",
    "says": "People see things that are close together as one group.",
    "strength": "well researched",
    "link": "https://lawsofux.com/law-of-proximity/"
  },
  "common-region": {
    "name": "Law of Common Region",
    "says": "People see things inside one border as one group.",
    "strength": "well researched",
    "link": "https://lawsofux.com/law-of-common-region/"
  },
  "similarity": {
    "name": "Law of Similarity",
    "says": "People see things that look alike as the same kind.",
    "strength": "well researched",
    "link": "https://lawsofux.com/law-of-similarity/"
  },
  "von-restorff": {
    "name": "Von Restorff Effect",
    "says": "The one that looks different is remembered best.",
    "strength": "well researched",
    "link": "https://lawsofux.com/von-restorff-effect/",
    "basis": "About remembering; that it also draws the eye is our own step."
  },
  "working-memory": {
    "name": "Working Memory",
    "says": "People can only hold a little in mind at once.",
    "strength": "well researched",
    "link": "https://lawsofux.com/working-memory/"
  },
  "defaults": {
    "name": "The Power of Defaults",
    "says": "People tend to keep what is already chosen for them.",
    "strength": "well researched",
    "link": "https://www.nngroup.com/articles/the-power-of-defaults/",
    "basis": "A review of 58 studies (2019) found a clear effect, which differs a lot per situation.",
    "research": "https://www.cambridge.org/core/product/1E6135ADFCBBC9AC9170DAEB3BBDA9DA"
  },
  "peak-end": {
    "name": "Peak-End Rule",
    "says": "People judge an experience mostly by its strongest moment and its end.",
    "strength": "well researched",
    "link": "https://lawsofux.com/peak-end-rule/",
    "basis": "A review of 174 results (2022) supports it.",
    "research": "https://doi.org/10.1016/j.obhdp.2022.104149"
  },
  "fold": {
    "name": "Scrolling and Attention",
    "says": "People do scroll, but look most at what is on screen without scrolling.",
    "strength": "well researched",
    "link": "https://www.nngroup.com/articles/scrolling-and-attention/",
    "basis": "Measured with eye tracking by one research company."
  },
  "jakob": {
    "name": "Jakob's Law",
    "says": "People expect your app to work like the other apps they know.",
    "strength": "rule of thumb",
    "link": "https://lawsofux.com/jakobs-law/"
  },
  "postel": {
    "name": "Postel's Law",
    "says": "Accept input in many forms, and be strict in what you give back.",
    "strength": "rule of thumb",
    "link": "https://lawsofux.com/postels-law/",
    "basis": "Comes from computer networks, not from research with users."
  },
  "active-user": {
    "name": "Paradox of the Active User",
    "says": "People start right away and do not read the instructions first.",
    "strength": "rule of thumb",
    "link": "https://lawsofux.com/paradox-of-the-active-user/"
  },
  "doherty": {
    "name": "Doherty Threshold",
    "says": "People stay in their flow when the app answers within 400 ms.",
    "strength": "rule of thumb",
    "link": "https://lawsofux.com/doherty-threshold/",
    "basis": "The limit comes from a study at IBM from 1982."
  },
  "goal-gradient": {
    "name": "Goal-Gradient Effect",
    "says": "The closer the end, the harder people work to get there.",
    "strength": "rule of thumb",
    "link": "https://lawsofux.com/goal-gradient-effect/",
    "basis": "First seen in animals; not checked further for apps."
  },
  "hick": {
    "name": "Hick's Law",
    "says": "More choices make deciding slower.",
    "strength": "debated",
    "link": "https://lawsofux.com/hicks-law/",
    "basis": "True for simple reactions; researchers (2020) argue that it says little about apps.",
    "research": "https://doi.org/10.1145/3313831.3376878"
  },
  "choice-overload": {
    "name": "Choice Overload",
    "says": "Too many options make people choose badly or not at all.",
    "strength": "debated",
    "link": "https://lawsofux.com/choice-overload/",
    "basis": "A review of 50 experiments (2010) found almost no effect on average; others say it depends on the situation.",
    "research": "https://edoc.unibas.ch/48789"
  },
  "zeigarnik": {
    "name": "Zeigarnik Effect",
    "says": "People remember unfinished tasks better than finished ones.",
    "strength": "debated",
    "link": "https://lawsofux.com/zeigarnik-effect/",
    "basis": "A review (2025) found no better memory, but people do tend to pick unfinished tasks up again.",
    "research": "https://doi.org/10.1057/s41599-025-05000-w"
  },
  "nielsen-1": {
    "name": "Nielsen 1: Visibility of system status",
    "says": "The app always shows what is going on.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/visibility-system-status/"
  },
  "nielsen-2": {
    "name": "Nielsen 2: Match with the real world",
    "says": "The app speaks the user's language, not its own.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/match-system-real-world/"
  },
  "nielsen-3": {
    "name": "Nielsen 3: User control and freedom",
    "says": "People change their mind, so there is always a clear way back.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/user-control-and-freedom/"
  },
  "nielsen-4": {
    "name": "Nielsen 4: Consistency and standards",
    "says": "The same word, look or place always means the same.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/consistency-and-standards/"
  },
  "nielsen-5": {
    "name": "Nielsen 5: Error prevention",
    "says": "Better than a good error message is a design where the error cannot happen.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/ten-usability-heuristics/"
  },
  "nielsen-6": {
    "name": "Nielsen 6: Recognition rather than recall",
    "says": "Show what people need to know, so that they do not have to remember it.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/ten-usability-heuristics/"
  },
  "nielsen-7": {
    "name": "Nielsen 7: Flexibility and efficiency",
    "says": "Who does something often, or a lot at once, has a faster way.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/flexibility-efficiency-heuristic/"
  },
  "nielsen-8": {
    "name": "Nielsen 8: Minimalist design",
    "says": "Everything extra on a screen competes with what matters.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/aesthetic-minimalist-design/"
  },
  "nielsen-9": {
    "name": "Nielsen 9: Help with errors",
    "says": "A message says in plain words what is wrong and what you can do.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/error-message-guidelines/"
  },
  "nielsen-10": {
    "name": "Nielsen 10: Help and documentation",
    "says": "Help is easy to find and is about what you are doing now.",
    "strength": "rule of thumb",
    "link": "https://www.nngroup.com/articles/help-and-documentation/"
  }
}
