# LoginBackend

Java 17, Spring Boot, Spring Security, JWT va PostgreSQL asosidagi autentifikatsiya backend’i. Foydalanuvchilar PostgreSQL’da saqlanadi, parollar BCrypt bilan xeshlanadi.

## Ishga tushirish

PostgreSQL’da `CREATE DATABASE login_db;` buyrug‘i bilan bazani yarating. JWT uchun RSA kalit juftini loyiha papkasida bir marta yarating:

```powershell
java .\tools\GenerateJwtKeyPair.java
```

Bu buyruq `jwt-private.pem` va `jwt-public.pem` fayllarini yaratadi. Private key serverda qoladi va Git’dan chiqarib tashlangan; public key’ni sherigingizga berish mumkin. Keyin ilovani ishga tushiring:

```powershell
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "your-database-password"
mvn spring-boot:run
```

Ixtiyoriy sozlamalar: `DB_URL` (standart `jdbc:postgresql://localhost:5432/login_db`), `JWT_PRIVATE_KEY_LOCATION`, `JWT_PUBLIC_KEY_LOCATION` (kalit fayllari boshqa joyda bo‘lsa `file:` bilan yo‘l bering) va `CORS_ALLOWED_ORIGINS` (vergul bilan ajratilgan originlar; standart `http://localhost:3000,http://127.0.0.1:3000`). Jadval Hibernate orqali yaratiladi va yangilanadi (`spring.jpa.hibernate.ddl-auto=update`).

Server: `http://localhost:8080`

## API

- `POST /api/auth/register` — yangi foydalanuvchi yaratish: `{"username":"admin","password":"secure-password"}`. Username 3–50 belgi, parol kamida 8 belgi bo‘lishi kerak.
- `POST /api/auth/login` — login va parolni tekshiradi, JWT qaytaradi: `{"username":"admin","password":"secure-password"}`. Token serverdagi RSA private key bilan `RS256` orqali imzolanadi va `sub`, `iss`, `aud`, `jti`, `iat`, `exp` claimlarini o‘z ichiga oladi.
- `GET /api/auth/public-key` — JWT imzosini tekshirish uchun RSA public key’ni PEM ko‘rinishida qaytaradi. Mijoz tokenni shu public key bilan tekshirishi mumkin; ishlab chiqarish muhitida kalitni HTTPS orqali oling.
- `GET /api/auth/token-info` — Bearer JWT talab qiladi; imzo, issuer va audience tekshirilgandan keyin algoritm, token turi, claims va qolgan amal qilish vaqtini qaytaradi. Tokenning xom imzosi yoki maxfiy kalit javobga kiritilmaydi.
- `GET /api/dashboard/stats` — `Authorization: Bearer <token>` sarlavhasi bilan himoyalangan endpoint.
- `/api/tasks` — JWT bilan himoyalangan vazifalar API’si: `GET` ro‘yxatni oladi, `POST` `{"title":"Kitob o‘qish"}` bilan vazifa yaratadi, `PATCH /api/tasks/{id}` `{"completed":true}` bilan holatini o‘zgartiradi, `DELETE /api/tasks/{id}` o‘chiradi. Har bir vazifa token egasiga biriktiriladi; sarlavha 1–160 belgi bo‘lishi kerak.

Ro‘yxatdan o‘tgan foydalanuvchining paroli ochiq matnda saqlanmaydi. Ishlab chiqarish muhitida DB schema migratsiyasi va maxfiy kalitlarni boshqarish uchun alohida secret manager’dan foydalaning.

HS256’dan RS256’ga o‘tgandan keyin avvalgi tokenlar qabul qilinmaydi; foydalanuvchilar qayta login qilishi kerak. Private key’ni hech kimga bermang va `jwt-private.pem` faylini commit qilmang; `jwt-public.pem` maxfiy emas.
