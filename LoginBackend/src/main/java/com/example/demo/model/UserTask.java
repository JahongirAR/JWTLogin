package com.example.demo.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "user_tasks", uniqueConstraints = @UniqueConstraint(
        name = "uk_user_tasks_user_client_id", columnNames = {"user_id", "client_id"}))
public class UserTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private AppUser owner;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(name = "client_id", length = 80)
    private String clientId;

    @Column(nullable = false)
    private boolean completed;

    protected UserTask() {
    }

    public UserTask(AppUser owner, String title, boolean completed, String clientId) {
        this.owner = owner;
        this.title = title;
        this.completed = completed;
        this.clientId = clientId;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getClientId() {
        return clientId;
    }

    public boolean isCompleted() {
        return completed;
    }

    public void setCompleted(boolean completed) {
        this.completed = completed;
    }
}