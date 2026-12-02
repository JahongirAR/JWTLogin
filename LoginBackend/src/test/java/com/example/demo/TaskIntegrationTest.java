package com.example.demo;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:login-test;DB_CLOSE_DELAY=-1;MODE=PostgreSQL",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
class TaskIntegrationTest {

    private static final TestJwtKeyPair TEST_KEYS = TestJwtKeyPair.create();

    @DynamicPropertySource
    static void registerJwtKeyLocations(DynamicPropertyRegistry registry) {
        TEST_KEYS.registerProperties(registry);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @AfterAll
    static void deleteTestKeys() throws Exception {
        TEST_KEYS.delete();
    }

    @Test
    void tasksArePersistedAndIsolatedByAuthenticatedUser() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String alice = "alice-" + suffix;
        String bob = "bob-" + suffix;
        String aliceToken = registerAndLogin(alice);
        String bobToken = registerAndLogin(bob);

        mockMvc.perform(get("/api/tasks"))
                .andExpect(status().isUnauthorized());

        for (String origin : List.of("http://localhost:3000", "http://127.0.0.1:3000")) {
            MvcResult preflight = mockMvc.perform(options("/api/tasks/1")
                            .header("Origin", origin)
                            .header("Access-Control-Request-Method", "PATCH"))
                    .andExpect(status().isOk())
                    .andReturn();
            assertThat(preflight.getResponse().getHeader("Access-Control-Allow-Origin")).isEqualTo(origin);
            assertThat(preflight.getResponse().getHeader("Access-Control-Allow-Methods")).contains("PATCH");
        }

        MvcResult created = mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Read a book"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Read a book"))
                .andExpect(jsonPath("$.completed").value(false))
                .andReturn();
        JsonNode task = objectMapper.readTree(created.getResponse().getContentAsString());
        long taskId = task.get("id").asLong();

        mockMvc.perform(get("/api/tasks").header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(taskId))
                .andExpect(jsonPath("$[0].title").value("Read a book"));
        mockMvc.perform(get("/api/tasks").header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(patch("/api/tasks/{id}", taskId)
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("completed", true))))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/tasks/{id}", taskId)
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/tasks/{id}", taskId)
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("completed", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(true));

        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", " "))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(delete("/api/tasks/{id}", taskId)
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/tasks").header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        assertThat(taskId).isPositive();

        String clientId = "legacy-" + suffix;
        String legacyTask = objectMapper.writeValueAsString(Map.of(
                "title", "Old task", "completed", true, "clientId", clientId));
        MvcResult firstMigration = mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(legacyTask))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.completed").value(true))
                .andReturn();
        long migratedTaskId = objectMapper.readTree(firstMigration.getResponse().getContentAsString())
                .get("id").asLong();
        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(legacyTask))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(migratedTaskId));
        mockMvc.perform(delete("/api/tasks/{id}", migratedTaskId)
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNoContent());
    }

    private String registerAndLogin(String username) throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", username, "password", "secure-password"))))
                .andExpect(status().isCreated());

        MvcResult login = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", username, "password", "secure-password"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(login.getResponse().getContentAsString()).get("token").asText();
    }
}