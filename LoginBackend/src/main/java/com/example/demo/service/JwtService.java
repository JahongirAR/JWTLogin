package com.example.demo.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.Signature;
import java.security.interfaces.RSAKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;

@Service
public class JwtService {

    private final PrivateKey signingKey;
    private final PublicKey verificationKey;
    private static final long EXPIRATION_TIME = 1000 * 60 * 60;
    private static final String ISSUER = "jwt-login";
    private static final String AUDIENCE = "jwt-login-frontend";

    public JwtService(@Value("${jwt.private-key-location}") Resource privateKeyResource,
                      @Value("${jwt.public-key-location}") Resource publicKeyResource) {
        try {
            this.signingKey = loadPrivateKey(privateKeyResource);
            this.verificationKey = loadPublicKey(publicKeyResource);
            validateKeyPair();
        } catch (IOException | GeneralSecurityException e) {
            throw new IllegalStateException("Unable to load JWT RSA keys", e);
        }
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
                .signWith(signingKey, SignatureAlgorithm.RS256)
                .compact();
    }

    public String getPublicKeyPem() {
        String encodedKey = Base64.getMimeEncoder(64, new byte[]{'\n'})
                .encodeToString(verificationKey.getEncoded());
        return "-----BEGIN PUBLIC KEY-----\n" + encodedKey + "\n-----END PUBLIC KEY-----\n";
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
                .setSigningKey(verificationKey)
                .requireIssuer(ISSUER)
                .requireAudience(AUDIENCE)
                .build()
                .parseClaimsJws(token);
    }

    private PrivateKey loadPrivateKey(Resource resource) throws IOException, GeneralSecurityException {
        byte[] encodedKey = decodePem(resource, "PRIVATE KEY");
        return KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(encodedKey));
    }

    private PublicKey loadPublicKey(Resource resource) throws IOException, GeneralSecurityException {
        byte[] encodedKey = decodePem(resource, "PUBLIC KEY");
        return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(encodedKey));
    }

    private byte[] decodePem(Resource resource, String keyType) throws IOException {
        String pem;
        try (var input = resource.getInputStream()) {
            pem = new String(input.readAllBytes(), StandardCharsets.US_ASCII).trim();
        }
        String beginMarker = "-----BEGIN " + keyType + "-----";
        String endMarker = "-----END " + keyType + "-----";
        if (!pem.startsWith(beginMarker) || !pem.endsWith(endMarker)) {
            throw new IllegalArgumentException("Expected PEM key of type " + keyType);
        }
        String encodedKey = pem.substring(beginMarker.length(), pem.length() - endMarker.length())
                .replaceAll("\\s", "");
        return Base64.getDecoder().decode(encodedKey);
    }

    private void validateKeyPair() throws GeneralSecurityException {
        if (!(signingKey instanceof RSAKey privateRsaKey)
                || !(verificationKey instanceof RSAKey publicRsaKey)
                || privateRsaKey.getModulus().bitLength() < 2048
                || publicRsaKey.getModulus().bitLength() < 2048) {
            throw new IllegalArgumentException("JWT RSA keys must be at least 2048 bits");
        }

        byte[] probe = UUID.randomUUID().toString().getBytes(StandardCharsets.UTF_8);
        Signature signer = Signature.getInstance("SHA256withRSA");
        signer.initSign(signingKey);
        signer.update(probe);

        Signature verifier = Signature.getInstance("SHA256withRSA");
        verifier.initVerify(verificationKey);
        verifier.update(probe);
        if (!verifier.verify(signer.sign())) {
            throw new IllegalArgumentException("JWT private and public keys do not match");
        }
    }

    private Instant toInstant(Date date) {
        return date == null ? null : date.toInstant();
    }
}
