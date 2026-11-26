package com.example.demo.service;

import com.example.demo.exception.UsernameAlreadyExistsException;
import com.example.demo.model.AppUser;
import com.example.demo.repository.AppUserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AppUserService {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;

    public AppUserService(AppUserRepository appUserRepository, PasswordEncoder passwordEncoder) {
        this.appUserRepository = appUserRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public String register(String username, String password) {
        String normalizedUsername = username.trim();
        if (appUserRepository.existsByUsername(normalizedUsername)) {
            throw new UsernameAlreadyExistsException();
        }

        AppUser appUser = new AppUser(normalizedUsername, passwordEncoder.encode(password));
        appUserRepository.save(appUser);
        return normalizedUsername;
    }
}