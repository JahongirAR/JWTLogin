package com.example.demo;

import com.example.demo.model.AppUser;
import com.example.demo.repository.AppUserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:login-test;DB_CLOSE_DELAY=-1;MODE=PostgreSQL",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=test-secret-at-least-32-characters-long",
        "app.cors.allowed-origins=http://localhost:3000"
})
@AutoConfigureMockMvc
class AuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AppUserRepository appUserRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void clearUsers() {
        appUserRepository.deleteAll();
    }

    @Test
    void registrationStoresHashedPasswordAndAllowsLogin() throws Exception {
        String password = "secure-password";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "test-user", "password", password))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("test-user"));

        AppUser savedUser = appUserRepository.findByUsername("test-user").orElseThrow();
        assertThat(savedUser.getPasswordHash()).isNotEqualTo(password);
        assertThat(passwordEncoder.matches(password, savedUser.getPasswordHash())).isTrue();

        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "test-user", "password", password))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();

        String token = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("token").asText();
        mockMvc.perform(get("/api/dashboard/stats").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.foydalanuvchi").value("test-user"));

        mockMvc.perform(get("/api/auth/token-info").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.signatureValid").value(true))
                .andExpect(jsonPath("$.algorithm").value("HS256"))
                .andExpect(jsonPath("$.type").value("JWT"))
                .andExpect(jsonPath("$.subject").value("test-user"))
                .andExpect(jsonPath("$.issuer").value("jwt-login"))
                .andExpect(jsonPath("$.audience").value("jwt-login-frontend"))
                .andExpect(jsonPath("$.tokenId").isNotEmpty())
                .andExpect(jsonPath("$.issuedAt").isNotEmpty())
                .andExpect(jsonPath("$.expiresAt").isNotEmpty())
                .andExpect(jsonPath("$.expiresInSeconds").isNumber());

        String[] parts = token.split("\\.");
        parts[1] = (parts[1].charAt(0) == 'a' ? "b" : "a") + parts[1].substring(1);
        mockMvc.perform(get("/api/auth/token-info").header("Authorization", "Bearer " + String.join(".", parts)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void duplicateUsernameAndIncorrectPasswordReturnClientErrors() throws Exception {
        register("duplicate-user", "secure-password");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "duplicate-user", "password", "secure-password"))))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "duplicate-user", "password", "wrong-password"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidRegistrationAndUnauthenticatedDashboardAreRejected() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "x", "password", "short"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/dashboard/stats"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/auth/token-info"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/dashboard/stats").header("Authorization", "Bearer invalid-token"))
                .andExpect(status().isUnauthorized());
    }

    private void register(String username, String password) throws Exception {
        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("username", username, "password", password))))
                .andExpect(status().isCreated());
    }
}