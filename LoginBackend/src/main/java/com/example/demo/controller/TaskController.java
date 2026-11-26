package com.example.demo.controller;

import com.example.demo.dto.CreateTaskRequest;
import com.example.demo.dto.TaskResponse;
import com.example.demo.dto.UpdateTaskRequest;
import com.example.demo.model.UserTask;
import com.example.demo.repository.AppUserRepository;
import com.example.demo.repository.UserTaskRepository;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final UserTaskRepository taskRepository;
    private final AppUserRepository userRepository;

    public TaskController(UserTaskRepository taskRepository, AppUserRepository userRepository) {
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
    }

    @GetMapping
    public List<TaskResponse> getTasks(Authentication authentication) {
        return taskRepository.findAllByOwner_UsernameOrderByIdDesc(authentication.getName())
                .stream()
                .map(TaskResponse::from)
                .toList();
    }

    @PostMapping
    public ResponseEntity<TaskResponse> createTask(@Valid @RequestBody CreateTaskRequest request,
                                                   Authentication authentication) {
        String username = authentication.getName();
        String clientId = request.clientId() == null || request.clientId().isBlank()
                ? null
                : request.clientId();
        if (clientId != null) {
            var existing = taskRepository.findByOwner_UsernameAndClientId(username, clientId);
            if (existing.isPresent()) return ResponseEntity.ok(TaskResponse.from(existing.get()));
        }

        var owner = userRepository.findByUsername(username).orElseThrow();
        UserTask task = taskRepository.save(new UserTask(owner, request.title().trim(),
                Boolean.TRUE.equals(request.completed()), clientId));
        return ResponseEntity.created(URI.create("/api/tasks/" + task.getId()))
                .body(TaskResponse.from(task));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<TaskResponse> updateTask(@PathVariable Long id,
                                                   @Valid @RequestBody UpdateTaskRequest request,
                                                   Authentication authentication) {
        return taskRepository.findByIdAndOwner_Username(id, authentication.getName())
                .map(task -> {
                    task.setCompleted(request.completed());
                    return ResponseEntity.ok(TaskResponse.from(taskRepository.save(task)));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTask(@PathVariable Long id, Authentication authentication) {
        return taskRepository.findByIdAndOwner_Username(id, authentication.getName())
                .map(task -> {
                    taskRepository.delete(task);
                    return ResponseEntity.noContent().<Void>build();
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}