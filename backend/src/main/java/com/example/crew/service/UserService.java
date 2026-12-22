package com.example.crew.service;

import com.example.crew.dto.UserResponse;
import com.example.crew.exception.InvalidCredentialsException;
import com.example.crew.repository.UserRepository;
import org.springframework.stereotype.Service;

/** Reads user details. */
@Service
public class UserService {

    private final UserRepository users;

    public UserService(UserRepository users) {
        this.users = users;
    }

    /** Returns the logged-in user. Fails if the account was deleted after the token was made. */
    public UserResponse getCurrentUser(Long userId) {
        return users.findById(userId)
                .map(UserResponse::from)
                .orElseThrow(() -> new InvalidCredentialsException("Please log in to continue"));
    }
}
