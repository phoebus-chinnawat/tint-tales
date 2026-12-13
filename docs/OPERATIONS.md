# Release และการดูแล

## 1.0.0

รุ่นแรกมีสองโหมด ผู้เล่นและผู้ชม แชตอีโมจิ เพลงและเอฟเฟกต์ กระดาน 96 สี ผลชนะร่วมและเล่นใหม่ Git เก็บ source กับ package-lock แยกจาก dist ใช้ SemVer และเก็บ tag ของรุ่นที่ทดสอบแล้ว CI ใน .github/workflows/check.yml ติดตั้งและรัน unit, build, E2E ในเครื่อง runner เมื่อ push หรือเปิด PR บน GitHub เมื่อ push ไป main และตรวจผ่าน จะเผยแพร่ dist ไปยัง [GitHub Pages](https://phoebus-chinnawat.github.io/tint-tales/) อัตโนมัติ

## การปล่อย

1. ใช้ Node 24 รัน npm ci และชุด QA บน commit ที่จะออก ตรวจผลก่อนสร้าง tag
2. ปกติไม่ต้องตั้งค่า ใช้ PeerJS Cloud หากใช้ PeerServer เองให้ตั้ง VITE_PEER_HOST เป็น hostname และ VITE_PEER_PORT เป็นพอร์ตภายนอก เช่น 443 ก่อน build ให้ reverse proxy รองรับ HTTPS และ WebSocket ไปยัง /peerjs ของ npm run signal ที่พอร์ต 9000 ห้ามใส่ secret ในตัวแปร VITE_
3. สำหรับ GitHub Pages ใช้ `npm run build -- --base /tint-tales/` ตาม workflow สำหรับโฮสต์อื่นที่ root รัน npm run build นำ dist ทั้งชุดไปยัง static HTTPS ที่ root ของโดเมนเดียวกัน อัปโหลด assets ก่อน index.html ให้หน้า HTML ตรวจเวอร์ชันใหม่ทุกครั้ง เก็บ dist เดิมเพื่อย้อนกลับ
4. ตรวจ staging ตาม QA รวมถึงการเข้าจากลิงก์จริงและการปิดห้อง หลีกเลี่ยงปล่อยระหว่างเกม หากเปลี่ยนรูปแบบ packet ให้เปลี่ยน prefix tint-v1- เพื่อแยกรุ่น

## ปฏิบัติการ

หากเข้าไม่ได้ ตรวจรหัส ห้องยังเปิด เวอร์ชันเว็บ และ WebSocket ของ signaling หากจับคู่ได้แต่ DataChannel ไม่เปิด ลองต่างเครือข่ายและประเมิน TURN สำหรับเครือข่ายจำกัด รุ่นนี้ไม่มี TURN ที่โครงการดูแลเอง หากเจ้าของปิดแท็บให้สร้างห้องใหม่ ไม่มี backup คะแนน

ก่อนเปิดสาธารณะให้ติดตามอัตราเข้าห้องสำเร็จ เวลาจับคู่ และการหลุดโดยไม่บันทึกคำใบ้หรือชื่อ รุ่นนี้ยังไม่มีระบบ telemetry ถ้า release ใหม่ใช้งานไม่ได้ สลับกลับ dist รุ่นก่อนทั้งชุดหรือ build จาก tag ก่อนหน้าใน checkout แยก ทดสอบเข้าห้องสองคนอีกครั้ง แจ้งกลุ่มผู้เล่นให้เปิดหน้าใหม่พร้อมกันเมื่อจบเกม ตรวจ dependency และช่องโหว่เป็นระยะ อัปเดต lockfile พร้อมผลทดสอบ
