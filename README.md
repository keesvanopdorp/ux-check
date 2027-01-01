# ux-check

A [Claude Code](https://claude.com/claude-code) skill that checks whether people can use your app easily, and says what to
fix first. It walks through one feature as a designer, lets a fresh AI agent try it as a user, has a tester repeat every
problem with screenshots, and saves a report with the spot marked on each picture. Nothing in your app changes until you
pick what to fix.

It is not a replacement for testing with real users, and no full accessibility (WCAG) audit.

## What you need

- Claude Code
- Node.js 20 or newer (`node --version`). No `npm install`: the skill has no dependencies.
- Something to look at: a running app, a prototype, screenshots or a description. For a running app, Claude needs a way
  to drive a browser, such as Playwright or a browser MCP server.

## Install

The folder must be named `ux-check` and sit in your skills folder.

macOS, Linux or Git Bash:

```bash
git clone https://github.com/keesvanopdorp/ux-check.git ~/.claude/skills/ux-check
```

Windows PowerShell:

```powershell
git clone https://github.com/keesvanopdorp/ux-check.git "$env:USERPROFILE\.claude\skills\ux-check"
```

With an SSH key on GitHub you can also use `git@github.com:keesvanopdorp/ux-check.git`.

To install it for one project only, clone into `.claude/skills/ux-check` inside that project.

Then start a new Claude Code session and type `/ux-check`.

Update later with `git -C ~/.claude/skills/ux-check pull`.

## Use

| Command | What it does |
| --- | --- |
| `/ux-check init` | Lists the features of the project you are in, by risk. Checks nothing yet. |
| `/ux-check <feature>` | Checks one feature, for example `/ux-check signing in`. |
| `/ux-check all` | Checks every feature not checked yet. Takes long and uses many tokens. |
| `/ux-check todo` | Lists what is still open. |
| `/ux-check open` | Opens the reports and the board in your browser. |
| `/ux-check fix` | Repairs what you picked on the board. |
| `/ux-check test <app>` | Looks again after someone else repaired it. |
| `/ux-check share <feature>` | Makes one file with the report and pictures, to send to someone. |
| `/ux-check import <file>` | Takes in a report someone sent you. |

## Where your data goes

Reports are saved on your own computer in `~/ux-checks/`, outside your project. The board answers only on your own
computer. The two settings that open it to other devices (`UX_CHECK_BIND`, `UX_CHECK_ORIGINS`, explained at the top of
`server.mjs`) have no login: leave them unset unless you know who can reach that address.

Use test data only. Screenshots can show names and other details of whatever is on the screen.
