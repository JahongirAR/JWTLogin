package com.example.demo.repository;

import com.example.demo.model.UserTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserTaskRepository extends JpaRepository<UserTask, Long> {

    List<UserTask> findAllByOwner_UsernameOrderByIdDesc(String username);

    Optional<UserTask> findByIdAndOwner_Username(Long id, String username);

    Optional<UserTask> findByOwner_UsernameAndClientId(String username, String clientId);
}