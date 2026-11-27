package com.example.demo.service;

import java.time.Instant;

public record JwtInfoResponse(
        boolean signatureValid,
        String algorithm,
        String type,
        String subject,
        String issuer,
        String audience,
        String tokenId,
        Instant issuedAt,
        Instant expiresAt,
        Instant checkedAt,
        long expiresInSeconds
) {
}