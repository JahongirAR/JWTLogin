package com.example.demo.controller;

import com.example.demo.dto.LoginRequest;
import com.example.demo.dto.LoginResponse;
import com.example.demo.dto.RegisterRequest;
import com.example.demo.exception.UsernameAlreadyExistsException;
import com.example.demo.service.AppUserService;
import com.example.demo.service.JwtInfoResponse;
import com.example.demo.service.JwtService;
import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * AuthController - autentifikatsiya (login) uchun REST controller.
 * Mijozdan kelgan login so'rovini qabul qiladi, username/parolni tekshiradi
 * va to'g'ri bo'lsa JWT token qaytaradi.
 */

// @RestController - bu klass HTTP so'rovlarni qabul qiladi va javobni to'g'ridan-to'g'ri
// (HTML emas, JSON ko'rinishida) qaytaradi
@RestController

// Bu controllerdagi barcha endpointlar "/api/auth" bilan boshlanadi
@RequestMapping("/api/auth")
public class AuthController {

    // Spring Security'ning asosiy komponenti: username va parolni tekshirish (autentifikatsiya) ishini bajaradi
    private final AuthenticationManager authenticationManager;

    // JWT token yaratish uchun yozilgan o'zimizning service klassi
    private final JwtService jwtService;
    private final AppUserService appUserService;

    // Konstruktor orqali dependency injection:
    // Spring kerakli obyektlarni (AuthenticationManager va JwtService) o'zi topib shu yerga beradi.
    // final bo'lgani uchun ular keyin o'zgartirilmaydi
    public AuthController(AuthenticationManager authenticationManager, JwtService jwtService,
                          AppUserService appUserService) {
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.appUserService = appUserService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        try {
            String username = appUserService.register(request.getUsername(), request.getPassword());
            return ResponseEntity.status(201).body(Map.of(
                    "username", username,
                    "message", "Foydalanuvchi muvaffaqiyatli yaratildi"));
        } catch (UsernameAlreadyExistsException | DataIntegrityViolationException e) {
            return ResponseEntity.status(409).body(Map.of("message", "Bu username band"));
        }
    }

    // POST /api/auth/login manziliga kelgan so'rovlarni shu metod qabul qiladi
    // ResponseEntity<?> - HTTP status kodi va turli xil (LoginResponse yoki String) javob tanasini qaytarish imkonini beradi
    // @RequestBody - so'rovdagi JSON ni LoginRequest obyektiga avtomatik aylantiradi
    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        try {
            // Username va parolni tekshiradi.
            // Agar noto'g'ri bo'lsa, bu yerda exception tashlanadi va catch blokiga o'tadi.
            // To'g'ri bo'lsa, kod davom etadi
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getUsername(), request.getPassword())
            );

            // Autentifikatsiya muvaffaqiyatli bo'ldi, shu username uchun JWT token yaratamiz
            String token = jwtService.generateToken(request.getUsername());

            // 200 OK status bilan token va xabarni qaytaramiz
            return ResponseEntity.ok(new LoginResponse(token, "Muvaffaqiyatli kirildi"));

        } catch (BadCredentialsException e) {
            return ResponseEntity.status(401).body(Map.of("message", "Login yoki parol noto'g'ri"));
        }
    }

    @GetMapping(value = "/public-key", produces = MediaType.TEXT_PLAIN_VALUE)
    public String publicKey() {
        return jwtService.getPublicKeyPem();
    }

    @GetMapping("/token-info")
    public ResponseEntity<JwtInfoResponse> tokenInfo(
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization) {
        if (!authorization.startsWith("Bearer ") || authorization.length() <= 7) {
            return ResponseEntity.status(401).build();
        }
        return ResponseEntity.ok(jwtService.describeToken(authorization.substring(7)));
    }
}