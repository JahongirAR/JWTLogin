# LoginFrontend

Oddiy HTML/CSS/JavaScript frontend. [LoginBackend](https://github.com/JahongirAR/JWTLogin/tree/main/LoginBackend) API’si bilan ishlaydi.

## Ishga tushirish

1. Backendni PostgreSQL va loyiha ildizidagi `jwt-private.pem` hamda `jwt-public.pem` kalitlari bilan `http://localhost:8080` da ishga tushiring. PostgreSQL paroli kerak bo‘lsa `DB_PASSWORD` ni sozlang. Backendning `README.md` faylida to‘liq ko‘rsatmalar bor.
2. Frontend papkasida serverni ishga tushiring:

   ```powershell
   python -m http.server 3000
   ```

3. Brauzerda `http://localhost:3000` ni oching, login ekranidagi **Ro‘yxatdan o‘tish** orqali hisob yarating, so‘ng login qiling.

Backendda oldindan yaratilgan `admin` hisobi yo‘q. Ro‘yxatdan o‘tishda username 3–50, parol 8–72 belgidan iborat bo‘lishi kerak. Vazifalar JWT bilan himoyalangan `/api/tasks` API orqali backend/PostgreSQL’da saqlanadi va hisob bo‘yicha ajratiladi. Backendning standart CORS origin’lari `http://localhost:3000` va `http://127.0.0.1:3000`; boshqa host yoki portdan ochsangiz, backenddagi `CORS_ALLOWED_ORIGINS` qiymatini frontend origin’iga moslang.

Kabinetdagi **JWT sessiya ma’lumotlari** bo‘limi `sub`, `iss`, `aud`, `jti`, `iat` va `exp` claimlarini ko‘rsatadi. Imzo haqiqiyligi frontendda taxmin qilinmaydi — `/api/auth/token-info` uni backendda tekshiradi. JWT payload’i shifrlanmagan; maxfiy ma’lumotni unga joylamang va tokenni hech kimga yubormang.

Backend manzili `app.js` boshidagi `API_URL` qiymatida.
