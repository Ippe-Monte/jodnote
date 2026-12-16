# จดโน๊ท (JodNote) by Monte

แอพ PWA สำหรับติดตามคำขอจากการประชุมฝ่ายผลิต (JR) เวอร์ชันปัจจุบัน **V.2.00.00**

- เว็บแอพ: https://ippe-monte.github.io/jodnote/
- ฐานข้อมูล: Neon project `summer-water-61863851` (Postgres + Better Auth + Data API + RLS)
- โครงสร้าง:
  - `index.html`, `app.js`, `styles.css`, `app.css`: แอพหน้าเว็บ (vanilla JS, โหลด `@neon/neon-js` จาก CDN)
  - `db/schema.sql`, `db/rls.sql`, `db/rpc.sql`: สคีมา, นโยบาย RLS, ฟังก์ชัน RPC
  - `mockup/`: Mockup V.1.08.04 ที่อนุมัติแล้ว (อ้างอิงหน้าจอ)
  - `docs/setup.md`: ค่าตั้งค่าโปรเจกต์และขั้นตอนที่ยังไม่ได้ทดสอบ

ค่าลับ (connection string, secret key) ห้ามใส่ใน repo
