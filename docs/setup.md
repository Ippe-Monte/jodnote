# ตั้งค่า JodNote (ฐานข้อมูล, Auth, Storage)

| รายการ | ค่า |
|---|---|
| Neon project | `summer-water-61863851` ("จดโน๊ท JodNote"), region aws-us-east-2 |
| Default branch | `br-wild-darkness-bd6by78o` (main) |
| Auth | Neon Auth (Better Auth), provider `better_auth` |
| Auth base URL | `https://ep-floral-water-bdtquyrw.neonauth.c-8.us-east-2.aws.neon.tech/neondb/auth` |
| Data API | `https://ep-floral-water-bdtquyrw.apirest.c-8.us-east-2.aws.neon.tech/neondb/rest/v1` |
| Google sign-in | provider `google` (shared) เปิดอยู่แล้ว |
| Storage bucket | `jodnote-photos` (private) สร้างแล้ว แต่ยังไม่ได้ต่อกับแอพ |
| Front end | `index.html` + `app.js` + `styles.css` + `app.css`, โหลด `@neon/neon-js@0.10.3` จาก CDN ผ่าน import map |

URL ทั้งหมดเป็นค่าสาธารณะ ไม่ใช่ความลับ แอพไม่ต้องใช้ API key ฝั่งเบราว์เซอร์
ค่าลับของโปรเจกต์ (connection string, secret key) ห้าม commit ลง repo

## ลำดับการติดตั้งฐานข้อมูล
1. `db/schema.sql`: ตารางและ index
2. `db/rls.sql`: ฟังก์ชันช่วย, role `jodnote_app`, RLS และ policy
3. `db/rpc.sql`: current_user_id (อ่าน `sub` จาก JWT), ensure_profile, create_organization, use_join_code, decide_join

การให้สิทธิ์: `authenticated` อ่าน/เขียนตารางได้ตาม RLS, `anonymous` ไม่มีสิทธิ์ใดๆ

## การเปลี่ยนแปลงสิทธิ์ล่าสุด (2026-12-16)
- `org_members`: เปลี่ยนบทบาทและนำสมาชิกออกได้เฉพาะหัวหน้าทีม (เดิมผู้ที่มีสิทธิ์ "จัดการสมาชิก" ทำได้ ซึ่งทำให้ยกระดับตัวเองเป็นหัวหน้าได้)
- `profiles`: หัวหน้าทีมเห็นชื่อของผู้ที่ขอเข้าร่วมทีมตัวเอง เพื่อแสดงในหน้าอนุมัติ

## การทดสอบ
- RLS ที่โปรเจกต์เดิม `shy-forest-17509458`: สมาชิก admin เห็น 1 แถว, คนนอก org 0, anonymous 0 (ลบข้อมูลทดสอบแล้ว)
- แอพทดสอบใน Chromium 360px กับ stub ของ SDK (จำลองตารางในหน่วยความจำ): เข้าสู่ระบบ, สร้างทีม, สร้าง/อัปเดตรายการ, ค้นหา, ทุกหน้าไม่มี overflow แนวนอน, ไม่มี JS error

## ที่ยังไม่ได้ทดสอบ (ต้องทดสอบจริง)
- การเรียก Data API ด้วย JWT จริงและ CORS จาก GitHub Pages: sandbox เข้าถึง Neon ไม่ได้
- การล็อกอินอีเมลและ Google จริง: ต้องเพิ่ม `https://ippe-monte.github.io` เป็น trusted domain ของ Neon Auth
- รูปภาพ: SDK ไม่มี API อัปโหลดไฟล์ จึงยังไม่ทำในรอบนี้
