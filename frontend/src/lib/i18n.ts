/**
 * HazriBook Single-Language i18n Glossary (GL-1 / GL-7)
 * Shows ONE language at a time based on user's HI | EN toggle.
 */
export type Lang = 'hi' | 'en'

export const GLOSSARY = {
  // Navigation
  navHome: ['होम', 'Home'],
  navHazri: ['हाज़री', 'Hazri'],
  navWorkers: ['मज़दूर', 'Workers'],
  navWork: ['काम', 'Work'],
  navPaisa: ['पैसा', 'Paisa'],
  navSettlement: ['हिसाब बंद', 'Settlement'],
  navReports: ['रिपोर्ट', 'Reports'],
  navMore: ['और', 'More'],

  // Sub-tabs
  subDaily: ['दैनिक', 'Daily'],
  subMonth: ['महीना', 'Month'],
  subKaam: ['काम (ठेका)', 'Work'],
  subLedger: ['खाता', 'Ledger'],
  subBaaki: ['बाकी', 'Baaki'],

  // Money & roles (consistent glossary)
  denaHai: ['देना है', 'Dena hai'],
  lenaHai: ['लेना है', 'Lena hai'],
  settled: ['चुकता', 'Settled'],
  advance: ['पेशगी', 'Advance'],
  payment: ['भुगतान', 'Payment'],
  deduction: ['कटौती', 'Deduction'],
  bonus: ['बोनस', 'Bonus'],
  baaki: ['बाकी', 'Balance due'],
  ot: ['ओवरटाइम', 'OT'],
  munshi: ['मुंशी', 'Munshi'],

  // Attendance actions
  markHazri: ['हाज़री लगाएं', 'Mark Hazri'],
  allPresent: ['सब हाज़िर', 'All Present'],
  copyYesterday: ['कल जैसा', 'Copy Yesterday'],
  saveHazri: ['सेव करें', 'Save'],
  undo: ['वापस करें', 'Undo'],
  pendingFirst: ['बाकी पहले', 'Pending first'],
  sortName: ['नाम से', 'By name'],
  moreOpts: ['और', 'More'],

  // Sync / States
  synced: ['सिंक हो गया', 'Synced'],
  waiting: ['बाकी सिंक', 'Pending sync'],
  syncProblem: ['सिंक में दिक्कत', 'Sync problem'],
  offline: ['इंटरनेट नहीं है', 'You’re offline'],
  retry: ['फिर कोशिश करें', 'Retry'],
} as const

export type GlossaryKey = keyof typeof GLOSSARY

export function tr(en: boolean, key: GlossaryKey): string {
  return GLOSSARY[key][en ? 1 : 0]
}
