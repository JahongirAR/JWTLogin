package com.example.demo.dto;

/**
 * LoginResponse - DTO (Data Transfer Object) klassi.
 * LoginRequest ning teskarisi: server login so'roviga javob qaytarayotganda
 * mijozga (frontend, Postman va h.k.) yuboriladigan ma'lumotlarni saqlaydi.
 * Controller bu obyektni qaytarsa, Spring uni avtomatik JSON ga aylantiradi.
 */
public class LoginResponse {

    // Autentifikatsiyadan o'tgan foydalanuvchiga beriladigan token (odatda JWT).
    // Mijoz keyingi so'rovlarda shu tokenni yuborib, o'zini tanishtiradi
    private String token;

    // Javob haqida matnli xabar (masalan: "Muvaffaqiyatli kirdingiz" yoki "Login yoki parol xato")
    private String message;

    // Parametrli konstruktor.
    // Javob obyektini yaratishda token va message ni bir yo'la berish uchun ishlatiladi,
    // masalan: new LoginResponse("eyJhbGci...", "Muvaffaqiyatli kirdingiz")
    public LoginResponse(String token, String message) {
        this.token = token;       // parametrdagi qiymatni klass maydoniga yozadi
        this.message = message;
    }

    // Getter - token qiymatini qaytaradi.
    // Jackson JSON yasayotganda aynan shu getter orqali maydonni o'qiydi
    public String getToken() { return token; }

    // Getter - message qiymatini qaytaradi
    public String getMessage() { return message; }
}