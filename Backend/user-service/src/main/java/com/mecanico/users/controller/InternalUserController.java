package com.mecanico.users.controller;

import com.mecanico.users.dto.UserDtos;
import com.mecanico.users.service.UserService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lightweight, read-only endpoint used by the other Mecanico microservices
 * (for example MS1 Vehicle Passport) to resolve a logical ownerId.
 * In production this path is only reachable from inside the private network.
 */
@RestController
@RequestMapping("/api/internal/users")
public class InternalUserController {

    private final UserService userService;

    public InternalUserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/{id}")
    public UserDtos.InternalUserResponse get(@PathVariable Long id) {
        return userService.internalUser(id);
    }

    @GetMapping("/{id}/exists")
    public boolean exists(@PathVariable Long id) {
        return userService.internalExists(id);
    }
}
