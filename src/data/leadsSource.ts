/**
 * One verdict about the walk-in leads source, so no two screens can disagree about whether it is alive.
 *
 * The app is asked first. Where it answers but does not report a key, the dashboard's own daily walk-in
 * tab answers for the same window, because that tab is the same app's own aggregate. A source is only
 * called not connected when neither answered, and only called not answering when the app itself failed.
 */
export type LeadsVerdict = 'answering' | 'not_answering' | 'not_connected'

export function leadsVerdict(
  appState: 'loading' | 'ok' | 'not_configured' | 'error',
  walkRows: number,
): LeadsVerdict {
  if (walkRows > 0) return 'answering'
  if (appState === 'ok') return 'answering'
  if (appState === 'loading') return 'answering'
  return appState === 'not_configured' ? 'not_connected' : 'not_answering'
}

/** The sentence a surface shows when the verdict is not "answering", and nothing when it is. */
export function leadsSentence(v: LeadsVerdict): string {
  if (v === 'answering') return ''
  return v === 'not_connected'
    ? 'The walk-in leads app is not connected to this dashboard.'
    : 'The walk-in leads app is not answering right now.'
}
