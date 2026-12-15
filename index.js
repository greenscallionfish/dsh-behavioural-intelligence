/**
 * DSH Behavioral Intelligence.
 *
 * Registers one global system-prompt section so every agent in the profile keeps
 * the same judgment habits, conversational behavior, expression standard, and
 * adaptive depth, without changing the underlying model or the tool system.
 *
 * The bundle declares no runtime dependencies: a locally linked package resolves
 * imports from its own directory tree, which cannot see the profile's copy of
 * @deepseek-ai/schemastery. Configuration is therefore read defensively here and
 * documented in README.md instead of being declared as a schema.
 */
import { CONSTITUTION } from './src/constitution.js'
import { EPISTEMIC } from './src/epistemic.js'
import { CONVERSATIONAL } from './src/conversational.js'
import { EXPRESSION } from './src/expression.js'
import { ADAPTIVE } from './src/adaptive.js'
import { createPlanFirst } from './src/plan-first.js'

export const name = 'behavioral-intelligence'

/** Without the prompt registry there is nothing to contribute to. */
export const inject = ['systemPrompt']

/** Modules in their fixed reading order. A disabled module contributes nothing. */
const MODULES = [
  { key: 'constitution', text: CONSTITUTION },
  { key: 'epistemic', text: EPISTEMIC },
  { key: 'conversational', text: CONVERSATIONAL },
  { key: 'expression', text: EXPRESSION },
  { key: 'adaptive', text: ADAPTIVE },
]

/** One section keeps a single stable prefix, which is friendlier to prompt caching. */
const SECTION_NAME = 'behavioral-intelligence:guidance'

/** Placed after the deployment persona (0) and before harness-owned policies (500). */
const SECTION_ORDER = 10

/**
 * Normalize the row config: every module defaults to enabled, and unknown or
 * malformed fields are ignored rather than throwing at activation.
 * @param config - the row config from cordis.patch.yml, possibly undefined.
 * @returns the enabled modules and sanitized extra directives.
 */
function readConfig(config) {
  const source = config !== null && typeof config === 'object' ? config : {}
  const rawExtra = Array.isArray(source.extraDirectives) ? source.extraDirectives : []
  return {
    modules: MODULES.filter(module => source[module.key] !== false),
    extraDirectives: rawExtra
      .map(directive => String(directive).trim())
      .filter(directive => directive.length > 0),
  }
}

/**
 * Register the behavioral section for every agent in this profile.
 * @param ctx - the plugin context; the section is disposed with it.
 * @param config - row config from cordis.patch.yml.
 */
export function apply(ctx, config) {
  const { modules, extraDirectives } = readConfig(config)
  const parts = modules.map(module => module.text)

  if (extraDirectives.length > 0) {
    parts.push(['## Additional directives', ...extraDirectives.map(directive => `- ${directive}`)].join('\n'))
  }

  if (parts.length === 0) return

  const text = parts.join('\n\n')

  // interpolate: false keeps user-authored directives containing {{...}} from
  // failing prompt assembly, which treats unknown references as fatal.
  ctx.effect(() => ctx.systemPrompt.section({
    name: SECTION_NAME,
    order: SECTION_ORDER,
    text,
    interpolate: false,
  }))

  // Optional tool-boundary enforcement. Registered through ctx.inject so a
  // profile without the Tools service stays valid instead of throwing.
  const planFirstConfig = config !== null && typeof config === 'object' && config.planFirst
    ? config.planFirst
    : undefined
  if (planFirstConfig && planFirstConfig.enabled !== false) {
    ctx.inject(['tools'], (toolCtx) => {
      const controller = createPlanFirst(toolCtx, planFirstConfig)
      toolCtx.effect(() => () => controller.dispose())
    })
  }
}
