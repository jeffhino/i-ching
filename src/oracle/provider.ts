/**
 * Oracle provider — LLM interpretation, strictly prompt-gated.
 * The oracle NEVER runs automatically; it interprets only when the user asks.
 *
 * Decision (2026-07-25): default provider shells out to the local `claude` CLI
 * (zero marginal cost on the existing subscription, no API key to manage).
 * Because the browser can't spawn processes, the CLI provider talks to a tiny
 * local sidecar (next milestone: `server/oracle.mjs`, run alongside vite dev).
 * An Anthropic-API provider can drop in behind the same interface later.
 */
export interface OracleRequest {
  /** King Wen number of the cast hexagram */
  kw: number
  /** 1-indexed moving lines, if any */
  movingLines: number[]
  /** King Wen number of the transformed hexagram, if lines move */
  transformedKw?: number
  /** the user's actual question — required; no question, no oracle */
  question: string
}

export interface OracleProvider {
  readonly id: string
  interpret(req: OracleRequest): Promise<string>
}

export class NotWiredProvider implements OracleProvider {
  readonly id = 'not-wired'
  async interpret(): Promise<string> {
    throw new Error('Oracle provider not wired yet — see src/oracle/provider.ts')
  }
}

export const oracle: OracleProvider = new NotWiredProvider()
