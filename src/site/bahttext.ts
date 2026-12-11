// Thai words for a baht amount on a receipt: 7400 -> "เจ็ดพันสี่ร้อยบาทถ้วน", 12.5 -> "สิบสองบาทห้าสิบสตางค์"
const DIGITS = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า']
const PLACES = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน']

// Reads 0..999,999 ("" for 0). `after` is true when a higher group (millions) came before, so a
// lone 1 in the units is still read "เอ็ด"
function group(n: number, after: boolean): string {
  const s = String(n)
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const d = Number(s[i])
    const place = s.length - 1 - i
    if (d === 0) continue
    if (place === 1 && d === 1) out += 'สิบ'
    else if (place === 1 && d === 2) out += 'ยี่สิบ'
    else if (place === 0 && d === 1 && (s.length > 1 || after)) out += 'เอ็ด'
    else out += DIGITS[d] + PLACES[place]
  }
  return out
}

function readInt(n: number, after = false): string {
  if (n >= 1_000_000)
    return readInt(Math.floor(n / 1_000_000), after) + 'ล้าน' + group(n % 1_000_000, true)
  return group(n, after)
}

export function bahtText(amount: number): string {
  const cents = Math.round(Math.abs(amount) * 100)
  const baht = Math.floor(cents / 100)
  const satang = cents % 100
  if (!baht && !satang) return 'ศูนย์บาทถ้วน'
  return (
    (baht ? readInt(baht) + 'บาท' : '') + (satang ? readInt(satang) + 'สตางค์' : 'ถ้วน')
  )
}
