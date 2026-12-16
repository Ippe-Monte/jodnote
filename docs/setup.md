# ตั้งค่า JodNote (ฐานข้อมูล, Auth, Storage)

| รายการ | ค่า |
|---|---|
| Neon project | `shy-forest-17509458` ("จดโน๊ท JodNote") |
| Default branch | `br-little-band-bdnstrbs` (main) |
| Auth | Neon Auth, provider `stack`, schema `neon_auth`, ตาราง `users_sync` |
| Storage bucket | `jodnote-photos` (private) |
| DB role ของแอป | `authenticated` (ผ่าน Data API, JWT จาก Stack) และ `jodnote_app` (NOLOGIN สำหรับสคริปต์ฝั่งเซิร์ฟเวอร์) |
| Data API | `https://ep-cool-sky-bd10h6ng.apirest.c-8.us-east-2.aws.neon.tech/neondb/rest/v1` (auth ผ่าน JWKS ของ Stack, schema `public`) |

## ค่าลับ (ห้าม commit)
Neon Auth คืนค่า `pub_client_key`, `secret_server_key` และ `jwks_url` ตอนเปิดใช้งาน
เก็บค่าเหล่านี้ใน environment variable ของเครื่อง/โฮสต์ ไม่เก็บในไฟล์ของ repo:
- `NEON_AUTH_PUB_CLIENT_KEY`
- `NEON_AUTH_SECRET_SERVER_KEY`
- `NEON_AUTH_JWKS_URL`

## ลำดับการติดตั้ง
1. `db/schema.sql`: ตารางและ index
2. `db/rls.sql`: ฟังก์ชันช่วย, role `jodnote_app`, RLS และ policy
3. `db/rpc.sql`: current_user_id ที่อ่าน JWT, ฟังก์ชัน create_organization, use_join_code, decide_join

การให้สิทธิ์: `authenticated` อ่าน/เขียนตารางได้ตาม RLS, `anonymous` ไม่มีสิทธิ์ใดๆ

## การทดสอบ RLS ที่ผ่านแล้ว (2026-12-16)
- สมาชิก admin เห็นรายการของ org ตัวเอง: 1
- ผู้ใช้นอก org: 0
- ไม่มี user id (anonymous): 0
ทดสอบด้วยข้อมูลชั่วคราวและลบออกหลังทดสอบแล้ว

## ที่ยังไม่ได้ทดสอบ
- การเรียก Data API ผ่าน HTTP ด้วย JWT จริง: sandbox ไม่สามารถเข้าถึงโดเมนของ Data API ได้ จึงยังไม่ได้ยืนยันจาก HTTP
- การ login ของผู้ใช้จริงผ่าน Stack
