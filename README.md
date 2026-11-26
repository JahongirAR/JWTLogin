# JWTLogin

JWT asosidagi login va ro'yxatdan o'tish tizimi.

- **LoginBackend**: Spring Boot (Java), JWT autentifikatsiya
- **LoginFrontend**: HTML, CSS, JavaScript

## Backendni ishga tushirish

Backend maxfiy qiymatlarni muhit o'zgaruvchilaridan oladi. Ularni ilovani ishga tushirishdan oldin bering:

| O'zgaruvchi | Tavsif |
|---|---|
| `DB_PASSWORD` | Ma'lumotlar bazasi paroli |
| `JWT_SECRET` | JWT imzolash uchun maxfiy kalit (uzun, tasodifiy matn) |

### IntelliJ IDEA

1. `LoginBackend` papkasini IntelliJ'da oching
2. Yuqoridagi ishga tushirish sozlamasi (`DemoApplication`) yonidagi menyudan **Edit Configurations...** ni tanlang
3. **Environment variables** maydoniga yozing:

   ```
   DB_PASSWORD=parolingiz;JWT_SECRET=uzun_tasodifiy_kalit
   ```

4. **Apply**, so'ng **Run** bosing

### Terminal orqali

Windows (cmd):

```
set DB_PASSWORD=parolingiz
set JWT_SECRET=uzun_tasodifiy_kalit
cd LoginBackend
mvn spring-boot:run
```

Linux / macOS:

```
export DB_PASSWORD=parolingiz
export JWT_SECRET=uzun_tasodifiy_kalit
cd LoginBackend
mvn spring-boot:run
```

## Frontendni ishga tushirish

`LoginFrontend/index.html` faylini brauzerda oching yoki VS Code'da Live Server kengaytmasi bilan ishga tushiring.
