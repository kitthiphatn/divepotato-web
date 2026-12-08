# ขอบัญชีทดสอบ KGP (Kasikorn Global Payment)

> **English summary:** onboarding pack for KGP test accounts (December 2026). `Dive Potato.xlsx` is
> KGP's merchant form with our technical fields already filled (domain, auto settlement, no IP
> lock, reference number check, ThaiQR notify URL `https://divepotato.com/webhooks/kgp`). The shop
> fills the company, tax ID, business and user fields, then we reply on KGP's email thread with the
> form and the Omise invite email. The UAT result form comes later, after the integration is built.

KGP ส่งเอกสารมาทางอีเมล "[External] - Payment Gateway Integration for Dive Potato" (8 ธ.ค. 2026)
มีระบบรับเงิน 2 ตัว

| ระบบ | ใช้กับ | เอกสาร |
| --- | --- | --- |
| **KPN** (API ของ Omise) | บัตรเครดิต, ผ่อน, TrueMoney, ShopeePay, LINE Pay, WeChat | docs.omise.co (เว็บเชื่อม Omise ไว้แล้ว) |
| **PGW** | Thai QR (พร้อมเพย์) | KGP-PGW [QR] API Specification v1.3 (ไฟล์แนบในอีเมล) |

## ขั้นที่ 1: ส่งให้ลูกค้ากรอก

ส่งไฟล์ **`Dive Potato.xlsx`** ในโฟลเดอร์นี้ให้ร้าน (คุณศิราภรณ์) ส่วนเทคนิคเรากรอกไว้แล้ว ร้านกรอกเฉพาะช่องต่อไปนี้

| ชีต | ช่องที่ร้านต้องกรอก |
| --- | --- |
| Merchant Info | ทุกช่องที่มี `*` : เลขทะเบียนบริษัท (Company ID), ชื่อบริษัทไทย/อังกฤษ, ชื่อร้านภาษาไทย, ชื่อ-นามสกุลผู้ติดต่อ, อีเมล, เบอร์ที่ทำงาน, ที่อยู่ไทย/อังกฤษ, แขวง/เขต/จังหวัด/รหัสไปรษณีย์ (ชื่อร้านอังกฤษกับโดเมนเรากรอกให้แล้ว แก้ได้) |
| Merchant Configuration | ข้อ 3 ประเภทธุรกิจ, ข้อ 4 วงเงินต่อรายการ/วัน/เดือน (ไม่จำกัดก็ปล่อยไว้), ข้อ 6 คืนเงินแล้วคืนค่าธรรมเนียม MDR ด้วยหรือไม่ |
| QR | เลขผู้เสียภาษี (Citizen/Tax ID) และประเภทธุรกิจย่อย |
| User | คนที่จะเข้าดูหลังบ้าน KGP อย่างน้อย 1 คน: ชื่อไทย, ชื่ออังกฤษ, อีเมล, ตำแหน่ง, เบอร์มือถือ |

และขอจากร้านเพิ่ม 2 อย่าง
1. **อีเมลสำหรับรับคำเชิญเข้า Omise** (ควรเป็นอีเมลบริษัทที่จะใช้ตอนขึ้นจริงด้วย)
2. **จะเปิดช่องทางไหน** : Thai QR, บัตรเครดิต, ผ่อน, TrueMoney, ShopeePay, LINE Pay, WeChat
   (แนะนำเริ่มที่ Thai QR + บัตรเครดิต ช่องทางที่ไม่เปิดข้ามเคสทดสอบได้)

### ข้อความส่งลูกค้า (คัดลอกไปวางใน LINE หรืออีเมล)

```
สวัสดีครับคุณศิราภรณ์

KGP (กสิกร) ส่งแบบฟอร์มขอเปิดบัญชีทดสอบระบบรับเงินมาแล้วครับ ผมกรอกส่วนเทคนิคให้แล้ว
รบกวนกรอกส่วนข้อมูลบริษัทในไฟล์แนบ "Dive Potato.xlsx" ครับ

1. ชีต Merchant Info: ช่องที่มีเครื่องหมาย * (ข้อมูลบริษัท ผู้ติดต่อ ที่อยู่)
2. ชีต Merchant Configuration: ข้อ 3 ประเภทธุรกิจ, ข้อ 4 วงเงิน (ถ้าไม่จำกัดปล่อยไว้ได้),
   ข้อ 6 Refund Option (เวลาคืนเงินลูกค้า ให้คืนค่าธรรมเนียมด้วยหรือไม่)
3. ชีต QR: เลขผู้เสียภาษี และประเภทธุรกิจย่อย
4. ชีต User: ผู้ใช้หลังบ้าน KGP อย่างน้อย 1 คน

ขอเพิ่มอีก 2 อย่างครับ
- อีเมลบริษัทสำหรับรับคำเชิญเข้าระบบ Omise (ใช้ต่อตอนเปิดจริง)
- ต้องการเปิดรับเงินช่องทางไหนบ้าง: Thai QR, บัตรเครดิต, ผ่อน, TrueMoney, ShopeePay, LINE Pay, WeChat
  (ผมแนะนำ Thai QR + บัตรเครดิตก่อนครับ)

ได้ไฟล์คืนแล้วผมจะส่งต่อให้ KGP เลยครับ ขอบคุณครับ
```

## ขั้นที่ 2: ตอบอีเมล KGP

เมื่อร้านส่งไฟล์คืน ให้ **Reply all** ในเธรดอีเมลเดิมของ KGP (จากบัญชี cleanandcarecomputer@gmail.com)
แนบไฟล์ `Dive Potato.xlsx` ที่กรอกครบ แล้วใส่ข้อความนี้ (แก้ช่องใน `[ ]`)

```
Dear Khun Champ and KGP Team,

Thank you for the specifications. Please find attached the completed "Dive Potato" form
for setting up the UAT environment.

- Source of funds: [Thai QR (PGW), Credit Card (KPN)]
- Omise account invitation email: [email]
- ThaiQR Notify URL (UAT): https://divepotato.com/webhooks/kgp
- Card payments will use Omise.js for tokenization (no card data on our server).

We will send the UAT result form with request/response logs once testing is complete.

Best regards,
[name]
Clean and Care Computer, on behalf of Dive Potato
```

## ที่เรากรอกไว้ให้ในไฟล์ (Merchant Configuration)

| ข้อ | ค่า | เหตุผล |
| --- | --- | --- |
| 2. Payment Method | Thai QR | ฟอร์มนี้เป็นของ PGW (QR) ส่วนบัตรใช้ KPN/Omise ซึ่งเปิดผ่านคำเชิญอีเมล |
| 5. Merchant Settlement | AUTO | PGW รองรับโอนเงินเข้าบัญชีอัตโนมัติอย่างเดียว |
| 7. Remember Card | ไม่เปิด | เว็บไม่เก็บบัตรลูกค้า |
| 8. Extra functions | ไม่เปิด | ยังไม่ได้ใช้ |
| 9. Config IP | No | เซิร์ฟเวอร์อาจเปลี่ยน IP ได้ เราเรียก API ด้วย secret key อยู่แล้ว |
| 10. Validate Reference Number | Enable | กันการสร้างรายการซ้ำด้วยเลขอ้างอิงเดิม |
| 12. ThaiQr Notify URL | `https://divepotato.com/webhooks/kgp` | ปลายทาง webhook ที่จะทำในเว็บ (ยังไม่ได้เขียน) |

## ขั้นถัดไป (หลังได้ key ทดสอบ)

1. เขียน adapter `kgp` สำหรับ Thai QR (`POST /api/v2/qr` ที่ `openapi-uat.kgppayments.com`) และ route
   `/webhooks/kgp` ที่ตรวจ checksum SHA-256 (charge_id + amount ทศนิยม 4 ตำแหน่ง + currency + status +
   transaction_state + secret key) แล้วอ่านสถานะกลับจาก KGP ก่อนยืนยัน
2. ใส่ Omise test key ของบัญชี KGP ใน `.env` (โค้ด Omise มีอยู่แล้ว)
3. รันเคสในไฟล์ `Dive Potato_UAT_Result_Form_20261208.xlsx` (อยู่ในอีเมล) เก็บ log request/response ส่ง KGP
4. KGP เซ็นผ่าน UAT แล้วเปิด live key ให้
