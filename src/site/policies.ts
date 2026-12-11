// Starting texts for the privacy and terms pages, shown until the shop writes its own in the
// backoffice. Templates only: the shop should have them checked before going live.
// Format: a blank line starts a paragraph, "## " starts a heading, "- " a bullet.
export const POLICY_SLUGS = ['privacy', 'terms', 'cancellation'] as const
export type PolicySlug = (typeof POLICY_SLUGS)[number]

export const DEFAULT_POLICY: Record<'th' | 'en', Record<'privacy' | 'terms', string>> = {
  th: {
    privacy: `ร้าน {shop} ("ร้าน") ให้ความสำคัญกับข้อมูลส่วนบุคคลของลูกค้า และปฏิบัติตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)

## ข้อมูลที่เราเก็บ
- ชื่อ เบอร์โทร อีเมล และ LINE ID ที่ลูกค้ากรอกตอนจองหรือสั่งซื้อ
- ข้อมูลผู้เดินทาง เช่น ระดับบัตรดำน้ำ ไซซ์อุปกรณ์ และคำตอบแบบสอบถามสุขภาพ
- ที่อยู่จัดส่งสินค้า (กรณีสั่งซื้ออุปกรณ์)
- ข้อมูลการชำระเงิน ร้านไม่เก็บเลขบัตรเครดิต การชำระด้วยบัตรดำเนินการโดยผู้ให้บริการรับชำระเงิน
- คุกกี้และข้อมูลการใช้งานเว็บไซต์ เมื่อได้รับความยินยอม

## วัตถุประสงค์
- ยืนยันการจอง ติดต่อ และให้บริการทริป คอร์ส และการจัดส่งสินค้า
- ดูแลความปลอดภัยในการดำน้ำ (ข้อมูลสุขภาพใช้เพื่อการนี้เท่านั้น)
- ออกเอกสารการเงินและปฏิบัติตามกฎหมาย
- ปรับปรุงเว็บไซต์และแจ้งโปรโมชัน เมื่อได้รับความยินยอม

## การเปิดเผยข้อมูล
ร้านจะไม่ขายข้อมูลของลูกค้า และเปิดเผยเท่าที่จำเป็นต่อผู้ให้บริการที่เกี่ยวข้อง เช่น ผู้ให้บริการรับชำระเงิน บริษัทขนส่ง เรือ หรือหน่วยงานที่กฎหมายกำหนด

## ระยะเวลาเก็บข้อมูล
เก็บเท่าที่จำเป็นตามวัตถุประสงค์ และตามที่กฎหมายกำหนด ข้อมูลสุขภาพจะถูกลบเมื่อพ้นความจำเป็น

## สิทธิของเจ้าของข้อมูล
ลูกค้ามีสิทธิขอเข้าถึง แก้ไข ลบ ระงับการใช้ หรือถอนความยินยอม ติดต่อร้านได้ตามช่องทางด้านล่าง

## ติดต่อ
{contact}`,
    terms: `เงื่อนไขนี้ใช้กับการใช้งานเว็บไซต์ การจองทริปและคอร์ส และการสั่งซื้อสินค้ากับร้าน {shop}

## การจองและการชำระเงิน
- การจองจะสมบูรณ์เมื่อชำระเงินเต็มจำนวนแล้ว ระบบกันที่นั่งไว้ให้ระหว่างชำระเงินตามเวลาที่กำหนด
- ราคาที่แสดงเป็นเงินบาท ส่วนลดจากโค้ดใช้ได้ตามเงื่อนไขของแต่ละโค้ด
- การยกเลิกและคืนเงินเป็นไปตามนโยบายการยกเลิกของร้าน

## ความปลอดภัยในการดำน้ำ
- ผู้เดินทางต้องให้ข้อมูลสุขภาพตามความจริง ร้านอาจขอใบรับรองแพทย์ หรือปฏิเสธการลงน้ำเพื่อความปลอดภัย
- ผู้เดินทางต้องปฏิบัติตามคำแนะนำของครูสอนดำน้ำและไกด์
- ร้านอาจเปลี่ยนจุดดำน้ำ เลื่อน หรือยกเลิกทริปเมื่อสภาพอากาศหรือทะเลไม่ปลอดภัย

## การสั่งซื้อสินค้า
- สินค้าจะจัดส่งหรือให้รับที่ร้านหลังชำระเงิน ค่าจัดส่งเป็นไปตามที่แสดงตอนสั่งซื้อ
- กรุณาตรวจสอบสินค้าเมื่อได้รับ หากพบปัญหาติดต่อร้านโดยเร็ว

## ทรัพย์สินทางปัญญา
ข้อความ รูปภาพ และโลโก้บนเว็บไซต์เป็นของร้าน ห้ามนำไปใช้โดยไม่ได้รับอนุญาต

## ติดต่อ
{contact}`,
  },
  en: {
    privacy: `{shop} ("the shop") respects your privacy and follows Thailand's Personal Data Protection Act B.E. 2562 (PDPA).

## What we collect
- Name, phone, email and LINE ID you enter when booking or ordering
- Guest details such as certification level, gear sizes and health answers
- Delivery address (for gear orders)
- Payment details: the shop never stores card numbers; card payments are handled by the payment provider
- Cookies and website usage data, with your consent

## Why we use it
- To confirm bookings, contact you, and run trips, courses and deliveries
- For dive safety (health answers are used for this only)
- For accounting and legal duties
- To improve the website and send offers, with your consent

## Sharing
We never sell your data. We share only what is needed with providers involved, such as the payment provider, couriers, boats, or authorities where the law requires.

## How long we keep it
Only as long as needed for these purposes or required by law. Health answers are deleted once no longer needed.

## Your rights
You may ask to access, correct, delete or restrict your data, or withdraw consent. Contact us below.

## Contact
{contact}`,
    terms: `These terms apply to using this website, booking trips and courses, and buying gear from {shop}.

## Bookings and payment
- A booking is confirmed once paid in full. Seats are held for a set time while you pay.
- Prices are in Thai baht. Discount codes follow each code's conditions.
- Cancellations and refunds follow the shop's cancellation policy.

## Dive safety
- Guests must answer the health questions truthfully. The shop may ask for a doctor's note or decline a dive for safety.
- Guests must follow the instructors' and guides' directions.
- The shop may change dive sites, postpone or cancel trips when weather or sea conditions are unsafe.

## Gear orders
- Items are shipped or ready for pickup after payment. Shipping fees are shown at checkout.
- Please check items on arrival and contact us quickly about any problem.

## Intellectual property
Text, photos and logos on this website belong to the shop and may not be used without permission.

## Contact
{contact}`,
  },
}
