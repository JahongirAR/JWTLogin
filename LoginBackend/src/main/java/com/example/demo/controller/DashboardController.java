package com.example.demo.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

/**
 * DashboardController - himoyalangan (faqat login qilgan foydalanuvchilar uchun) endpoint.
 * Foydalanuvchiga dashboard statistikasini qaytaradi.
 */

// @RestController - javoblar HTML emas, JSON ko'rinishida qaytariladi
@RestController

// Bu controllerdagi barcha endpointlar "/api/dashboard" bilan boshlanadi
@RequestMapping("/api/dashboard")
public class DashboardController {

    // GET /api/dashboard/stats manziliga kelgan so'rovlarni shu metod qabul qiladi.
    // Authentication authentication - Spring Security o'zi shu parametrni to'ldirib beradi:
    // unda hozir tizimga kirgan foydalanuvchi haqidagi ma'lumot bor.
    // Bu yerga so'rov faqat JWT token to'g'ri bo'lgandagina yetib keladi
    // (tokenni tekshirish odatda alohida JWT filterda bajariladi)
    @GetMapping("/stats")
    public ResponseEntity<?> getStats(Authentication authentication) {

        // Javobni kalit-qiymat (key-value) ko'rinishida yig'ish uchun Map yaratamiz.
        // Jackson uni avtomatik JSON obyektiga aylantiradi
        Map<String, Object> stats = new HashMap<>();

        // Tizimga kirgan foydalanuvchining username'ini tokendan olib qo'shamiz
        stats.put("foydalanuvchi", authentication.getName());

        // Statik (qat'iy yozilgan) holat matni
        stats.put("status", "Faol");

        // Statik xush kelibsiz xabari
        stats.put("tizim_xabari", "Dashboard ma'lumotlariga xush kelibsiz!");

        // Serverning hozirgi vaqtini matn ko'rinishiga o'tkazib qo'shamiz
        stats.put("server_vaqti", java.time.LocalDateTime.now().toString());

        // 200 OK status bilan Map ni qaytaramiz
        return ResponseEntity.ok(stats);
    }
}