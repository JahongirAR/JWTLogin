# JWTLogin

JWT asosidagi login, ro‘yxatdan o‘tish va shaxsiy vazifalar loyihasi.

- **LoginBackend** — Java 17, Spring Boot, Spring Security, RS256 JWT va PostgreSQL.
- **LoginFrontend** — oddiy HTML, CSS va JavaScript.

## Ishga tushirish

1. PostgreSQL’da `login_db` bazasi borligini tekshiring. JWT kalit fayllari yo‘q bo‘lsa, `LoginBackend` papkasida bir marta yarating:

   ```powershell
   cd .\LoginBackend
   java .\tools\GenerateJwtKeyPair.java
   ```

   `jwt-private.pem` maxfiy kalitni hech kimga yubormang. Kalitlar allaqachon mavjud bo‘lsa, generatorni qayta ishga tushirmang.

2. PostgreSQL login ma’lumotlarini kiriting va backendni ishga tushiring:

   ```powershell
   $env:DB_USERNAME = "postgres"
   $env:DB_PASSWORD = "PostgreSQL_parolingiz"
   mvn spring-boot:run
   ```

   Agar `mvn` buyrug‘i topilmasa, IntelliJ IDEA orqali Maven loyihasini ochib `LoginBackend` konfiguratsiyasidagi `DemoApplication`ni ishga tushiring yoki IDE ichidagi Maven’dan `spring-boot:run` bajaring. Backend `http://localhost:8080` manzilida ishlaydi.

3. Boshqa terminalda frontend serverini ishga tushiring:

   ```powershell
   cd .\LoginFrontend
   python -m http.server 3000
   ```

4. Brauzerda `http://localhost:3000` ni oching, ro‘yxatdan o‘ting va tizimga kiring. `index.html` faylini bevosita ochmang; backendning standart CORS sozlamasi frontend server manzilini kutadi.

Qo‘shimcha sozlamalar va API tavsifi uchun `LoginBackend/README.md` hamda `LoginFrontend/README.md` fayllariga qarang.
