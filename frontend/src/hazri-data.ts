export type Copy = readonly [string, string]
export type Hazri = number
export type Worker = { name: Copy; initials: string; role: number; rate: number; site?: number; monthly?: boolean; mobile?: string; hazri: Hazri | null; balance: number }

export const business: Copy = ['शर्मा कंस्ट्रक्शन', 'Sharma Construction']
export const sampleDate = '2026-12-21'
export const sites: Copy[] = [['ग्रीन वैली फ़ेज़ 2', 'Green Valley Phase 2'], ['गणेश नगर', 'Ganesh Nagar']]
export const roles: Copy[] = [['मिस्त्री', 'Mistri'], ['मज़दूर', 'Majdoor'], ['बढ़ई', 'Carpenter'], ['पेंटर', 'Painter'], ['हेल्पर', 'Helper'], ['साइट सुपरवाइज़र', 'Site supervisor']]
const first: Worker[] = [
  { name: ['रमेश कुमार', 'Ramesh Kumar'], initials: 'RK', role: 0, rate: 600, hazri: 1, balance: 5600 },
  { name: ['सुरेश यादव', 'Suresh Yadav'], initials: 'SY', role: 1, rate: 500, hazri: 0.5, balance: 2300 },
  { name: ['मोहम्मद इरफ़ान', 'Mohd. Irfan'], initials: 'MI', role: 3, rate: 700, hazri: 1.5, balance: -1200 },
  { name: ['सुनीता देवी', 'Sunita Devi'], initials: 'SD', role: 4, rate: 450, hazri: null, balance: 0 },
  { name: ['पप्पू सिंह', 'Pappu Singh'], initials: 'PS', role: 1, rate: 500, hazri: 1, balance: 3750 },
  { name: ['अनिल वर्मा', 'Anil Verma'], initials: 'AV', role: 5, rate: 18000, monthly: true, hazri: 1, balance: 0 },
]
const names: Copy[] = [
  ['दीपक सिंह', 'Deepak Singh'], ['विजय पाल', 'Vijay Pal'], ['संदीप शर्मा', 'Sandeep Sharma'], ['राजू चौहान', 'Raju Chauhan'],
  ['अजय ठाकुर', 'Ajay Thakur'], ['महेश पटेल', 'Mahesh Patel'], ['रवि कुमार', 'Ravi Kumar'], ['कविता देवी', 'Kavita Devi'],
  ['प्रकाश साहू', 'Prakash Sahu'], ['विनोद प्रजापति', 'Vinod Prajapati'], ['शंकर लाल', 'Shankar Lal'], ['राहुल मिश्रा', 'Rahul Mishra'],
  ['सलीम अंसारी', 'Salim Ansari'], ['नरेश यादव', 'Naresh Yadav'], ['अमित साहू', 'Amit Sahu'], ['कमला बाई', 'Kamla Bai'],
  ['हरीश रावत', 'Harish Rawat'], ['मोहन लाल', 'Mohan Lal'], ['अशोक वर्मा', 'Ashok Verma'], ['मनोज पासवान', 'Manoj Paswan'],
  ['गीता देवी', 'Geeta Devi'], ['जगदीश मीणा', 'Jagdish Meena'], ['करण पाल', 'Karan Pal'], ['फिरोज़ खान', 'Firoz Khan'],
  ['ममता रानी', 'Mamta Rani'], ['राजेश मंडल', 'Rajesh Mandal'], ['चंदन दास', 'Chandan Das'], ['राकेश नागर', 'Rakesh Nagar'],
  ['लक्ष्मी कुमारी', 'Lakshmi Kumari'], ['इमरान शेख', 'Imran Sheikh'], ['बबलू निषाद', 'Bablu Nishad'], ['बसंती देवी', 'Basanti Devi'],
  ['किशन चौहान', 'Kishan Chauhan'], ['गोपाल पाटिल', 'Gopal Patil'],
]
export const staff: Worker[] = [
  ...first,
  ...names.map((name, index): Worker => {
    const role = [1, 4, 0, 1, 2, 3][index % 6]
    return { name, initials: name[1].split(' ').map(word => word[0]).join(''), role, rate: [600, 500, 750, 700, 450][role], hazri: index >= 30 ? null : ([1, 1, 0.5, 1, 1, 0, 1, 2, 1, 1, 1, 1.5][index % 12]), balance: index % 7 === 0 ? -500 : index % 3 === 0 ? 0 : (index % 5 + 1) * 500 }
  }),
  { name: ['रहमान अली', 'Rahman Ali'], initials: 'RA', role: 0, rate: 650, hazri: 1, balance: 650, site: 1 },
  { name: ['प्रताप सिंह', 'Pratap Singh'], initials: 'PS', role: 1, rate: 500, hazri: null, balance: 0, site: 1 },
]

export function homePreviewHazri(variant: string | null) {
  // The completed example has 38 present, 41.5 units and ₹24,600 in daily wages.
  const completedShifts: Record<number, number> = { 0: 2, 2: 2, 4: 0.5, 6: 0, 8: 1.5, 9: 0, 10: 2, 11: 2, 12: 0.5, 15: 0.5, 16: 2, 18: 0.5, 21: 0.5, 22: 2, 24: 0.5, 27: 0.5, 28: 2, 30: 0.5 }
  return staff.map((worker, id) => worker.site || !variant ? worker.hazri : variant === 'unmarked' ? null : completedShifts[id] ?? 1)
}

export function largeCrew(): Worker[] {
  return [...staff, ...Array.from({ length: 160 }, (_, index): Worker => {
    const worker = staff[6 + index % 34]
    const badge = String(index + 41).padStart(3, '0')
    return { ...worker, name: [`${worker.name[0]} · ${badge}`, `${worker.name[1]} · ${badge}`], balance: 0 }
  })]
}

export function sampleHazriHistory(roster: Worker[], home: string | null, variant: string | null) {
  const history: Record<string, (Hazri | null)[]> = {}
  for (let date = 1; date < 21; date++) {
    const key = `2026-12-${String(date).padStart(2, '0')}`
    history[key] = roster.map((_, index) => (index + date) % 17 === 0 ? 0 : (index + date) % 11 === 0 ? 0.5 : (index + date) % 7 === 0 ? 1.5 : 1)
  }
  history[sampleDate] = variant === 'all' ? roster.map(worker => worker.site ? worker.hazri : 1) : variant ? homePreviewHazri('marked').concat(roster.slice(staff.length).map(worker => worker.hazri ?? 1)) : homePreviewHazri(home)
  return history
}

export const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(value)
export const moneyCompact = (value: number) => {
  const abs = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2).replace(/\.00$/, '')} L`
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
}
export const dateCopy = (value: string): Copy => [
  new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)),
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)),
] as Copy
export const dateShortCopy = (value: string): Copy => [
  new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)).replace(/॰/g, ''),
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)),
] as Copy
export const monthFullCopy = (ym: string): Copy => [
  new Intl.DateTimeFormat('hi-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ym}-15T12:00:00Z`)),
  new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ym}-15T12:00:00Z`)),
] as Copy
export const moveDay = (value: string, delta: number) => {
  const day = new Date(`${value}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() + delta)
  return day.toISOString().slice(0, 10)
}
