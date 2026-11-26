package com.example.demo.dto;

import jakarta.validation.constraints.NotNull;

public record UpdateTaskRequest(@NotNull Boolean completed) {
}