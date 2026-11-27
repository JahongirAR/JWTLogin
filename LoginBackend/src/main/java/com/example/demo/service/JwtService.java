package com.example.demo.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Service
public class JwtService {

    private final Key key;
    private static final long EXPIRATION_TIME = 1000 * 60 * 60;
    private static final String ISSUER = "jwt-login";
    private static final String AUDIENCE = "jwt-login-frontend";

    public JwtService(@Value("${jwt.secret}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateToken(String username) {
        return Jwts.builder()
                .setHeaderParam("typ", "JWT")
                .setIssuer(ISSUER)
                .setAudience(AUDIENCE)
                .setId(UUID.randomUUID().toString())
                .setSubject(username)
                .setIssuedAt(new Date(System.currentTimeMillis()))
                .setExpiration(new Date(System.currentTimeMillis() + EXPIRATION_TIME))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    public String extractUsername(String token) {
        return getClaims(token).getSubject();
    }


    public boolean isTokenValid(String token, String username) {
        String tokenUser = extractUsername(token);
        return (tokenUser.equals(username) && !isTokenExpired(token));
    }

    public JwtInfoResponse describeToken(String token) {
        Jws<Claims> parsed = parseToken(token);
        Claims claims = parsed.getBody();
        Instant checkedAt = Instant.now();
        Instant expiresAt = claims.getExpiration().toInstant();
        long expiresInSeconds = Math.max(0, expiresAt.getEpochSecond() - checkedAt.getEpochSecond());
        String type = parsed.getHeader().get("typ") instanceof String headerType ? headerType : null;

        return new JwtInfoResponse(true, parsed.getHeader().getAlgorithm(),
                type, claims.getSubject(), claims.getIssuer(),
                claims.getAudience(), claims.getId(), toInstant(claims.getIssuedAt()), expiresAt,
                checkedAt, expiresInSeconds);
    }

    private boolean isTokenExpired(String token) {
        return getClaims(token).getExpiration().before(new Date());
    }

    private Claims getClaims(String token) {
        return parseToken(token).getBody();
    }

    private Jws<Claims> parseToken(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(key)
                .requireIssuer(ISSUER)
                .requireAudience(AUDIENCE)
                .build()
                .parseClaimsJws(token);
    }

    private Instant toInstant(Date date) {
        return date == null ? null : date.toInstant();
    }
}
