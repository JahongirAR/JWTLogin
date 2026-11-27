# LoginBackend

Java 17, Spring Boot, Spring Security, JWT va PostgreSQL asosidagi autentifikatsiya backend’i. Foydalanuvchilar PostgreSQL’da saqlanadi, parollar BCrypt bilan xeshlanadi.

## Ishga tushirish

PostgreSQL’da `CREATE DATABASE login_db;` buyrug‘i bilan bazani yarating va PowerShell’da ulanish ma’lumotlari hamda JWT uchun kamida 32 belgili maxfiy kalitni belgilang:

```powershell
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "your-database-password"
$env:JWT_SECRET = "replace-this-with-a-random-secret-at-least-32-chars"
mvn spring-boot:run
```

Ixtiyoriy sozlamalar: `DB_URL` (standart `jdbc:postgresql://localhost:5432/login_db`) va `CORS_ALLOWED_ORIGINS` (vergul bilan ajratilgan originlar; standart `http://localhost:3000`). Jadval Hibernate orqali yaratiladi va yangilanadi (`spring.jpa.hibernate.ddl-auto=update`).

Server: `http://localhost:8080`

## API

- `POST /api/auth/register` — yangi foydalanuvchi yaratish: `{"username":"admin","password":"secure-password"}`. Username 3–50 belgi, parol kamida 8 belgi bo‘lishi kerak.
- `POST /api/auth/login` — login va parolni tekshiradi, JWT qaytaradi: `{"username":"admin","password":"secure-password"}`. Token `HS256` bilan imzolanadi va `sub`, `iss`, `aud`, `jti`, `iat`, `exp` claimlarini o‘z ichiga oladi.
- `GET /api/auth/token-info` — Bearer JWT talab qiladi; imzo, issuer va audience tekshirilgandan keyin algoritm, token turi, claims va qolgan amal qilish vaqtini qaytaradi. Tokenning xom imzosi yoki maxfiy kalit javobga kiritilmaydi.
- `GET /api/dashboard/stats` — `Authorization: Bearer <token>` sarlavhasi bilan himoyalangan endpoint.
- `/api/tasks` — JWT bilan himoyalangan vazifalar API’si: `GET` ro‘yxatni oladi, `POST` `{"title":"Kitob o‘qish"}` bilan vazifa yaratadi, `PATCH /api/tasks/{id}` `{"completed":true}` bilan holatini o‘zgartiradi, `DELETE /api/tasks/{id}` o‘chiradi. Har bir vazifa token egasiga biriktiriladi; sarlavha 1–160 belgi bo‘lishi kerak.

Ro‘yxatdan o‘tgan foydalanuvchining paroli ochiq matnda saqlanmaydi. Ishlab chiqarish muhitida DB schema migratsiyasi va maxfiy kalitlarni boshqarish uchun alohida secret manager’dan foydalaning.

Yangi issuer/audience tekshiruvi sabab avvalgi formatdagi tokenlar qabul qilinmaydi; yangilagandan keyin foydalanuvchilar qayta login qilishi kerak.
