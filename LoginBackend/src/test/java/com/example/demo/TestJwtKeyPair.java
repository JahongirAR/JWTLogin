package com.example.demo;

import org.springframework.test.context.DynamicPropertyRegistry;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPairGenerator;
import java.util.Base64;

final class TestJwtKeyPair {

    private final Path directory;

    private TestJwtKeyPair(Path directory) {
        this.directory = directory;
    }

    static TestJwtKeyPair create() {
        try {
            KeyPairGenerator keyPairGenerator = KeyPairGenerator.getInstance("RSA");
            keyPairGenerator.initialize(2048);
            var keyPair = keyPairGenerator.generateKeyPair();
            Path directory = Files.createTempDirectory("login-jwt-test-keys");
            Files.writeString(directory.resolve("private.pem"), toPem("PRIVATE KEY", keyPair.getPrivate().getEncoded()));
            Files.writeString(directory.resolve("public.pem"), toPem("PUBLIC KEY", keyPair.getPublic().getEncoded()));
            return new TestJwtKeyPair(directory);
        } catch (Exception e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    void registerProperties(DynamicPropertyRegistry registry) {
        registry.add("jwt.private-key-location", () -> directory.resolve("private.pem").toUri().toString());
        registry.add("jwt.public-key-location", () -> directory.resolve("public.pem").toUri().toString());
    }

    void delete() throws IOException {
        Files.deleteIfExists(directory.resolve("private.pem"));
        Files.deleteIfExists(directory.resolve("public.pem"));
        Files.deleteIfExists(directory);
    }

    private static String toPem(String type, byte[] encodedKey) {
        String body = Base64.getMimeEncoder(64, new byte[]{'\n'}).encodeToString(encodedKey);
        return "-----BEGIN " + type + "-----\n" + body + "\n-----END " + type + "-----\n";
    }
}