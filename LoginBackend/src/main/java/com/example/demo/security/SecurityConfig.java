package com.example.demo.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.NoSuchAlgorithmException;
import java.security.PublicKey;
import java.security.spec.InvalidKeySpecException;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;

@Configuration
public class SecurityConfig {


    public static void main(String[] args) throws IOException, NoSuchAlgorithmException, InvalidKeySpecException {
        String pem = Files.readString(Path.of("jwt-public.pem"));
        String encodedKey = pem
                .replace("-----BEGIN PUBLIC KEY-----", "")
                .replace("-----END PUBLIC KEY-----", "")
                .replaceAll("\\s", "");

        byte[] keyBytes = Base64.getDecoder().decode(encodedKey);
        PublicKey publicKey = KeyFactory.getInstance("RSA")
                .generatePublic(new X509EncodedKeySpec(keyBytes));

        // Login javobidan olingan JWT’ni shu yerga qo‘ying.
        String token = "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJpc3MiOiJqd3QtbG9naW4iLCJhdWQiOiJqd3QtbG9naW4tZnJvbnRlbmQiLCJqdGkiOiI1ZGNkZTJkZS00ZmVkLTQwYmItOWRiYy1kYjQyNWNjYzcwZDUiLCJzdWIiOiJqYWhvbmdpciIsImlhdCI6MTc5NjIwNTY5MSwiZXhwIjoxNzk2MjA5MjkxfQ.LMtRlyc26IrvTSqBU1ZvxUQaSpVR83VvwARXOIvIKwvi9DOEv1PR4Pj8SAV-RdhbOSUkAiUxjpfDB_NrVvOJcHWUzKe-QWz8PzcDv9JkqWYBcqQ07w6qBNBmePHd3gsaVTXVRBaF8ADqKmEOY7okzc0YvlCqHIcoKM1J66q-RfN3V6EbBYXhtq5Ho0wZRP3UXtCNcxly0hEbAMmcr5p7k3cKVjus4x_O384BgKRvnzOG9kBcst9xxSijTZ7AzSbmr5HznZ9IhThl7cxsvXHx8YwXKyrc5cODgp5VcAr8GHbr52PGiO4D9HTrBMekqNz2_v7DNlNNiGqIdMOVf2S1gm8cGvxELm8xDxuWvoDK3hndPZNpyUYL7vG6eDPFmUw-lYk4KKz6XwqHhvs3aQvgaEmPOg84v9wpn1_Nyzyo7YycDB-hbSD2L7hki-iMLhalmnKpqT-KQkH36tGkRUXqSXdkDcOpQGtpTtLvOKVwk6EjQAAX7marffPjdatohYJJ";

        try {
            Jws<Claims> parsed = Jwts.parserBuilder()
                    .setSigningKey(publicKey)
                    .requireIssuer("jwt-login")
                    .requireAudience("jwt-login-frontend")
                    .build()
                    .parseClaimsJws(token);

            System.out.println("Token haqiqiy");
            System.out.println("Foydalanuvchi: " + parsed.getBody().getSubject());
            System.out.println("Yaroqlilik muddati: " + parsed.getBody().getExpiration());
        } catch (JwtException | IllegalArgumentException e) {
            System.out.println("Token yaroqsiz yoki muddati tugagan: " + e.getMessage());
        }
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtAuthFilter jwtAuthFilter) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(exceptions -> exceptions.authenticationEntryPoint(
                        (request, response, authException) -> response.sendError(401, "Unauthorized")))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/auth/register", "/api/auth/login", "/api/auth/public-key").permitAll()
                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public FilterRegistrationBean<JwtAuthFilter> jwtAuthFilterRegistration(JwtAuthFilter jwtAuthFilter) {
        FilterRegistrationBean<JwtAuthFilter> registration = new FilterRegistrationBean<>(jwtAuthFilter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins}") String allowedOrigins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}
