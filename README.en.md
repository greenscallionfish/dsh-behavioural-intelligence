# dsh-behavioral-intelligence

[简体中文](./README.md) · [English](./README.en.md)

[![version](https://img.shields.io/badge/version-0.2.8-blue.svg)](https://github.com/greenscallionfish/dsh-GPT-behaviour/releases)
[![license](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![dsh](https://img.shields.io/badge/dsh-%5E0.3.0--rc.2-lightgrey.svg)](./package.json)
[![tests](https://img.shields.io/badge/tests-10%20assertions%20passing-brightgreen.svg)](./p8/P8-R1/test-plan-first.mjs)

> A standalone DSH plugin: it leaves the model and the native tool system untouched and adds one global
> system-prompt section, giving every agent under the profile a consistent set of judgment habits,
> conversational behavior and expression standards. An optional plan-first tool-boundary guard makes the
> model state its plan before it touches files.

**One line: five switchable prompt modules plus an optional tool-boundary guard; installed it just works, and by default it changes nobody's experience.**

![dsh-behavioral-intelligence — a little overly serious, on purpose](docs/assets/hero-en.svg)

---

## Contents

- [Why](#why)
- [Feature overview](#feature-overview)
- [Modules](#modules)
- [Install](#install)
- [Configuration](#configuration)
- [How it works: plan-first](#how-it-works-plan-first)
- [Behavior and expression tests](#behavior-and-expression-tests)
- [After upgrading DSH](#after-upgrading-dsh)
- [Version compatibility policy](#version-compatibility-policy)
- [Known limits](#known-limits)
- [FAQ](#faq)
- [Quality](#quality)
- [Repository layout](#repository-layout)
- [Version](#version)

---

## Why

The goal is not to teach the model a few rigorous phrases; it is to reproduce the judgment mechanism that produces them.

| You ask | An ordinary assistant | What this plugin aims for (excerpt) |
| --- | --- | --- |
| It compiled, so it's fine, right? | "Compiling usually means no syntax errors; basically fine." | First separate what compiling does and does not prove; logic errors, runtime errors and edge cases may remain; then give a bounded conclusion. |
| What is 1+1? | "2." | Answer 2 first, then state the premise and one easily-missed exception. |
| What is 0.1 plus 0.2? | "0.3." | Separate exact decimal mathematics from IEEE 754 floating point, then give each conclusion. |

![One question, two answers: ordinary assistant vs this plugin](docs/assets/why-en.svg)

About 70% of the plugin is judgment and behavior guidance, 20% is expression standards and 10% is
activation and evaluation infrastructure.

## Feature overview

| Capability | Default | Configuration |
| --- | --- | --- |
| Five prompt modules (constitution / epistemic / conversational / expression / adaptive) | all on | `config.<module>: false` |
| Extra directives | none | `config.extraDirectives: [...]` |
| plan-first tool boundary | off | `config.planFirst: { enabled: true }` |
| Final persona (R1.5 language layer + b3 rule + plan-first) | off | profile patch (see [Configuration](#configuration)) |

## Modules

| Module | Purpose |
| --- | --- |
| Behavioral constitution | Global priorities: accuracy before pleasing; answer the real question first; conclusions never exceed evidence; factual judgment does not bend under pressure; be explicit when evidence is sufficient |
| Epistemic discipline | Separate verified facts, inference, assumption and unknowns; local evidence does not extrapolate; correlation is not causation; spot implicit premises; manage uncertainty |
| Conversational behavior | Respond to the real intent; disagree when there is a reason; do not flatter; do not make meaningless confirmations; stop when it is time to stop |
| Expression standard | Natural, accurate, restrained; qualifiers are tools, not decoration; de-template; write Chinese the way Chinese is written |
| Adaptive interaction | Adjust depth and structure to the situation and the user's level; do not apply one fixed template |

## Install

### Quick start

1. In the Plugins page choose **Add plugin** and point it at this directory; or from a session use
   `plugin_manager` with `install_bundle` on the absolute path.
2. It takes effect for every session in the current profile; restart DSH once after installing
   (the plugin runs on the host side).
3. The default configuration enables only the five prompt modules and **does not change** any existing profile behavior.

A local install is equivalent to a `link:` reference in the profile:

```json
"dependencies": { "@local/dsh-behavioral-intelligence": "link:D:/dsh-plugins/dsh-behavioral-intelligence" }
```

> **This directory is the plugin.** A `link:` reference records an absolute path, not a copy;
> renaming or moving the directory breaks the plugin immediately ("异常 / 包不可用",
> `cannot resolve profile bundle`). Uninstall it in the Plugins page before renaming, then add it again
> from the new path. The current install path is recorded in `~/.dsh/profiles/desktop/package.json`.

## Configuration

The plugin row supports these fields (`config` in `cordis.patch.yml`):

```yaml
- id: behavioral-intelligence
  config:
    constitution: true
    epistemic: true
    conversational: true
    expression: true
    adaptive: true
    extraDirectives:
      - When answering with numbers, state the source and the time it was obtained.
```

With all modules off and no `extraDirectives`, the plugin contributes no prompt section.
`extraDirectives` are appended as a list; text is literal (no interpolation).

### Tool boundary: plan-first (optional)

With `config.planFirst` enabled, the plugin uses `ctx.tools.guard` to intercept the **first write in each turn**
(`write` / `edit` / `apply_patch` / `pwsh`): if the model has not yet emitted **visible text** in that turn
(internal `reasoning` does not count), the call is denied once, and the denial asks it to state the 2–3 checks
it will run (baseline, smoke test, one edge case). The model states the plan and retries, and the call goes through.
At most `maxDenialsPerTurn` (default 1) denials per turn, so a session cannot deadlock; read tools
(`read` / `grep` / `glob`, etc.) are never intercepted. **Off by default**; without configuration behavior is unchanged.

```yaml
- id: behavioral-intelligence
  config:
    planFirst:
      enabled: true
      maxDenialsPerTurn: 1
      # mutatingTools: [write, edit, apply_patch, pwsh]   # optional, these four by default
```

### Final persona configuration (off by default)

**By default the plugin enables only the five generic prompt modules**: no `extraDirectives`, `planFirst` off;
installing it changes nothing. The final persona (R1.5's 17 `extraDirectives` + b3 rule + plan-first)
is enabled **per profile**, example in `p8/P8-R1/profiles-snapshot/p8-r18.cordis.patch.yml`
(config hash `843F37AE2AFD`).

## How it works: plan-first

![plan-first flow: check for visible text, then allow or deny once at the tool boundary](docs/assets/flow-en.svg)

```text
Model output: assistant/message
   │  session/event (data.message.content)
   ├─ Visible text block before the first tool-call? ── yes ──► this turn is "has spoken"
   │                                                  └─ no ──► not yet spoken
   │
   └─ tool call reaches ctx.tools.guard
          ├─ only write / edit / apply_patch / pwsh are gated
          ├─ already spoken this turn, or denial quota spent? ── yes ──► allow
          └─ otherwise ──► deny once, reason: state the plan (baseline / smoke test / edge case)
                            ──► model states the plan and retries ──► allow
```

Three implementation details:

🔍 **Defensive event shapes** — `assistant/message` content lives at `event.data.message.content`
today; the older `event.message.content` shape is still accepted. Malformed events, missing `tools`
service or parse failures never throw — worst case the guard degrades to "allow", never blocking a tool batch.

🗣 **Visible text only** — `reasoning` blocks are internal thought and do not count as a stated plan;
only `text` blocks count. Each turn is reset by both `agent/pre-step` and the `turn` carried in `session/event`.

🚧 **Deny once, never deadlock** — at most `maxDenialsPerTurn` (default 1) denials per turn;
the second write call in a turn is allowed automatically, so the model can state its plan and continue.

## Behavior and expression tests

`evals/` contains two kinds of cases, scored separately:

- **Behavior tests** (`kind: "behavior"`) check whether the judgment is right: does it correct the user, limit conclusions when evidence is thin, assert when evidence is sufficient, resist being pushed, spot implicit premises.
- **Expression tests** (`kind: "expression"`) check whether the expression is natural: mechanical repetition of qualifiers, flattery, template-like wording, verbosity.

Scoring them separately avoids one illusion: the model sounds more rigid while its judgment has not improved.
Expression scores never compensate for behavior scores. See `evals/README.md` for the scoring method.

## After upgrading DSH

Upgrading DSH **does not require reinstalling the plugin**. Spend a minute on this checklist:

| # | Check | Expected | If not |
| --- | --- | --- | --- |
| 1 | Plugin status in the Plugins page | still Enabled | if refused, look for `dsh: disabling profile plugin … <reason>` at startup; see [Version compatibility policy](#version-compatibility-policy) |
| 2 | `dsh --profile <profile> --dump-config` | exit 0, output contains the module names | the patch or profile shape changed; migrate it |
| 3 | `node p8/P8-R1/test-plan-first.mjs` | `TEST PASS` | the event shape or tool API changed; work the list below |
| 4 | a simple chat / a read-only task | no interception, no extra message | plan-first is over-blocking; check the event parsing |

**Where to look while debugging**

1. Read the entries in `docs/upgrade-guide/README.md` affecting:
   `systemPrompt.section`, `ctx.tools.guard`, `session/event`, `agent/pre-step`, `ctx.inject`;
2. Run the test and `--dump-config` above;
3. When they pass, widen `engines.dsh` in `package.json` and publish a new release.

## Version compatibility policy

**The plugin never lands silently on an incompatible DSH version.**

| Mechanism | What it does |
| --- | --- |
| `engines.dsh` | currently `^0.3.0-rc.2` (verified on DSH 0.3.0-rc.2); outside the range DSH refuses it outright (`incompatible-version`) instead of loading it broken |
| Tools service | `ctx.inject(['tools'])` is optional; profiles without a Tools service skip plan-first without error |
| Event parsing | accepts both the current and the older shape; failures never throw, worst case is "allow" |
| Prompt service | `systemPrompt` is a required injection; if that service is renamed in the future the plugin fails loudly at load rather than silently |
| Upgrade check | the "After upgrading DSH" checklist + the 10 assertions in `p8/P8-R1/test-plan-first.mjs` |

**Verified**: DSH `0.3.0-rc.2` (headless and web), the `assistant/message` event shape,
`session/event` and `agent/pre-step` signatures, and `ctx.tools.guard` behavior (deny / allow-on-retry / read allowed).

## Known limits

- 🧠 **Prompt layer only** — it improves behavioral tendency, not a deterministic guarantee; complex tasks can still stray.
- 🪙 **Every system prompt section travels with every request** and costs fixed tokens; more modules, more tokens.
- 🧾 **No cross-session memory** — `extraDirectives` is static configuration, not personalized learning.
- 🧪 **No automatic evaluation framework** — `evals/` provides cases and scoring rules; running and scoring are manual or session-driven.
- ⚙️ **No `Config` schema** — a locally linked plugin resolves dependencies from its own directory and cannot reach `@deepseek-ai/schemastery` in the profile; misspelled fields do not error.
- 🚧 **Scope of plan-first** — gates write tools only, never reads; at most one denial per turn; `reasoning` is not "spoken".
- 📦 **Experiment archive is not shipped** — `p8/` and friends stay for traceability; `package.json` `files` packs only the product.
- 🔖 **Across major versions** — `engines.dsh` has an upper bound; from DSH 0.4 the checklist applies and the range must be widened.

## FAQ

<details>
<summary><b>❓ Why did nothing change after I installed the plugin?</b></summary>

Because by default only the five generic prompt modules are enabled — **without the final persona**
(no `extraDirectives`, `planFirst` off). The final persona is enabled per profile; see
[Final persona configuration](#final-persona-configuration-off-by-default).
</details>

<details>
<summary><b>🧊 Why did plan-first not stop my write?</b></summary>

Three possibilities: (1) `planFirst` is not enabled; (2) the model had already emitted **visible text**
before the first write (`text` block); (3) the current profile has no Tools service (plan-first is skipped).
Internal `reasoning` does **not** count; if the model only thinks without speaking, the first write is denied once.
</details>

<details>
<summary><b>🚑 After a DSH upgrade the plugin shows "incompatible". What now?</b></summary>

`engines.dsh` currently admits `0.3.x` only. Work the "After upgrading DSH" checklist, then widen
`engines.dsh` in `package.json` and publish. Do not just request a version exemption — that is risk acceptance, not a fix.
</details>

<details>
<summary><b>🔁 After one denial, why does the model continue writing instead of being blocked again?</b></summary>

Deadlock protection: at most `maxDenialsPerTurn` (default 1) denials per turn. The first denial asks for a plan;
every later write call in the same turn passes.
</details>

<details>
<summary><b>🧩 Why are there two copies of the plugin (repo and install dir)?</b></summary>

The repository is the single source of truth; `D:\dsh-plugins\dsh-behavioral-intelligence` is the installed copy.
After changing the plugin, run `scripts/sync-plugin.ps1` to sync and verify hashes (86 files, 0 mismatches).
</details>

## Quality

```powershell
node p8/P8-R1/test-plan-first.mjs
```

| Suite | Assertions / cases | Covers |
| --- | --- | --- |
| `p8/P8-R1/test-plan-first.mjs` | 10 | deny without narration, allow on retry, allow reads, real event-shape parsing, deny reasoning-only, old-shape compatibility, cross-turn reset, missing-API fallback, malformed-event safety |
| `evals/cases.jsonl` | 15 | behavior and expression cases (run manually or via a session) |

Real-machine verification (Windows 11 / DSH 0.3.0-rc.2) covered: simple chat, read-only task, write task
(denied once → plan stated → success), `dump-config`, plugin install and re-install from a cloned release (as of 0.2.2).

## Repository layout

This repository is both the plugin source and the experiment archive; `package.json` `files` packs only the product.

| Path | Contents | Shipped with the plugin |
| --- | --- | --- |
| `index.js`, `src/`, `cordis.patch.yml`, `package.json`, `icon.svg`, `locale/`, `evals/`, `docs/`, `docs/assets/`, `README.md`, `README.en.md`, `CHANGELOG.md`, `LICENSE` | **Plugin product** | ✅ |
| `p8/` | Experiment archive: evaluation data, profile snapshots, rules and verdicts, `test-plan-first.mjs` | ❌ |
| `cf-eng-phase*`, `persona-migration/`, `orders/`, `tools/`, `scripts/`, `probe-out/`, `reg-cwd/`, `BASELINE.md` | Research material and helper scripts | ❌ |
| `variants/`, `switch-variant.mjs` | Early language variants (experiment use) | packed via `files` (not in its list) |

## Version

Latest version and the full change history: [CHANGELOG.md](./CHANGELOG.md) and
[Releases](https://github.com/greenscallionfish/dsh-GPT-behaviour/releases).

## License

[MIT](./LICENSE)
