// Health questions for the online guest form. Plain yes/no screening written for this shop (not a
// copy of any agency's form); any "yes" flags the guest for staff, who may ask for a doctor's note.
export const HEALTH_KEYS = [
  'heart',
  'lungs',
  'faint',
  'surgery',
  'pregnant',
  'ears',
  'meds',
  'dcs',
] as const
export type HealthKey = (typeof HEALTH_KEYS)[number]

export const HEALTH_Q: Record<'th' | 'en', Record<HealthKey, string>> = {
  th: {
    heart: 'มีโรคหัวใจ หรือความดันโลหิตสูง',
    lungs: 'มีโรคหอบหืด หรือโรคเกี่ยวกับปอด',
    faint: 'เคยมีอาการชัก หมดสติ หรือเป็นลมบ่อย',
    surgery: 'ผ่าตัดหรือบาดเจ็บรุนแรงในช่วง 12 เดือนที่ผ่านมา',
    pregnant: 'ตั้งครรภ์ หรืออาจตั้งครรภ์',
    ears: 'มีปัญหาหู ไซนัส หรือปรับความดันหูไม่ได้',
    meds: 'ใช้ยาเป็นประจำ (นอกจากยาคุมกำเนิด)',
    dcs: 'เคยมีอาการเจ็บป่วยจากการดำน้ำ (เช่น น้ำหนีบ/DCS)',
  },
  en: {
    heart: 'Heart disease or high blood pressure',
    lungs: 'Asthma or a lung condition',
    faint: 'Seizures, blackouts or frequent fainting',
    surgery: 'Surgery or a serious injury in the last 12 months',
    pregnant: 'Pregnant, or could be pregnant',
    ears: 'Ear or sinus problems, or trouble equalising',
    meds: 'Take regular medication (other than birth control)',
    dcs: 'Ever had a diving illness (e.g. decompression sickness)',
  },
}

export const SUIT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const
export const CERT_LEVELS = ['none', 'ow', 'aow', 'rescue', 'dm'] as const
