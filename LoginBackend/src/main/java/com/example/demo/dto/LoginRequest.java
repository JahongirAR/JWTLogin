package com.example.demo.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * LoginRequest - DTO (Data Transfer Object) klassi.
 * Mijozdan (frontend, Postman va h.k.) serverga keladigan login so'rovining
 * ma'lumotlarini (username va password) saqlash uchun ishlatiladi.
 * Odatda controllerda @RequestBody bilan JSON ni shu obyektga aylantirish uchun kerak bo'ladi.
 */
public class LoginRequest {

    // Foydalanuvchi nomi (login). Private - tashqaridan to'g'ridan-to'g'ri o'zgartirib bo'lmaydi (inkapsulyatsiya)
    @NotBlank
    private String username;

    // Foydalanuvchi paroli. Bu ham private, faqat getter/setter orqali ishlatiladi
    @NotBlank
    private String password;

    // Bo'sh konstruktor (default constructor).
    // Spring/Jackson JSON ni obyektga o'girganda aynan shu konstruktordan foydalanadi,
    // keyin setter'lar orqali maydonlarni to'ldiradi. Busiz xato berishi mumkin.
    public LoginRequest() {}

    // Parametrli konstruktor.
    // Obyektni yaratishda username va password ni darhol berish uchun qulay
    // (masalan, testlarda: new LoginRequest("ali", "1234")).
    public LoginRequest(String username, String password) {
        this.username = username;   // parametrdagi qiymatni klass maydoniga yozadi
        this.password = password;
    }

    // Getter - username qiymatini o'qib qaytaradi
    public String getUsername() { return username; }

    // Setter - username qiymatini o'rnatadi (o'zgartiradi)
    public void setUsername(String username) { this.username = username; }

    // Getter - password qiymatini o'qib qaytaradi
    public String getPassword() { return password; }

    // Setter - password qiymatini o'rnatadi
    public void setPassword(String password) { this.password = password; }
}