# ตั้งค่า JodNote (ฐานข้อมูล, Auth, Storage)

| รายการ | ค่า |
|---|---|
| Neon project | `shy-forest-17509458` ("จดโน๊ท JodNote") |
| Default branch | `br-little-band-bdnstrbs` (main) |
| Auth | Neon Auth, provider `stack`, schema `neon_auth`, ตาราง `users_sync` |
| Storage bucket | `jodnote-photos` (private) |
| DB role ของแอป | `jodnote_app` (NOLOGIN, ไม่ใช่เจ้าของตาราง จึงถูกบังคับด้วย RLS) |

## ค่าลับ (ห้าม commit)
Neon Auth คืนค่า `pub_client_key`, `secret_server_key` และ `jwks_url` ตอนเปิดใช้งาน
เก็บค่าเหล่านี้ใน environment variable ของเครื่อง/โฮสต์ ไม่เก็บในไฟล์ของ repo:
- `NEON_AUTH_PUB_CLIENT_KEY`
- `NEON_AUTH_SECRET_SERVER_KEY`
- `NEON_AUTH_JWKS_URL`

## ลำดับการติดตั้ง
1. `db/schema.sql`: ตารางและ index
2. `db/rls.sql`: ฟังก์ชันช่วย, role `jodnote_app`, RLS และ policy

## การทดสอบ RLS ที่ผ่านแล้ว (2026-12-16)
- สมาชิก admin เห็นรายการของ org ตัวเอง: 1
- ผู้ใช้นอก org: 0
- ไม่มี user id (anonymous): 0
ทดสอบด้วยข้อมูลชั่วคราวและลบออกหลังทดสอบแล้ว
