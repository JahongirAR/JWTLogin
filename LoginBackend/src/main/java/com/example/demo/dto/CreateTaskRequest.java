package com.example.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateTaskRequest(
        @NotBlank @Size(max = 160) String title,
        Boolean completed,
        @Size(max = 80) String clientId
) {
}