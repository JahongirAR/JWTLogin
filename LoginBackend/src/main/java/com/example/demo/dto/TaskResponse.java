package com.example.demo.dto;

import com.example.demo.model.UserTask;

public record TaskResponse(Long id, String title, boolean completed) {

    public static TaskResponse from(UserTask task) {
        return new TaskResponse(task.getId(), task.getTitle(), task.isCompleted());
    }
}